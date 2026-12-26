const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');

const PORT = Number.parseInt(process.env.PORT || '3000', 10);
const MAX_TEXT_LENGTH = 4000;
const MAX_BODY_BYTES = 64 * 1024;
const RATE_WINDOW_MS = 15 * 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 5;
const DAILY_REQUEST_LIMIT = Number.parseInt(process.env.MAX_DAILY_REQUESTS || '100', 10);
const GEMINI_API_KEY = (process.env.GEMINI_API_KEY || '').trim();
const GEMINI_ENDPOINT =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent'
const VALID_VOICES = new Set(['Kore', 'Puck', 'Zephyr', 'Charon', 'Fenrir', 'Aoede', 'Leda']);
const VALID_STYLES = new Set([
  'naturally and clearly',
  'cheerfully and warmly',
  'calmly and soothingly',
  'in a professional news anchor tone',
  'expressively like a storyteller'
]);
const clientWindows = new Map();
let dailyRequestDate = new Date().toISOString().slice(0, 10);
let dailyRequestCount = 0;

if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535.');
}

if (!Number.isInteger(DAILY_REQUEST_LIMIT) || DAILY_REQUEST_LIMIT < 1) {
  throw new Error('MAX_DAILY_REQUESTS must be a positive integer.');
}

function sendJson(response, status, payload) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer'
  });
  response.end(JSON.stringify(payload));
}

function getClientAddress(request) {
  return (request.socket.remoteAddress || 'unknown').replace(/^::ffff:/, '');
}

function checkRequestLimits(clientAddress) {
  const now = Date.now();
  const today = new Date(now).toISOString().slice(0, 10);

  if (today !== dailyRequestDate) {
    dailyRequestDate = today;
    dailyRequestCount = 0;
  }

  let clientWindow = clientWindows.get(clientAddress);
  if (!clientWindow || now - clientWindow.startedAt >= RATE_WINDOW_MS) {
    clientWindow = { startedAt: now, count: 0 };
    clientWindows.set(clientAddress, clientWindow);
  }

  if (clientWindow.count >= MAX_REQUESTS_PER_WINDOW) {
    return { status: 429, error: 'Request limit reached. Try again in 15 minutes.' };
  }

  if (dailyRequestCount >= DAILY_REQUEST_LIMIT) {
    return { status: 429, error: 'The service has reached its daily usage limit. Try again tomorrow.' };
  }

  clientWindow.count += 1;
  dailyRequestCount += 1;

  if (clientWindows.size > 10000) {
    for (const [address, window] of clientWindows) {
      if (now - window.startedAt >= RATE_WINDOW_MS) {
        clientWindows.delete(address);
      }
    }
  }

  return null;
}

async function readJsonBody(request) {
  const contentType = request.headers['content-type']?.split(';', 1)[0].trim().toLowerCase();
  if (contentType !== 'application/json') {
    const error = new Error('Content-Type must be application/json.');
    error.status = 415;
    throw error;
  }

  const chunks = [];
  let size = 0;

  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      const error = new Error('Request body is too large.');
      error.status = 413;
      throw error;
    }
    chunks.push(chunk);
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    const error = new Error('Request body must contain valid JSON.');
    error.status = 400;
    throw error;
  }
}

async function handleGenerate(request, response) {
  if (!GEMINI_API_KEY) {
    sendJson(response, 503, { error: 'Gemini TTS is not configured on the server.' });
    return;
  }

  const body = await readJsonBody(request);
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    sendJson(response, 400, { error: 'Request body must be a JSON object.' });
    return;
  }

  const text = typeof body.text === 'string' ? body.text.trim() : '';
  const voiceName = body.voiceName;
  const stylePrompt = body.stylePrompt;

  if (!text) {
    sendJson(response, 400, { error: 'Enter text before generating speech.' });
    return;
  }

  if (text.length > MAX_TEXT_LENGTH) {
    sendJson(response, 400, { error: `Text must be ${MAX_TEXT_LENGTH} characters or fewer.` });
    return;
  }

  if (!VALID_VOICES.has(voiceName) || !VALID_STYLES.has(stylePrompt)) {
    sendJson(response, 400, { error: 'Choose a supported voice and speaking style.' });
    return;
  }

  const limitError = checkRequestLimits(getClientAddress(request));
  if (limitError) {
    sendJson(response, limitError.status, { error: limitError.error });
    return;
  }

  let geminiResponse;

  try {
    geminiResponse = await fetch(GEMINI_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': GEMINI_API_KEY
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: `Say ${stylePrompt}: ${text}` }] }],
        generationConfig: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName }
            }
          }
        },
        model: 'gemini-2.5-flash-preview-tts'
      }),
      signal: AbortSignal.timeout(60000)
    });
  } catch (error) {
    console.error('Gemini upstream request failed:', error.name || 'Error');
    sendJson(response, 502, { error: 'Gemini TTS could not be reached. Try again later.' });
    return;
  }

  if (!geminiResponse.ok) {
    sendJson(response, 502, {
      error: geminiResponse.status === 429
        ? 'Gemini is temporarily rate-limited. Try again later.'
        : 'Gemini TTS could not generate audio. Check the server configuration and try again.'
    });
    return;
  }

  let result;
  try {
    result = await geminiResponse.json();
  } catch {
    sendJson(response, 502, { error: 'Gemini returned an unreadable audio response.' });
    return;
  }

  const audioPart = result?.candidates?.[0]?.content?.parts?.[0];
  const audioData = audioPart?.inlineData?.data;
  const mimeType = audioPart?.inlineData?.mimeType || '';

  if (!audioData || !mimeType.startsWith('audio/')) {
    sendJson(response, 502, { error: 'Gemini did not return audio. Try again.' });
    return;
  }

  sendJson(response, 200, { audioData, mimeType });
}

async function servePage(response) {
  try {
    const page = await fs.readFile(path.join(__dirname, 'vaniflow_main.html'));
    response.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'X-Frame-Options': 'DENY'
    });
    response.end(page);
  } catch (error) {
    console.error('Could not read the app page:', error.code || 'Error');
    sendJson(response, 500, { error: 'The VaniFlow page could not be loaded.' });
  }
}

const server = http.createServer(async (request, response) => {
  let requestUrl;
  try {
    requestUrl = new URL(request.url, 'http://localhost');
  } catch {
    sendJson(response, 400, { error: 'Invalid request URL.' });
    return;
  }

  if (request.method === 'GET' && requestUrl.pathname === '/api/status') {
    sendJson(response, 200, { configured: Boolean(GEMINI_API_KEY) });
    return;
  }

  if (request.method === 'POST' && requestUrl.pathname === '/api/generate') {
    try {
      await handleGenerate(request, response);
    } catch (error) {
      sendJson(response, error.status || 500, {
        error: error.status ? error.message : 'The generation request could not be processed.'
      });
    }
    return;
  }

  if (request.method === 'GET' && ['/', '/vaniflow_main.html'].includes(requestUrl.pathname)) {
    await servePage(response);
    return;
  }

  sendJson(response, 404, { error: 'Not found.' });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`VaniFlow listening on port ${PORT}. Gemini TTS ${GEMINI_API_KEY ? 'configured' : 'not configured'}.`);
});

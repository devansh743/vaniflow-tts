const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const { generateAudio, validateGenerationRequest } = require('./lib/gemini-tts.cjs');

const PORT = Number.parseInt(process.env.PORT || '3000', 10);
const MAX_BODY_BYTES = 64 * 1024;
const RATE_WINDOW_MS = 15 * 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 5;
const DAILY_REQUEST_LIMIT = Number.parseInt(process.env.MAX_DAILY_REQUESTS || '100', 10);
const GEMINI_API_KEY = (process.env.GEMINI_API_KEY || '').trim();
const LOCAL_TTS_DIRECTORY = path.resolve(__dirname, 'local-tts');
const STATIC_CONTENT_TYPES = {
  '.data': 'application/octet-stream',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.zip': 'application/zip'
};
const PUBLIC_DOCUMENTS = {
  '/LICENSE': { fileName: 'LICENSE', contentType: 'text/plain; charset=utf-8' },
  '/THIRD_PARTY_NOTICES.md': { fileName: 'THIRD_PARTY_NOTICES.md', contentType: 'text/markdown; charset=utf-8' }
};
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
  const input = validateGenerationRequest(body);
  if (input.error) {
    sendJson(response, input.status, { error: input.error });
    return;
  }

  const limitError = checkRequestLimits(getClientAddress(request));
  if (limitError) {
    sendJson(response, limitError.status, { error: limitError.error });
    return;
  }

  const result = await generateAudio({ ...input, apiKey: GEMINI_API_KEY });
  sendJson(response, result.status, result.body);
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

async function servePublicDocument(document, response) {
  try {
    const contents = await fs.readFile(path.join(__dirname, document.fileName));
    response.writeHead(200, {
      'Content-Type': document.contentType,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer'
    });
    response.end(contents);
  } catch (error) {
    console.error(`Could not read ${document.fileName}:`, error.code || 'Error');
    sendJson(response, 500, { error: 'The requested document could not be loaded.' });
  }
}

async function serveLocalTtsAsset(requestUrl, response) {
  let relativePath;
  try {
    relativePath = decodeURIComponent(requestUrl.pathname.slice('/local-tts/'.length));
  } catch {
    sendJson(response, 400, { error: 'Invalid local TTS asset path.' });
    return;
  }

  const assetPath = path.resolve(LOCAL_TTS_DIRECTORY, relativePath);
  const resolvedRelativePath = path.relative(LOCAL_TTS_DIRECTORY, assetPath);
  if (!relativePath || resolvedRelativePath === '..' ||
      resolvedRelativePath.startsWith(`..${path.sep}`) || path.isAbsolute(resolvedRelativePath)) {
    sendJson(response, 404, { error: 'Not found.' });
    return;
  }

  try {
    const asset = await fs.readFile(assetPath);
    response.writeHead(200, {
      'Content-Type': STATIC_CONTENT_TYPES[path.extname(assetPath).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'public, max-age=3600',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer'
    });
    response.end(asset);
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'EISDIR') {
      sendJson(response, 404, { error: 'Not found.' });
      return;
    }
    console.error('Could not read local TTS asset:', error.code || 'Error');
    sendJson(response, 500, { error: 'The local TTS asset could not be loaded.' });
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

  if (request.method === 'GET' && requestUrl.pathname.startsWith('/local-tts/')) {
    await serveLocalTtsAsset(requestUrl, response);
    return;
  }

  if (request.method === 'GET' && PUBLIC_DOCUMENTS[requestUrl.pathname]) {
    await servePublicDocument(PUBLIC_DOCUMENTS[requestUrl.pathname], response);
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

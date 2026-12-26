import geminiTts from '../../lib/gemini-tts.cjs';

const MAX_BODY_BYTES = 64 * 1024;
const RATE_WINDOW_MS = 15 * 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 5;
const DAILY_REQUEST_LIMIT = Number.parseInt(process.env.MAX_DAILY_REQUESTS || '100', 10);
const clientWindows = new Map();
let dailyRequestDate = new Date().toISOString().slice(0, 10);
let dailyRequestCount = 0;

if (!Number.isInteger(DAILY_REQUEST_LIMIT) || DAILY_REQUEST_LIMIT < 1) {
  throw new Error('MAX_DAILY_REQUESTS must be a positive integer.');
}

function jsonResponse(status, payload) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer'
    }
  });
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
  const contentType = request.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase();
  if (contentType !== 'application/json') {
    return { status: 415, error: 'Content-Type must be application/json.' };
  }

  const rawBody = await request.text();
  if (Buffer.byteLength(rawBody, 'utf8') > MAX_BODY_BYTES) {
    return { status: 413, error: 'Request body is too large.' };
  }

  try {
    return { body: JSON.parse(rawBody) };
  } catch {
    return { status: 400, error: 'Request body must contain valid JSON.' };
  }
}

export default async function generate(request, context) {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    return jsonResponse(503, { error: 'Gemini TTS is not configured on the server.' });
  }

  const parsed = await readJsonBody(request);
  if (parsed.error) {
    return jsonResponse(parsed.status, { error: parsed.error });
  }

  const input = geminiTts.validateGenerationRequest(parsed.body);
  if (input.error) {
    return jsonResponse(input.status, { error: input.error });
  }

  const limitError = checkRequestLimits(context.ip || 'unknown');
  if (limitError) {
    return jsonResponse(limitError.status, { error: limitError.error });
  }

  const result = await geminiTts.generateAudio({ ...input, apiKey });
  return jsonResponse(result.status, result.body);
}

export const config = {
  method: ['POST'],
  path: '/api/generate'
};

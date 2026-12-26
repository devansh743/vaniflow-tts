import assert from 'node:assert/strict';
import { test } from 'node:test';
import generate from '../netlify/functions/generate.mjs';

test('Netlify generation endpoint keeps credentials server-side and enforces limits', async () => {
  const originalApiKey = process.env.GEMINI_API_KEY;
  const originalFetch = globalThis.fetch;

  try {
    delete process.env.GEMINI_API_KEY;
    let response = await generate(
      new Request('https://example.net/api/generate', { method: 'POST' }),
      { ip: '192.0.2.1' }
    );
    assert.equal(response.status, 503);
    assert.match((await response.json()).error, /not configured/);

    process.env.GEMINI_API_KEY = 'test-only-key';
    let upstreamCalls = 0;
    globalThis.fetch = async (url, options) => {
      upstreamCalls += 1;
      assert.match(url, /generativelanguage\.googleapis\.com/);
      assert.equal(options.headers['x-goog-api-key'], 'test-only-key');
      return new Response(JSON.stringify({
        candidates: [{
          content: {
            parts: [{
              inlineData: { data: 'AQID', mimeType: 'audio/pcm;rate=24000' }
            }]
          }
        }]
      }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    };

    const body = JSON.stringify({
      text: 'Hello from VaniFlow',
      voiceName: 'Kore',
      stylePrompt: 'naturally and clearly'
    });

    response = await generate(
      new Request('https://example.net/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body
      }),
      { ip: '192.0.2.2' }
    );
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      audioData: 'AQID',
      mimeType: 'audio/pcm;rate=24000'
    });

    response = await generate(
      new Request('https://example.net/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: 'x'.repeat(4001),
          voiceName: 'Kore',
          stylePrompt: 'naturally and clearly'
        })
      }),
      { ip: '192.0.2.3' }
    );
    assert.equal(response.status, 400);
    assert.equal(upstreamCalls, 1);

    for (let requestNumber = 0; requestNumber < 4; requestNumber += 1) {
      response = await generate(
        new Request('https://example.net/api/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body
        }),
        { ip: '192.0.2.2' }
      );
      assert.equal(response.status, 200);
    }

    response = await generate(
      new Request('https://example.net/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body
      }),
      { ip: '192.0.2.2' }
    );
    assert.equal(response.status, 429);
    assert.equal(upstreamCalls, 5);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalApiKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalApiKey;
    }
  }
});

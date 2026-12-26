const GEMINI_ENDPOINT =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent';
const MAX_TEXT_LENGTH = 4000;
const VALID_VOICES = new Set(['Kore', 'Puck', 'Zephyr', 'Charon', 'Fenrir', 'Aoede', 'Leda']);
const VALID_STYLES = new Set([
  'naturally and clearly',
  'cheerfully and warmly',
  'calmly and soothingly',
  'in a professional news anchor tone',
  'expressively like a storyteller'
]);

function validateGenerationRequest(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { status: 400, error: 'Request body must be a JSON object.' };
  }

  const text = typeof body.text === 'string' ? body.text.trim() : '';
  if (!text) {
    return { status: 400, error: 'Enter text before generating speech.' };
  }

  if (text.length > MAX_TEXT_LENGTH) {
    return { status: 400, error: `Text must be ${MAX_TEXT_LENGTH} characters or fewer.` };
  }

  if (!VALID_VOICES.has(body.voiceName) || !VALID_STYLES.has(body.stylePrompt)) {
    return { status: 400, error: 'Choose a supported voice and speaking style.' };
  }

  return {
    text,
    voiceName: body.voiceName,
    stylePrompt: body.stylePrompt
  };
}

async function generateAudio({ text, voiceName, stylePrompt, apiKey }) {
  let response;
  try {
    response = await fetch(GEMINI_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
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
      signal: AbortSignal.timeout(55000)
    });
  } catch (error) {
    console.error('Gemini upstream request failed:', error.name || 'Error');
    return { status: 502, body: { error: 'Gemini TTS could not be reached. Try again later.' } };
  }

  if (!response.ok) {
    return {
      status: 502,
      body: {
        error: response.status === 429
          ? 'Gemini is temporarily rate-limited. Try again later.'
          : 'Gemini TTS could not generate audio. Check the server configuration and try again.'
      }
    };
  }

  let result;
  try {
    result = await response.json();
  } catch {
    return { status: 502, body: { error: 'Gemini returned an unreadable audio response.' } };
  }

  const audioPart = result?.candidates?.[0]?.content?.parts?.[0];
  const audioData = audioPart?.inlineData?.data;
  const mimeType = audioPart?.inlineData?.mimeType || '';

  if (!audioData || !mimeType.startsWith('audio/')) {
    return { status: 502, body: { error: 'Gemini did not return audio. Try again.' } };
  }

  return { status: 200, body: { audioData, mimeType } };
}

module.exports = { generateAudio, validateGenerationRequest };

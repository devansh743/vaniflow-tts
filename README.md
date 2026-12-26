# VaniFlow

VaniFlow is a responsive text-to-speech studio for English, Hindi, Gujarati, and mixed-language text. Generate speech with Google Gemini TTS, preview it in the browser, and download generated audio as an MP3.

## Features

- Five language modes: English, Hindi, Gujarati, Hindi + English, and Gujarati + English.
- Seven Gemini voices and five speaking styles.
- Browser speech preview as a fallback when Gemini TTS is unavailable.
- MP3 export with client-side `lamejs` encoding.
- Playback controls plus a collapsible Audio controls drawer for speed, pitch, and volume.
- Language samples, copy/clear controls, and character/word counts.
- Responsive layouts, keyboard focus indicators, larger touch controls, and reduced-motion support.
- Server-side API key handling: the browser never receives the Gemini API key.

## Requirements

- Node.js 20.6 or newer.
- A Gemini API key configured on the server.
- Internet access for the Gemini API and CDN-hosted fonts, Tailwind CSS, and `lamejs`.

## Run locally

Clone the repository and create a local environment file:

```powershell
git clone https://github.com/devansh743/vaniflow-tts.git
cd vaniflow-tts
Copy-Item .env.example .env
```

Open `.env` in a text editor and set `GEMINI_API_KEY` to a newly created key. The `.env` file is ignored by Git. Never commit it or put a key into `vaniflow_main.html`.

Start the app:

```powershell
node --env-file=.env server.js
```

Open [http://localhost:3000](http://localhost:3000).

## Configure a public deployment

Deploy this project to a host that runs a persistent Node.js server. Set `GEMINI_API_KEY` in the host's private environment-variable settings; do not put it in GitHub source, frontend code, or a GitHub Pages static site. Configure `PORT` if required by the host.

VaniFlow proxies generation through its same-origin `/api/generate` endpoint. The server validates voice, style, and text length, limits each client address to five requests per 15 minutes, and enforces a shared daily request cap (`MAX_DAILY_REQUESTS`, default `100`). These in-memory limits are intended as an additional safeguard for a single server process; they reset when the process restarts and do not coordinate across multiple instances. Behind a reverse proxy, multiple visitors may share the same address limit; add platform-level, client-aware rate limiting before production. Also set an appropriate usage quota and restrictions for the Gemini key in Google Cloud/AI Studio.

The app does not expose the server key to visitors, but its public generation endpoint still uses your Gemini quota within the configured limits. Do not deploy it with a valuable unrestricted key or rely on application limits alone.

## Usage

1. Choose a language mode.
2. Enter up to 4,000 characters, or load a sample.
3. Select a Gemini voice and delivery style.
4. Choose **Generate & Play**.
5. Download the generated MP3 or adjust playback settings.

If Gemini TTS is unavailable, the browser's Web Speech API can provide a speech preview. Browser fallback depends on voices installed on the device and does not provide an MP3 download. Speed and volume apply to generated-audio playback; pitch is used by browser speech fallback.

## Implementation

The frontend is a single HTML page with inline CSS and JavaScript. `server.js` serves the page and proxies validated TTS requests to Google's Generative Language API using the server-only environment variable. The Gemini response contains PCM audio, which is played in the browser and encoded to MP3 using `lamejs`.

## Third-party services and libraries

- [Google Gemini API](https://ai.google.dev/gemini-api/docs) for generated speech.
- [Tailwind CSS Play CDN](https://tailwindcss.com/docs/installation/play-cdn) for styling.
- [Google Fonts](https://fonts.google.com/) for typography.
- [lamejs](https://github.com/zhuker/lamejs) for client-side MP3 encoding.
- The browser's Web Speech API for fallback speech preview.

## Project structure

```text
.
├── .env.example
├── README.md
├── server.js
└── vaniflow_main.html
```

## Author

Designed and developed by **Devansh Soni**.

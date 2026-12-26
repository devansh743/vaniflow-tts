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

## Deploy to Netlify

The repository includes Netlify configuration, a build script that publishes the page as `index.html`, and a serverless function for `/api/generate`. Netlify Drop only deploys static files and does not run this function; connect the site to GitHub for continuous deployment:

1. In Netlify, open the existing site and choose **Site configuration → Build & deploy → Continuous deployment → Link repository**.
2. Select the GitHub repository `devansh743/vaniflow-tts` and the `main` branch. Netlify reads build and function settings from `netlify.toml`.
3. In the site's environment-variable settings, add `GEMINI_API_KEY` and make it available to **Functions**. Use a newly rotated key; do not put it in `netlify.toml`, GitHub, or this chat.
4. Save the variable and trigger a new deploy so the function receives it.

The function validates text, voice, and style, limits each client IP to five requests per 15 minutes, and applies a daily cap (`MAX_DAILY_REQUESTS`, default `100`). These counters are in memory on a function instance; serverless cold starts and scaling can reset or multiply those limits. Set a hard usage quota and restrict the Gemini key in Google AI Studio. Treat the application limits as an extra guard, not a billing limit.

The Gemini key stays server-side, but the public endpoint still spends its quota. Revoke any key previously shared in chat and use a replacement configured only in Netlify's private environment settings.

## Run on a Node.js server

For a non-Netlify host, run `server.js` and set `GEMINI_API_KEY` in the host's private environment-variable settings. Configure `PORT` if required. The Node server applies the same per-client request limit and daily cap; those in-memory limits reset on restart and do not coordinate across instances.

## Usage

1. Choose a language mode.
2. Enter up to 4,000 characters, or load a sample.
3. Select a Gemini voice and delivery style.
4. Choose **Generate & Play**.
5. Download the generated MP3 or adjust playback settings.

If Gemini TTS is unavailable, the browser's Web Speech API can provide a speech preview. Browser fallback depends on voices installed on the device and does not provide an MP3 download. Speed and volume apply to generated-audio playback; pitch is used by browser speech fallback.

## Implementation

The frontend is a single HTML page with inline CSS and JavaScript. `lib/gemini-tts.cjs` validates requests and calls Google's Generative Language API with the server-only environment variable. `server.js` provides a local/Node server; `netlify/functions/generate.mjs` provides the Netlify endpoint. The Gemini response contains PCM audio, which is played in the browser and encoded to MP3 using `lamejs`.

Run the Netlify function checks with:

```powershell
node --test test/netlify-function.test.mjs
```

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
├── .nvmrc
├── lib/
│   └── gemini-tts.cjs
├── netlify/
│   └── functions/
│       └── generate.mjs
├── netlify.toml
├── README.md
├── scripts/
│   └── build.mjs
├── server.js
├── test/
│   └── netlify-function.test.mjs
└── vaniflow_main.html
```

## Author

Designed and developed by **Devansh Soni**.

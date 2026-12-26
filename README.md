# VaniFlow

VaniFlow is a responsive text-to-speech studio for English, Hindi, Gujarati, and mixed-language text. Generate speech with Google Gemini TTS or a local browser model, preview it in the browser, and download generated audio as an MP3.

## Features

- Female and male local voices, with script-based handling for English, Hindi, Gujarati, and mixed-language text.
- Local on-device speech generation without a Gemini request.
- Optional Gemini generation using the server's default voice and style.
- Browser speech preview as a fallback or quick playback option.
- MP3 export for Gemini and local-model audio with client-side `lamejs` encoding.
- Playback controls plus a collapsible Audio controls drawer for speed, pitch, and volume.
- English sample, copy/clear controls, and character/word counts.
- Responsive layouts, keyboard focus indicators, larger touch controls, and reduced-motion support.
- Server-side Gemini API key handling: the browser never receives the Gemini API key.
- Local model text is processed in the browser and is not sent to VaniFlow's server.

## Requirements

- Node.js 20.6 or newer.
- A Gemini API key configured on the server only if Gemini generation is needed.
- Internet access on first local-model use to download the Mithi model and runtime files; the browser caches them for later use.
- Internet access for CDN-hosted fonts, Tailwind CSS, and `lamejs`.

## Run locally

Clone the repository:

```powershell
git clone https://github.com/devansh743/vaniflow-tts.git
cd vaniflow-tts
```

Start VaniFlow:

```powershell
node server.js
```

Open [http://localhost:3000](http://localhost:3000).

Do not open `vaniflow_main.html` directly from File Explorer. Browsers block the local model worker and server API on `file://` pages, so MP3 generation and download are unavailable there.

Local TTS does not need a Gemini key. To enable Gemini generation too, create `.env` from `.env.example`, set `GEMINI_API_KEY` there, and run `node --env-file=.env server.js`. The `.env` file is ignored by Git. Never commit it or put a key into `vaniflow_main.html`.

## Deploy to Netlify

The repository includes Netlify configuration, a build script that publishes the page as `index.html`, and a serverless function for `/api/generate`. Netlify Drop only deploys static files and does not run this function; connect the site to GitHub for continuous deployment:

1. In Netlify, open the existing site and choose **Site configuration → Build & deploy → Continuous deployment → Link repository**.
2. Select the GitHub repository `devansh743/vaniflow-tts` and the `main` branch. Netlify reads build and function settings from `netlify.toml`.
3. To enable Gemini generation, add `GEMINI_API_KEY` in the site's private environment-variable settings, scoped to **Functions**. This is optional; local MP3 generation does not need it.
4. Save the variable and trigger a new deploy so the function receives it.

The function validates text, voice, and style, limits each client IP to five requests per 15 minutes, and applies a daily cap (`MAX_DAILY_REQUESTS`, default `100`). These counters are in memory on a function instance; serverless cold starts and scaling can reset or multiply those limits. Set a hard usage quota and restrict the Gemini key in Google AI Studio. Treat the application limits as an extra guard, not a billing limit.

The Gemini key stays server-side, but the public endpoint still spends its quota. Revoke any key previously shared in chat and use a replacement configured only in Netlify's private environment settings.

## Run on a Node.js server

For a non-Netlify host, run `server.js`. Set `GEMINI_API_KEY` in the host's private environment-variable settings only if Gemini generation is needed. Configure `PORT` if required. The Node server applies the same per-client request limit and daily cap; those in-memory limits reset on restart and do not coordinate across instances.

## Usage

1. Choose **Female** or **Male** for local speech.
2. Enter up to 4,000 characters, or load the English sample.
3. Choose **Generate MP3 locally** for on-device speech without a Gemini request, or **Generate & Play** to use Gemini's default voice and style.
4. Local speech detects Gujarati and Devanagari scripts automatically; other text uses English. On first local generation, allow time for the model/runtime files to download.
5. Download the MP3 or play it in the built-in player. **Speak without Gemini** uses an installed device voice for a quick preview only.

Local TTS runs in the browser; entered text stays on your device. Browser Web Speech previews depend on voices installed on the device and cannot be exported as MP3. Speed and pitch are passed to local synthesis; speed and volume also apply to playback.

Speech generation skips Markdown formatting characters (`*`, `_`, `#`, and backticks) without changing the text in the editor.

## Implementation

The frontend is a single HTML page with inline CSS and JavaScript. `local-tts/` contains the pinned Mithi browser runtime; model weights are fetched on first use and inference runs in a Web Worker on the client. `lib/gemini-tts.cjs` validates requests and calls Google's Generative Language API with the server-only environment variable. `server.js` serves the page and local runtime; `netlify/functions/generate.mjs` provides the optional Gemini endpoint. Gemini and local-model PCM are encoded to MP3 in the browser using `lamejs`.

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
- [Mithi v1 Edge](https://huggingface.co/Oomni/mithi-v1-edge) and its browser runtime for local TTS.
- eSpeak NG (GPL-3.0), ONNX Runtime Web (MIT), and Pyodide (MPL-2.0) for browser model execution. See [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).

VaniFlow is distributed under GPL-3.0-or-later to remain compatible with the bundled eSpeak NG runtime. See [LICENSE](./LICENSE).

## Project structure

```text
.
├── .env.example
├── .nvmrc
├── lib/
│   └── gemini-tts.cjs
├── local-tts/
│   ├── worker.mjs
│   ├── engine.mjs
│   └── vendor/
├── netlify/
│   └── functions/
│       └── generate.mjs
├── netlify.toml
├── LICENSE
├── README.md
├── THIRD_PARTY_NOTICES.md
├── scripts/
│   └── build.mjs
├── server.js
├── test/
│   └── netlify-function.test.mjs
└── vaniflow_main.html
```

## Author

Designed and developed by **Devansh Soni**.

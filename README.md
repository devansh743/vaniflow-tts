# VaniFlow

VaniFlow is a lightweight, browser-based text-to-speech studio. Generate spoken audio with Google Gemini TTS, preview it in the browser, and download it as an MP3. If Gemini TTS is unavailable, VaniFlow can preview speech with your browser's built-in Web Speech API.

## Features

- **Five language modes:** English, Hindi, Gujarati, Hindi + English, and Gujarati + English.
- **Gemini-generated audio:** Choose from seven Gemini voices and five delivery styles.
- **Playback controls:** Play, pause, resume, stop, and adjust playback speed and volume.
- **MP3 export:** Convert generated audio to MP3 in the browser.
- **Browser speech fallback:** Use an installed device voice for speech preview when Gemini is unavailable.
- **Convenience tools:** Load language-specific sample text, copy or clear text, and track character and word counts.
- **Responsive interface:** Works on desktop and mobile screen sizes.

## Getting started

### Requirements

- A modern browser with JavaScript enabled.
- A Gemini API key to generate audio with Gemini TTS.
- An internet connection for Gemini TTS and the page's CDN-hosted libraries, styles, and fonts.

### Run locally

Clone the repository:

```bash
git clone https://github.com/devansh743/vaniflow-tts.git
cd vaniflow-tts
```

Serve the project directory with Python:

```bash
python -m http.server 8000
```

Open [http://localhost:8000/vaniflow_main.html](http://localhost:8000/vaniflow_main.html) in your browser. You can also open `vaniflow_main.html` directly, though using a local web server is recommended.

### Configure Gemini TTS

1. Get a Gemini API key from [Google AI Studio](https://aistudio.google.com/app/apikey).
2. In VaniFlow, expand **Gemini API Key**.
3. Paste your key and select **Save Key**.
4. Enter text, choose a language mode, voice, and style, then select **Generate & Play**.
5. Select **Download MP3** to save generated audio.

The key is saved in your browser's local storage for the current site. Clear the key from the same field by saving it empty. Do not put an API key in the source code or commit it to a repository. A key used in a browser is accessible to that browser and is sent to Google's Gemini API; for a production deployment, use an appropriately restricted key and review Google's API key security guidance.

## How it works

VaniFlow is a static HTML, CSS, and JavaScript application; it has no build step or package installation. Gemini TTS generates audio through Google's Generative Language API. The returned PCM audio is played in the browser and encoded as MP3 client-side with `lamejs`.

If Gemini audio generation fails, VaniFlow falls back to the browser's Web Speech API for speech preview. Browser fallback depends on the voices installed on the device and does not provide the Gemini MP3 download. Speed and volume apply to generated-audio playback; pitch is used by the browser speech fallback.

## Third-party services and libraries

- [Google Gemini API](https://ai.google.dev/gemini-api/docs) for AI-generated speech.
- [Tailwind CSS Play CDN](https://tailwindcss.com/docs/installation/play-cdn) for styling.
- [Google Fonts](https://fonts.google.com/) for typography.
- [lamejs](https://github.com/zhuker/lamejs) for client-side MP3 encoding.
- The browser's Web Speech API for fallback speech preview.

## Project structure

```text
.
├── README.md
└── vaniflow_main.html
```

## Author

Designed and developed by **Devansh Soni**.

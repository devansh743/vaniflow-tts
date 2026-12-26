# Third-party notices

VaniFlow includes or loads the following third-party software and model assets:

## Mithi v1 Edge

The bundled browser runtime and the model files downloaded by the app are from [Mithi v1 Edge](https://huggingface.co/Oomni/mithi-v1-edge), licensed under Apache License 2.0. The model weights are downloaded from the pinned upstream revision at runtime and are not included in this repository. A copy of the Apache license is provided in [`local-tts/LICENSE-MITHI-APACHE-2.0`](./local-tts/LICENSE-MITHI-APACHE-2.0).

## eSpeak NG

The bundled eSpeak NG WebAssembly runtime is licensed under GNU GPL version 3.0. Its license and copyright notices are included in [`local-tts/vendor/espeak/COPYING`](./local-tts/vendor/espeak/COPYING). VaniFlow is distributed under GPL-3.0-or-later to remain compatible with this component.

## ONNX Runtime Web

The bundled ONNX Runtime Web JavaScript module is licensed under the MIT License. A copy is provided in [`local-tts/vendor/ort/LICENSE-MIT`](./local-tts/vendor/ort/LICENSE-MIT).

## Pyodide

The app loads Pyodide 0.26.4 from jsDelivr at runtime. Pyodide is distributed under the Mozilla Public License 2.0; its license and source are available from the [Pyodide project](https://github.com/pyodide/pyodide). Pyodide is not bundled in this repository.

## Other frontend dependencies

Tailwind CSS Play CDN, Google Fonts, and `lamejs` are loaded or used by the app. Refer to their respective upstream projects for license and copyright information:

- [Tailwind CSS](https://github.com/tailwindlabs/tailwindcss)
- [Google Fonts](https://fonts.google.com/)
- [lamejs](https://github.com/zhuker/lamejs)

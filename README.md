# Jarvis

A voice-first AI partner for Windows. His brain, hearing and built-in voices run on your own computer.

## Install
1. Open [the latest release](https://github.com/joshuacarrero26-sudo/jarvis/releases/latest) and download the `Setup.exe`.
2. Double-click it. If Windows shows a blue box, choose **More info**, then **Run anyway**. The app has no paid signing certificate.
3. On first start he installs [Ollama](https://ollama.com) if it is missing (about 2 GB) and downloads his brain, Qwen3 8B (about 5 GB). Leave him open until that finishes.

After that he looks for new versions here and asks before installing one. Say "check for updates" to look right away.

## Things to say
- **Open and close:** "Hey Jarvis", "Jarvis, show me", "bye bye", "turn off"
- **Interrupt:** just start talking
- **Research:** "I need to know about the Avengers", "find me research papers on sleep", "open the first source"
- **Discord:** "learn my server", "go to the notes channel in the biology category", "pull up the quote about courage", "type hello in general", then "send it"
- **Scans:** "bring me the scan", "zoom in on the word ventricle", "next one", "read the scan"
- **Apps:** "open Opera", "play Blinding Lights", "move Opera to the left"
- **Homework:** "I have a biology worksheet due tomorrow", "what's due today"
- **Changing him:** "talk slower", "make your globe red", "undo that", "fix yourself"

## Privacy
Chats, memory and settings stay on your computer. These things go online: web searches (Bing, or DuckDuckGo as a backup), the articles he opens, research (Crossref) and news lookups, weather and city lookup, update checks, and ElevenLabs or a cloud brain if you turn those on. Keys are stored encrypted by Windows.

He never types passwords. Anything that pays, posts or deletes is confirmed with you first, and risky steps are confirmed three times.

## Building
`npm install`, then `npm test` and `npx electron-builder --win --x64`. The speech files are not in this repository because of their size. They belong in `assets/`: `vosk-model.tar.gz` ([Vosk](https://alphacephei.com/vosk/models) small English) and `voices/kokoro-multi-lang-v1_0` ([sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx) release, halved with `scripts/shrink-voice.py`).

## Credits
[Electron](https://www.electronjs.org), [Vosk](https://alphacephei.com/vosk/), [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M), [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx), [eSpeak NG](https://github.com/espeak-ng/espeak-ng) and [Ollama](https://ollama.com). A personal fan project, not affiliated with Marvel or Disney.

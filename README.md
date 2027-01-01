# Subtitle Studio

A website that turns a video into subtitles. You can edit them, copy them, or save them as an SRT file for YouTube and
video editing software.

![Demo: add a video, choose its language, correct the subtitles, watch them on the video and save an SRT file](demo.webp)

It uses [TinyASR](https://github.com/dkaraush/tinyasr), an open speech-to-text model, and covers 13 languages: Assamese,
Bengali, English, Gujarati, Hindi, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil, Telugu and Urdu.

## State of the project

**Working now**

- [x] Upload a video or audio file, choose its language, and get subtitles one by one as they are made
- [x] Play the video with the subtitles on it
- [x] Correct the words, with an on-screen keyboard for each language
- [x] Change when a line starts and ends, split a line in two, or join two lines
- [x] Copy the text, or save an SRT file
- [x] Automatic tests, on your computer and on GitHub

**Coming next**

- [ ] More speech models to choose from

It runs on your own computer. There is no database. Each video is deleted from the server as soon as its subtitles are ready.

## Set up

Install these first:

- [Python](https://www.python.org/downloads/) 3.12 or newer, 64-bit
- [Node.js](https://nodejs.org/) 24

Then open Command Prompt in the project folder and run these once:

```bat
py -3 -m venv server\.venv
server\.venv\Scripts\python -m pip install -r server\requirements-dev.txt
py -3 scripts\download_models.py
cd web
npm ci
```

The model download is about 180 MB. It comes from TinyASR's GitHub page and is kept on your computer, not in this repository.

## Run

Open two Command Prompt windows in the project folder.

Window 1, the server:

```bat
cd server
.venv\Scripts\python -m uvicorn app.main:app --port 8000 --reload
```

Window 2, the website:

```bat
cd web
npm run dev
```

Open http://localhost:5173, drop in a video and press **Create subtitles**. Press `Ctrl + C` in each window to stop.

**On Mac or Linux**, use `python3` in place of `py -3`, `server/.venv/bin/python` in place of `server\.venv\Scripts\python`,
and `/` in place of `\`.

## Test

```bat
cd server
.venv\Scripts\python -m pytest
```

```bat
cd web
npm run check
npm test
```

## Limits

The server accepts files up to 2 GB and 2 hours, and makes subtitles for one video at a time. To change a limit, set an
environment variable named in `server/app/settings.py`.

Subtitles can have wrong words. Check names and numbers before you publish them.

## Folders

| Folder | What is in it |
| --- | --- |
| `web` | The website, made with React |
| `server` | The Python server that runs the speech model |
| `models` | A description of each speech model; the downloaded files go here too |
| `scripts` | The model download |

## Licences

TinyASR and its models are under the Apache License 2.0, and Silero VAD is under the MIT License. This project is under the MIT
License; see [LICENSE](LICENSE).

# Subtitle Studio

A website that turns a video into subtitles. You can edit them, copy them, or save them as an SRT file for YouTube and
video editing software.

It uses [TinyASR](https://github.com/dkaraush/tinyasr), an open speech-to-text model, and covers 13 languages: Assamese,
Bengali, English, Gujarati, Hindi, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil, Telugu and Urdu.

## State of the project

This is the first commit: the project is set up, but it **cannot make subtitles yet**.

**Working now**

- [x] Website with a start page that shows the speech model and its languages
- [x] Server that finds the model and checks that it is ready
- [x] Model download, with a check that each file is complete
- [x] Automatic tests, on your computer and on GitHub

**Coming next**

- [ ] Upload a video and get its subtitles
- [ ] Edit the words and timings beside the video
- [ ] Copy the text, or save it as SRT, VTT or plain text
- [ ] Put the website online

There is no database. Uploaded videos will be processed and then deleted.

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

Open http://localhost:5173. TinyASR should show as **Ready**. Press `Ctrl + C` in each window to stop.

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

## Folders

| Folder | What is in it |
| --- | --- |
| `web` | The website, made with React |
| `server` | The Python server that runs the speech model |
| `models` | A description of each speech model; the downloaded files go here too |
| `scripts` | The model download |

## Licences

TinyASR and its models are under the Apache License 2.0, and Silero VAD is under the MIT License. This project does not have
its own licence yet.

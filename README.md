# MimiLab

Practice Japanese listening with YouTube videos. Follow a synchronized transcript, replay a difficult line, and record yourself saying it back.

## Run locally

Use Node.js 22 or 24 with npm. Clone the repository and start the server.

```sh
git clone https://github.com/chinazane/Mimilab.git
cd Mimilab
npm ci
npm start
```

Open [MimiLab on localhost](http://127.0.0.1:3142). The included JLPT N5 dialogue about planning a cherry blossom picnic uses your browser’s Japanese speech voice. No API key is required.

## Practice with a video

1. Select **Import YouTube** and paste a video link. If you have Japanese subtitles, you can attach an SRT or VTT file.
2. Choose **Load video** to practice now or **Save for later** to add it to **Library**.
3. Listen once with the reading aids hidden. Turn on **Furigana**, **Romaji**, or **Chinese** to check what you heard.
4. Select a transcript line to jump to it. Use **Repeat** to loop the line and **Speed** to change the playback rate.
5. Select **Explain** to see parts of speech and dictionary forms. Select **Shadow** to record your voice, then **Stop** to listen back. Recording requires microphone permission and HTTPS or localhost.

Open **Library** to resume a video from your saved position.

## Captions and privacy

- MimiLab reads existing Japanese captions. It does not transcribe audio. If YouTube blocks caption access or the track is missing, import the video again with a Japanese SRT or VTT file. The video must allow embedded playback.
- The server processes subtitle text with Kuromoji and WanaKana. It sends caption text, including uploaded subtitles, to Google Translate for Simplified Chinese translations. Machine-generated readings and translations can contain mistakes.
- The browser stores your library, playback positions, and imported subtitle lines for the current site. They do not sync between devices or between localhost and a hosted site. Clearing site data removes them.
- Shadow recordings stay in the browser. The server caches downloaded YouTube captions in `.captions/` so later requests for the same video can reuse them.

## Deploy on Render

MimiLab needs a running Node.js server for captions, Japanese word analysis, and translation. Connect this repository to Render as a **Web Service** or use the included [Blueprint](render.yaml).

| Setting | Value |
| --- | --- |
| Branch | `main` |
| Runtime | Node.js |
| Build command | `npm ci` |
| Start command | `npm start` |
| Health check path | `/` |

The Blueprint requests the free plan and uses the service name `kikujp`. The server reads `PORT` from the hosting environment. The caption cache can disappear when the host resets the filesystem.

MimiLab has no sign-in or access controls. Anyone who can reach a public deployment can use its playback and translation endpoints.

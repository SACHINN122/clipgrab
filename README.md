# clip.grab

`clip.grab` is a local Next.js app for saving a selected section of a YouTube video as an MP4 video clip or MP3 audio file. It uses [yt-dlp](https://github.com/yt-dlp/yt-dlp) to retrieve media and [FFmpeg](https://ffmpeg.org/) to cut and convert it.

> Use this only for content you own or have permission to download and edit. Respect copyright, creator rights, and YouTube's Terms of Service.

## What it does

1. Paste a YouTube video URL.
2. Load its title, channel, thumbnail, and duration.
3. Choose a start and end time.
4. Download only that section as MP4 or MP3.

The app supports up to 1080p video output, plus two cutting modes:

- **Fast:** avoids re-encoding and is quicker, but cuts can start a few seconds early at a keyframe.
- **Precise:** re-encodes around the cut points for frame-accurate output; this takes longer.

## Requirements

- Node.js 20 or newer
- pnpm
- `yt-dlp` available on your `PATH`
- `ffmpeg` available on your `PATH`

On Windows, install `yt-dlp` and FFmpeg using a trusted package manager or their official installation instructions, then open a new terminal and verify:

```powershell
yt-dlp --version
ffmpeg -version
```

## Run locally

```powershell
pnpm install
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

The top-right status indicator should show **tools ready**. If it shows **setup needed**, ensure that both `yt-dlp` and `ffmpeg` are installed and discoverable from the terminal's `PATH`.

## How to use

1. Enter a valid `youtube.com` or `youtu.be` URL and select **load video**.
2. Set **Start** and **End** using `H:MM:SS`, `MM:SS`, or seconds (for example, `1:20`).
3. Select **Video (MP4)** or **Audio (MP3)**.
4. For video, pick a maximum quality: 1080p, 720p, or 480p.
5. Choose **Fast** or **Precise** cut mode.
6. Select **download clip**.

The browser saves the finished file to its usual downloads location. Temporary server-side files are removed after the download stream closes.

## Architecture

```text
Browser UI
  |-- POST /api/info ------> yt-dlp metadata lookup
  `-- POST /api/download --> yt-dlp + FFmpeg --> streamed download
```

- `app/page.tsx` checks whether the required command-line tools are available.
- `components/clip-downloader.tsx` provides the URL, range, format, quality, and cutting controls.
- `app/api/info/route.ts` validates YouTube URLs and retrieves video metadata.
- `app/api/download/route.ts` downloads the requested section to a temporary directory and streams it to the browser.

## Deployment note

This project is designed primarily for local, personal use. Deploying it to Vercel or another serverless/shared hosting provider is not recommended:

- `yt-dlp` and FFmpeg need native binaries and sufficient temporary disk space.
- Video processing can exceed serverless time and memory limits.
- YouTube may challenge or block requests from cloud/datacenter IP addresses.

For a hosted, policy-aligned product, use the official YouTube Data API for metadata and the YouTube embedded player for playback/share links. For downloadable clips, accept user-uploaded media that the user owns or is authorized to edit.

## Scripts

```powershell
pnpm dev     # Start the development server
pnpm build   # Create a production build
pnpm start   # Run the production server
pnpm lint    # Run ESLint
```

'use client'

import { useState } from 'react'
import {
  Link2,
  Loader2,
  Download,
  Film,
  Music,
  AlertCircle,
  Check,
  Zap,
  Crosshair,
} from 'lucide-react'
import { parseTimeToSeconds, formatSeconds } from '@/lib/time'

interface VideoInfo {
  id: string
  title: string
  channel: string
  duration: number
  thumbnail: string | null
}

interface ToolStatus {
  ytdlp: { found: boolean; version?: string }
  ffmpeg: { found: boolean }
}

export function ClipDownloader({ tools }: { tools: ToolStatus }) {
  const [url, setUrl] = useState('')
  const [info, setInfo] = useState<VideoInfo | null>(null)
  const [fetching, setFetching] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  const [startText, setStartText] = useState('0:00')
  const [endText, setEndText] = useState('')
  const [format, setFormat] = useState<'video' | 'audio'>('video')
  const [quality, setQuality] = useState('1080')
  const [precise, setPrecise] = useState(false)

  const toolsReady = tools.ytdlp.found && tools.ffmpeg.found

  async function handleFetchInfo(e: React.FormEvent) {
    e.preventDefault()
    if (!url.trim() || fetching) return
    setFetching(true)
    setError(null)
    setInfo(null)
    setDone(false)
    try {
      const res = await fetch('/api/info', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: url.trim() }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to fetch video info.')
      setInfo(data)
      setStartText('0:00')
      setEndText(formatSeconds(data.duration))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.')
    } finally {
      setFetching(false)
    }
  }

  async function handleDownload() {
    if (!info || downloading) return
    const start = parseTimeToSeconds(startText)
    const end = parseTimeToSeconds(endText)
    if (start === null || end === null) {
      setError('Times must look like 1:23:45, 12:34, or plain seconds.')
      return
    }
    if (end <= start) {
      setError('End time must be after start time.')
      return
    }
    if (info.duration > 0 && end > info.duration + 1) {
      setError(`End time is past the video length (${formatSeconds(info.duration)}).`)
      return
    }

    setDownloading(true)
    setError(null)
    setDone(false)
    try {
      const res = await fetch('/api/download', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: url.trim(),
          start,
          end,
          format,
          quality,
          precise,
          title: info.title,
        }),
      })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || 'Download failed.')
      }
      const blob = await res.blob()
      const disposition = res.headers.get('Content-Disposition') || ''
      const match = disposition.match(/filename="(.+)"/)
      const filename =
        match?.[1] ?? `clip.${format === 'audio' ? 'mp3' : 'mp4'}`

      const objectUrl = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = objectUrl
      a.download = filename
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(objectUrl)
      setDone(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.')
    } finally {
      setDownloading(false)
    }
  }

  const clipLength = (() => {
    const s = parseTimeToSeconds(startText)
    const e = parseTimeToSeconds(endText)
    if (s === null || e === null || e <= s) return null
    return formatSeconds(e - s)
  })()

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
      {/* Left column: source + clip range */}
      <div className="flex flex-col gap-4">
        {/* URL card */}
        <section
          aria-label="Video source"
          className="rounded-3xl bg-card p-6 shadow-sm"
        >
          <h2 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
            Source
          </h2>
          <form onSubmit={handleFetchInfo} className="mt-4 flex flex-col gap-3 sm:flex-row">
            <div className="flex flex-1 items-center gap-3 rounded-full border border-input bg-background px-4 py-3">
              <Link2 className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
                aria-label="YouTube video URL"
                className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
              />
            </div>
            <button
              type="submit"
              disabled={fetching || !url.trim()}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
            >
              {fetching ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  fetching…
                </>
              ) : (
                'load video.'
              )}
            </button>
          </form>

          {info && (
            <div className="mt-5 flex items-center gap-4 rounded-2xl bg-secondary p-3">
              {info.thumbnail ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={info.thumbnail || '/placeholder.svg'}
                  alt=""
                  className="h-16 w-28 shrink-0 rounded-xl object-cover"
                />
              ) : (
                <div className="flex h-16 w-28 shrink-0 items-center justify-center rounded-xl bg-muted">
                  <Film className="size-5 text-muted-foreground" aria-hidden="true" />
                </div>
              )}
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{info.title}</p>
                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                  {info.channel}
                </p>
                <p className="mt-1 font-mono text-xs text-muted-foreground">
                  {formatSeconds(info.duration)} total
                </p>
              </div>
            </div>
          )}
        </section>

        {/* Clip range card */}
        <section
          aria-label="Clip range"
          className="flex-1 rounded-3xl bg-card p-6 shadow-sm"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
              Clip range
            </h2>
            {clipLength && (
              <span className="rounded-full bg-secondary px-3 py-1 font-mono text-xs text-secondary-foreground">
                {clipLength} clip
              </span>
            )}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-4">
            <div className="rounded-2xl bg-secondary p-4">
              <label
                htmlFor="start-time"
                className="text-xs uppercase tracking-wide text-muted-foreground"
              >
                Start
              </label>
              <input
                id="start-time"
                type="text"
                inputMode="numeric"
                value={startText}
                onChange={(e) => setStartText(e.target.value)}
                placeholder="0:00"
                disabled={!info}
                className="mt-1 w-full bg-transparent font-mono text-3xl font-light tracking-tight outline-none disabled:opacity-40 sm:text-4xl"
              />
            </div>
            <div className="rounded-2xl bg-secondary p-4">
              <label
                htmlFor="end-time"
                className="text-xs uppercase tracking-wide text-muted-foreground"
              >
                End
              </label>
              <input
                id="end-time"
                type="text"
                inputMode="numeric"
                value={endText}
                onChange={(e) => setEndText(e.target.value)}
                placeholder="12:34"
                disabled={!info}
                className="mt-1 w-full bg-transparent font-mono text-3xl font-light tracking-tight outline-none disabled:opacity-40 sm:text-4xl"
              />
            </div>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
            Use H:MM:SS, MM:SS, or plain seconds. Only the selected section is
            downloaded — not the whole video.
          </p>
        </section>
      </div>

      {/* Right column: status + format + action */}
      <div className="flex flex-col gap-4">
        {/* Tool status */}
        <section aria-label="Tool status" className="rounded-3xl bg-card p-5 shadow-sm">
          <h2 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
            Tools
          </h2>
          <ul className="mt-3 flex flex-col gap-2">
            <li className="flex items-center justify-between rounded-xl bg-secondary px-3 py-2.5">
              <span className="font-mono text-xs">
                yt-dlp{tools.ytdlp.version ? ` ${tools.ytdlp.version}` : ''}
              </span>
              <span
                className={`size-2.5 rounded-full ${tools.ytdlp.found ? 'bg-primary' : 'bg-accent'}`}
                role="img"
                aria-label={tools.ytdlp.found ? 'yt-dlp installed' : 'yt-dlp missing'}
              />
            </li>
            <li className="flex items-center justify-between rounded-xl bg-secondary px-3 py-2.5">
              <span className="font-mono text-xs">ffmpeg</span>
              <span
                className={`size-2.5 rounded-full ${tools.ffmpeg.found ? 'bg-primary' : 'bg-accent'}`}
                role="img"
                aria-label={tools.ffmpeg.found ? 'ffmpeg installed' : 'ffmpeg missing'}
              />
            </li>
          </ul>
          {!toolsReady && (
            <div className="mt-3 rounded-xl border border-accent/30 bg-accent/5 p-3 text-xs leading-relaxed text-foreground">
              <p className="font-medium">Missing tools — install with:</p>
              <code className="mt-1 block font-mono text-muted-foreground">
                {!tools.ytdlp.found && 'brew install yt-dlp (or pip install yt-dlp)'}
                {!tools.ytdlp.found && !tools.ffmpeg.found && <br />}
                {!tools.ffmpeg.found && 'brew install ffmpeg (or apt install ffmpeg)'}
              </code>
            </div>
          )}
        </section>

        {/* Format */}
        <section aria-label="Output format" className="rounded-3xl bg-card p-5 shadow-sm">
          <h2 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
            Format
          </h2>
          <div className="mt-3 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Output format">
            <button
              type="button"
              role="radio"
              aria-checked={format === 'video'}
              onClick={() => setFormat('video')}
              className={`flex flex-col items-center gap-1.5 rounded-2xl border px-3 py-4 text-sm transition-colors ${
                format === 'video'
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-secondary text-secondary-foreground hover:border-ring'
              }`}
            >
              <Film className="size-5" aria-hidden="true" />
              Video
              <span
                className={`font-mono text-[10px] ${format === 'video' ? 'text-primary-foreground/70' : 'text-muted-foreground'}`}
              >
                MP4
              </span>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={format === 'audio'}
              onClick={() => setFormat('audio')}
              className={`flex flex-col items-center gap-1.5 rounded-2xl border px-3 py-4 text-sm transition-colors ${
                format === 'audio'
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-secondary text-secondary-foreground hover:border-ring'
              }`}
            >
              <Music className="size-5" aria-hidden="true" />
              Audio
              <span
                className={`font-mono text-[10px] ${format === 'audio' ? 'text-primary-foreground/70' : 'text-muted-foreground'}`}
              >
                MP3
              </span>
            </button>
          </div>

          {format === 'video' && (
            <div className="mt-3">
              <label
                htmlFor="quality"
                className="text-xs uppercase tracking-wide text-muted-foreground"
              >
                Max quality
              </label>
              <select
                id="quality"
                value={quality}
                onChange={(e) => setQuality(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm outline-none"
              >
                <option value="1080">1080p</option>
                <option value="720">720p</option>
                <option value="480">480p</option>
              </select>
            </div>
          )}

          <div className="mt-3">
            <span className="text-xs uppercase tracking-wide text-muted-foreground">
              Cut mode
            </span>
            <div
              className="mt-1.5 grid grid-cols-2 gap-2"
              role="radiogroup"
              aria-label="Cut mode"
            >
              <button
                type="button"
                role="radio"
                aria-checked={!precise}
                onClick={() => setPrecise(false)}
                className={`rounded-xl border px-3 py-2.5 text-xs transition-colors ${
                  !precise
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-secondary text-secondary-foreground hover:border-ring'
                }`}
              >
                <span className="flex items-center justify-center gap-1.5 font-medium">
                  <Zap className="size-3.5" aria-hidden="true" />
                  Fast
                </span>
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={precise}
                onClick={() => setPrecise(true)}
                className={`rounded-xl border px-3 py-2.5 text-xs transition-colors ${
                  precise
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-secondary text-secondary-foreground hover:border-ring'
                }`}
              >
                <span className="flex items-center justify-center gap-1.5 font-medium">
                  <Crosshair className="size-3.5" aria-hidden="true" />
                  Precise
                </span>
              </button>
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
              {precise
                ? 'Frame-exact cuts, but re-encodes the clip — noticeably slower.'
                : 'No re-encoding — much faster. Clip may start a few seconds before your start time.'}
            </p>
          </div>
        </section>

        {/* Action */}
        <section aria-label="Download" className="rounded-3xl bg-card p-5 shadow-sm">
          <button
            type="button"
            onClick={handleDownload}
            disabled={!info || downloading || !toolsReady}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-primary px-6 py-4 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {downloading ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                cutting clip…
              </>
            ) : (
              <>
                <Download className="size-4" aria-hidden="true" />
                download clip.
              </>
            )}
          </button>
          {downloading && (
            <p className="mt-3 text-center text-xs leading-relaxed text-muted-foreground">
              Downloading and cutting the section — longer clips take longer.
            </p>
          )}
          {done && !downloading && (
            <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
              <Check className="size-3.5" aria-hidden="true" />
              Clip saved to your downloads folder.
            </p>
          )}
          {error && (
            <div
              role="alert"
              className="mt-3 flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-xs leading-relaxed text-destructive"
            >
              <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              {error}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

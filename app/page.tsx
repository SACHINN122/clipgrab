import { Scissors } from 'lucide-react'
import { getToolStatus } from '@/lib/ytdlp'
import { ClipDownloader } from '@/components/clip-downloader'

export const dynamic = 'force-dynamic'

export default async function Page() {
  const tools = await getToolStatus()
  const ready = tools.ytdlp.found && tools.ffmpeg.found

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col px-4 py-6 sm:px-6">
      <header className="flex items-center justify-between pb-6">
        <div className="flex items-center gap-2">
          <Scissors className="size-4" aria-hidden="true" />
          <span className="text-sm font-semibold tracking-tight">clip.grab</span>
        </div>
        <div className="flex items-center gap-2 rounded-full bg-card px-4 py-2 shadow-sm">
          <span
            className={`size-2 rounded-full ${ready ? 'bg-primary' : 'bg-accent'}`}
            aria-hidden="true"
          />
          <span className="text-xs text-muted-foreground">
            {ready ? 'tools ready' : 'setup needed'}
          </span>
        </div>
      </header>

      <div className="pb-8">
        <h1 className="text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
          Grab a clip.
        </h1>
        <p className="mt-2 max-w-md text-pretty text-sm leading-relaxed text-muted-foreground">
          Download a specific section of any YouTube video as MP4 or MP3 —
          without downloading the whole thing. For personal use.
        </p>
      </div>

      <ClipDownloader
        tools={{
          ytdlp: { found: tools.ytdlp.found, version: tools.ytdlp.version },
          ffmpeg: { found: tools.ffmpeg.found },
        }}
      />

      <footer className="mt-auto pt-8 text-center text-xs text-muted-foreground">
        Runs entirely on your machine via yt-dlp + ffmpeg. Respect creators —
        personal use only.
      </footer>
    </main>
  )
}

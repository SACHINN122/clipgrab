import { NextResponse } from 'next/server'
import { spawn } from 'node:child_process'
import { mkdtemp, readdir, rm, stat } from 'node:fs/promises'
import { createReadStream } from 'node:fs'
import { Readable } from 'node:stream'
import os from 'node:os'
import path from 'node:path'
import { findBinary, isValidYouTubeUrl } from '@/lib/ytdlp'

export const runtime = 'nodejs'
export const maxDuration = 600

const QUALITY_HEIGHTS: Record<string, number> = {
  '1080': 1080,
  '720': 720,
  '480': 480,
}

function sanitizeFilename(name: string): string {
  return (
    name
      .replace(/[^a-zA-Z0-9 _\-().[\]]/g, '')
      .trim()
      .replace(/\s+/g, ' ')
      .slice(0, 80) || 'clip'
  )
}

function runYtDlp(bin: string, args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, { stdio: ['ignore', 'pipe', 'pipe'] })
    let stderr = ''
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString()
    })
    const timer = setTimeout(
      () => {
        child.kill('SIGKILL')
        reject(new Error('Download timed out after 9 minutes.'))
      },
      9 * 60 * 1000,
    )
    child.on('error', (err) => {
      clearTimeout(timer)
      reject(err)
    })
    child.on('close', (code) => {
      clearTimeout(timer)
      if (code === 0) resolve()
      else reject(new Error(stderr.slice(-2000) || `yt-dlp exited with ${code}`))
    })
  })
}

export async function POST(request: Request) {
  let tmpDir: string | null = null
  try {
    const body = await request.json()
    const url: string = body.url
    const start: number = Number(body.start)
    const end: number = Number(body.end)
    const format: string = body.format === 'audio' ? 'audio' : 'video'
    const precise: boolean = body.precise === true
    const quality: string = body.quality in QUALITY_HEIGHTS ? body.quality : '1080'
    const title: string = typeof body.title === 'string' ? body.title : 'clip'

    if (typeof url !== 'string' || !isValidYouTubeUrl(url)) {
      return NextResponse.json({ error: 'Invalid YouTube URL.' }, { status: 400 })
    }
    if (
      !Number.isFinite(start) ||
      !Number.isFinite(end) ||
      start < 0 ||
      end <= start
    ) {
      return NextResponse.json(
        { error: 'End time must be after start time.' },
        { status: 400 },
      )
    }

    const [ytdlpPath, ffmpegPath] = await Promise.all([
      findBinary('yt-dlp'),
      findBinary('ffmpeg'),
    ])
    if (!ytdlpPath) {
      return NextResponse.json(
        { error: 'yt-dlp is not installed on this machine.' },
        { status: 500 },
      )
    }
    if (!ffmpegPath) {
      return NextResponse.json(
        { error: 'ffmpeg is not installed — it is required for cutting sections.' },
        { status: 500 },
      )
    }

    tmpDir = await mkdtemp(path.join(os.tmpdir(), 'clipgrab-'))

    const args = [
      '--no-playlist',
      '--no-warnings',
      '--download-sections',
      `*${start}-${end}`,
      // Parallel fragment downloads — often 2-4x faster on good connections.
      '--concurrent-fragments',
      '8',
      '--ffmpeg-location',
      path.dirname(ffmpegPath),
      '-o',
      path.join(tmpDir, 'clip.%(ext)s'),
    ]

    // Precise mode re-encodes around cut points for frame-exact timing (slow).
    // Fast mode stream-copies: much faster, but the clip may start up to a few
    // seconds early (cuts at the nearest keyframe before the start time).
    if (precise) {
      args.push('--force-keyframes-at-cuts')
    }

    if (format === 'audio') {
      args.push('-x', '--audio-format', 'mp3', '--audio-quality', '0')
    } else {
      const h = QUALITY_HEIGHTS[quality]
      args.push(
        '-f',
        `bv*[height<=${h}]+ba/b[height<=${h}]/b`,
        '--merge-output-format',
        'mp4',
      )
    }
    args.push(url)

    await runYtDlp(ytdlpPath, args)

    const files = await readdir(tmpDir)
    const outputFile = files.find((f) => f.startsWith('clip.'))
    if (!outputFile) {
      throw new Error('yt-dlp finished but produced no output file.')
    }

    const filePath = path.join(tmpDir, outputFile)
    const { size } = await stat(filePath)
    const ext = path.extname(outputFile).slice(1)
    const filename = `${sanitizeFilename(title)} [${start}s-${end}s].${ext}`

    const fileStream = createReadStream(filePath)
    const cleanupDir = tmpDir
    tmpDir = null // ownership transferred to the stream cleanup
    fileStream.on('close', () => {
      rm(cleanupDir, { recursive: true, force: true }).catch(() => {})
    })

    return new Response(Readable.toWeb(fileStream) as ReadableStream, {
      headers: {
        'Content-Type': format === 'audio' ? 'audio/mpeg' : 'video/mp4',
        'Content-Length': String(size),
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store',
      },
    })
  } catch (error) {
    if (tmpDir) {
      rm(tmpDir, { recursive: true, force: true }).catch(() => {})
    }
    const message = error instanceof Error ? error.message : 'Unknown error'
    console.error('[download] failed:', message)

    if (message.toLowerCase().includes('sign in')) {
      return NextResponse.json(
        {
          error:
            'YouTube is blocking this server IP (bot check). This usually works on your local machine.',
        },
        { status: 502 },
      )
    }
    return NextResponse.json(
      { error: 'Download failed. ' + message.split('\n').pop() },
      { status: 500 },
    )
  }
}

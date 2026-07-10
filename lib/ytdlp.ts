import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { access } from 'node:fs/promises'
import { constants } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const execFileAsync = promisify(execFile)

const CANDIDATE_DIRS = [
  path.join(os.homedir(), '.local', 'bin'),
  '/usr/local/bin',
  '/opt/homebrew/bin',
  '/usr/bin',
]

const YOUTUBE_URL_RE =
  /^https?:\/\/(www\.|m\.|music\.)?(youtube\.com|youtu\.be)\//i

export function isValidYouTubeUrl(url: string): boolean {
  return YOUTUBE_URL_RE.test(url)
}

export async function findBinary(name: string): Promise<string | null> {
  for (const dir of CANDIDATE_DIRS) {
    const candidate = path.join(dir, name)
    try {
      await access(candidate, constants.X_OK)
      return candidate
    } catch {
      // keep looking
    }
  }
  try {
    const which = process.platform === 'win32' ? 'where' : 'which'
    const { stdout } = await execFileAsync(which, [name])
    const first = stdout.trim().split('\n')[0]
    if (first) return first.trim()
  } catch {
    // not found on PATH
  }
  return null
}

export interface ToolStatus {
  ytdlp: { found: boolean; path?: string; version?: string }
  ffmpeg: { found: boolean; path?: string }
}

export async function getToolStatus(): Promise<ToolStatus> {
  const [ytdlpPath, ffmpegPath] = await Promise.all([
    findBinary('yt-dlp'),
    findBinary('ffmpeg'),
  ])

  let version: string | undefined
  if (ytdlpPath) {
    try {
      const { stdout } = await execFileAsync(ytdlpPath, ['--version'], {
        timeout: 15_000,
      })
      version = stdout.trim()
    } catch {
      // version lookup failed, binary still exists
    }
  }

  return {
    ytdlp: { found: !!ytdlpPath, path: ytdlpPath ?? undefined, version },
    ffmpeg: { found: !!ffmpegPath, path: ffmpegPath ?? undefined },
  }
}

export interface VideoInfo {
  id: string
  title: string
  channel: string
  duration: number
  thumbnail: string | null
}

export async function fetchVideoInfo(url: string): Promise<VideoInfo> {
  const ytdlpPath = await findBinary('yt-dlp')
  if (!ytdlpPath) {
    throw new Error('yt-dlp is not installed')
  }

  const { stdout } = await execFileAsync(
    ytdlpPath,
    ['-J', '--no-playlist', '--no-warnings', url],
    { timeout: 60_000, maxBuffer: 64 * 1024 * 1024 },
  )

  const data = JSON.parse(stdout)
  return {
    id: data.id ?? '',
    title: data.title ?? 'Untitled',
    channel: data.channel ?? data.uploader ?? '',
    duration: typeof data.duration === 'number' ? data.duration : 0,
    thumbnail: data.thumbnail ?? null,
  }
}

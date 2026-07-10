import { NextResponse } from 'next/server'
import { fetchVideoInfo, isValidYouTubeUrl } from '@/lib/ytdlp'

export const runtime = 'nodejs'
export const maxDuration = 120

export async function POST(request: Request) {
  try {
    const { url } = await request.json()

    if (typeof url !== 'string' || !isValidYouTubeUrl(url)) {
      return NextResponse.json(
        { error: 'Please enter a valid YouTube URL.' },
        { status: 400 },
      )
    }

    const info = await fetchVideoInfo(url)
    return NextResponse.json(info)
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error'
    console.error('[info] yt-dlp failed:', message)

    if (message.includes('not installed')) {
      return NextResponse.json(
        { error: 'yt-dlp is not installed on this machine.' },
        { status: 500 },
      )
    }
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
      { error: 'Could not fetch video info. Check the URL and try again.' },
      { status: 500 },
    )
  }
}

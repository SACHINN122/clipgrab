/** Parse "HH:MM:SS", "MM:SS", or plain seconds into seconds. Returns null if invalid. */
export function parseTimeToSeconds(input: string): number | null {
  const trimmed = input.trim()
  if (!trimmed) return null
  if (/^\d+(\.\d+)?$/.test(trimmed)) return Number(trimmed)

  const parts = trimmed.split(':')
  if (parts.length < 2 || parts.length > 3) return null
  if (parts.some((p) => !/^\d+(\.\d+)?$/.test(p))) return null

  const nums = parts.map(Number)
  if (parts.length === 2) return nums[0] * 60 + nums[1]
  return nums[0] * 3600 + nums[1] * 60 + nums[2]
}

/** Format seconds as "H:MM:SS" or "M:SS". */
export function formatSeconds(total: number): string {
  const s = Math.max(0, Math.floor(total))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`
}

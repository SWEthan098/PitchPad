// src/lib/recording.ts
// Browser recording helpers shared by the practice page and the AI assistant.

// Chrome's default (~128 kbps) reaches Vercel's 4.5 MB request limit in under 5 minutes.
// 48 kbps is ample for speech and allows roughly 12 minutes.
export const RECORDER_OPTIONS: MediaRecorderOptions = { audioBitsPerSecond: 48_000 }

/** Safari records MP4, not WebM. Label the file with its real type or transcription rejects it. */
export function recordingFile(chunks: Blob[], mimeType: string): File {
  const type = mimeType || 'audio/webm'
  const ext = type.includes('mp4') ? 'mp4' : type.includes('ogg') ? 'ogg' : 'webm'
  return new File(chunks, `recording.${ext}`, { type })
}

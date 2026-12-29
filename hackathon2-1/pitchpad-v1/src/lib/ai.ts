// src/lib/ai.ts
// One place for AI model names and response parsing, so that a model retirement
// is an environment change instead of an edit to every route.
import type Anthropic from '@anthropic-ai/sdk'

// claude-sonnet-4-20250514 was retired on 2026-06-15. claude-sonnet-5-5 is the documented replacement.
export const COACH_MODEL = process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5'

// whisper-1 shuts down on 2027-02-26.
export const TRANSCRIBE_MODEL = process.env.OPENAI_TRANSCRIBE_MODEL || 'whisper-1'

// Current Claude models count thinking towards max_tokens, so the original 600-2000 limits can
// cut an answer short. This is a ceiling, not a target.
export const MAX_TOKENS = 8000

/** Current models may return thinking blocks before the text, so select by type and not by position. */
export function textFrom(message: Pick<Anthropic.Message, 'content'>): string {
  return message.content
    .flatMap(block => (block.type === 'text' ? [block.text] : []))
    .join('')
    .trim()
}

/** Parses a JSON object from model output, with or without code fences. Returns null if there is none. */
export function parseJsonObject<T = any>(text: string): T | null {
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start === -1 || end <= start) return null
  try {
    return JSON.parse(text.slice(start, end + 1)) as T
  } catch {
    return null
  }
}

/** whisper-1 takes `language`. Its replacement, gpt-transcribe, uses `languages` instead and can detect it. */
export function transcriptionParams(file: File) {
  return {
    file,
    model: TRANSCRIBE_MODEL,
    response_format: 'text' as const,
    ...(TRANSCRIBE_MODEL.startsWith('whisper') ? { language: 'en' } : {}),
  }
}

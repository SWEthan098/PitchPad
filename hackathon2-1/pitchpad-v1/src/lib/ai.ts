// src/lib/ai.ts
// One place for AI model names and response parsing, so that a model retirement
// is an environment change instead of an edit to every route.
import type Anthropic from '@anthropic-ai/sdk'

// The cheapest current model from each provider. If you change one, add its price to src/lib/ai-budget.ts.
export const COACH_MODEL = process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5'
export const TRANSCRIBE_MODEL = process.env.OPENAI_TRANSCRIBE_MODEL || 'gpt-transcribe'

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

/** whisper-1 (gone on 2027-02-26) needs its own options. gpt-transcribe detects the language and returns JSON. */
export function transcriptionParams(file: File) {
  return TRANSCRIBE_MODEL.startsWith('whisper')
    ? { file, model: TRANSCRIBE_MODEL, language: 'en', response_format: 'text' as const }
    : { file, model: TRANSCRIBE_MODEL }
}

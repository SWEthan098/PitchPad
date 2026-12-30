// src/lib/ai-budget.ts
// Keeps AI spending under a monthly budget for the whole site, and stops one person from using it all.
// Every paid AI call must be preceded by checkAiBudget and followed by logClaude or logTranscription.
import { NextResponse } from 'next/server'
import type Anthropic from '@anthropic-ai/sdk'
import { prisma } from '@/lib/prisma'
import { COACH_MODEL, TRANSCRIBE_MODEL } from '@/lib/ai'

// A missing or mistyped setting must not mean "no limit"
const parsedBudget = parseFloat(process.env.AI_BUDGET_USD ?? '')
const BUDGET_USD = Number.isFinite(parsedBudget) ? parsedBudget : 5

/** Uses per person in 24 hours */
const DAILY_LIMIT = { take: 30, deck: 10, chat: 40 }
const LIMIT_LABEL = { take: 'recordings', deck: 'pitch decks', chat: 'assistant messages' }
export type AiUse = keyof typeof DAILY_LIMIT

// USD per million tokens, checked 2026-12-29. Unknown models are charged at the higher Sonnet price.
const CLAUDE_PRICE: Record<string, { input: number; output: number }> = {
  'claude-haiku-5-5': { input: 0.1, output: 0.5 },
  'claude-sonnet-5-5': { input: 2, output: 10 },
}
// USD per minute of audio, checked 2026-12-29
const AUDIO_PRICE: Record<string, number> = { 'gpt-transcribe': 0.0045 }
const FALLBACK_AUDIO_PRICE = 0.006

// The browser records at 48 kbps, which is 6000 bytes a second. Quiet audio can compress well below that.
const BYTES_PER_SECOND = 6000
const MIN_BYTES_PER_SECOND = 750

/** Returns the reply to send when the call must not go ahead, or null when it may. */
export async function checkAiBudget(userId: string, use: AiUse): Promise<NextResponse | null> {
  const now = new Date()
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
  const [month, usedToday] = await Promise.all([
    prisma.aiUsage.aggregate({ where: { createdAt: { gte: monthStart } }, _sum: { costUsd: true } }),
    prisma.aiUsage.count({ where: { userId, use, createdAt: { gte: new Date(now.getTime() - 24 * 60 * 60 * 1000) } } }),
  ])

  if ((month._sum.costUsd ?? 0) >= BUDGET_USD) {
    return NextResponse.json({ error: 'PitchPad has used its AI budget for this month. AI features come back on the 1st.' }, { status: 429 })
  }
  if (usedToday >= DAILY_LIMIT[use]) {
    return NextResponse.json({ error: `You have reached the limit of ${DAILY_LIMIT[use]} ${LIMIT_LABEL[use]} in 24 hours.` }, { status: 429 })
  }
  return null
}

/** `use` is null for a follow-up call that belongs to a use already counted, such as coaching after a transcript. */
export async function logClaude(userId: string, use: AiUse | null, usage: Anthropic.Message['usage']) {
  const price = CLAUDE_PRICE[COACH_MODEL] ?? CLAUDE_PRICE['claude-sonnet-5-5']
  await prisma.aiUsage.create({
    data: { userId, use, model: COACH_MODEL, costUsd: (usage.input_tokens * price.input + usage.output_tokens * price.output) / 1_000_000 },
  })
}

/** The browser reports the length, so the file size limits it both ways: a false length can neither hide a cost nor use up the budget. */
export async function logTranscription(userId: string, seconds: number, bytes: number) {
  const billed = Math.min(Math.max(seconds || 0, bytes / BYTES_PER_SECOND), bytes / MIN_BYTES_PER_SECOND)
  await prisma.aiUsage.create({
    data: { userId, use: 'take', model: TRANSCRIBE_MODEL, costUsd: (billed / 60) * (AUDIO_PRICE[TRANSCRIBE_MODEL] ?? FALLBACK_AUDIO_PRICE) },
  })
}

// src/app/api/pitch-deck/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { getSupabaseServerClient } from '@/lib/supabase'
import { createAlert } from '@/lib/alerts'
import Anthropic from '@anthropic-ai/sdk'
import { COACH_MODEL, MAX_TOKENS, parseJsonObject, textFrom } from '@/lib/ai'
import { checkAiBudget, logClaude } from '@/lib/ai-budget'
import type { PitchSlide } from '@/types'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY || 'missing' })

const SYSTEM_PROMPT = `You are an expert pitch deck consultant for the PitchPad platform.
Given an idea and reviewer feedback, generate an 8-slide investor pitch deck.

Return ONLY a valid JSON object:
{
  "slides": [
    {
      "id": 1,
      "type": "cover",
      "title": "Slide title",
      "headline": "Compelling one-liner (max 10 words)",
      "body": "2-3 sentences of supporting context",
      "bullets": ["Point 1", "Point 2", "Point 3"],
      "metric": { "value": "$2B", "label": "Market size" }
    }
  ]
}

Slide types in order: cover, problem, solution, market, traction, team, ask, summary
- bullets: optional, 3-4 items when present
- metric: optional, only when a strong single data point exists
Return ONLY the JSON.`

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const blocked = await checkAiBudget(session.user.id, 'deck')
  if (blocked) return blocked

  const { ideaId } = await req.json()
  const sb = getSupabaseServerClient()

  const { data: ideaData } = await sb.from('ideas').select('*').eq('id', ideaId).single()
  const idea = ideaData as any
  if (!idea) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  if (idea.author_id !== session.user.id && session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { data: feedbacks } = await (sb.from('feedbacks') as any)
    .select('content, score_clarity, score_market')
    .eq('idea_id', ideaId)
    .in('visibility', ['TEAM', 'PUBLIC'])
    .order('created_at', { ascending: false })
    .limit(8)

  const feedbackSummary = feedbacks?.length
    ? feedbacks.map((f: any, i: number) =>
        `Reviewer ${i + 1}: ${f.content}` +
        (f.score_clarity ? ` (Clarity: ${f.score_clarity}/5, Market: ${f.score_market}/5)` : '')
      ).join('\n\n')
    : 'No feedback yet — generate based on the idea content.'

  const userMessage = `
IDEA TITLE: ${idea.title}
PROBLEM: ${idea.problem}
SOLUTION: ${idea.solution}
MARKET: ${idea.market}
${idea.ask ? `THE ASK: ${idea.ask}` : ''}

REVIEWER FEEDBACK:
${feedbackSummary}

Generate the 8-slide pitch deck JSON now.`.trim()

  const message = await client.messages.create({
    model: COACH_MODEL,
    max_tokens: MAX_TOKENS,
    system: SYSTEM_PROMPT,
    messages: [{ role: 'user', content: userMessage }],
  })

  await logClaude(session.user.id, 'deck', message.usage)
  const deckData = parseJsonObject<{ slides: PitchSlide[] }>(textFrom(message))
  if (!deckData?.slides?.length) {
    return NextResponse.json({ error: 'The AI returned an incomplete deck. Please try again.' }, { status: 502 })
  }

  // Upsert pitch deck
  const { data: existingData } = await sb.from('pitch_decks')
    .select('id, version').eq('idea_id', ideaId).order('version', { ascending: false }).limit(1).single()
  const existing = existingData as { id: string; version: number } | null

  if (existing) {
    await (sb.from('pitch_decks') as any).update({ slides: deckData.slides, version: existing.version + 1 }).eq('id', existing.id)
  } else {
    await (sb.from('pitch_decks') as any).insert({ id: crypto.randomUUID(), idea_id: ideaId, slides: deckData.slides, version: 1 })
  }

  // Alert the creator
  await createAlert({
    userId: session.user.id,
    type: 'DECK_READY',
    title: 'Pitch deck ready',
    message: `Your deck for "${idea.title}" has been generated — ${deckData.slides.length} slides ready to export.`,
    ideaId,
  })

  return NextResponse.json({ data: deckData })
}

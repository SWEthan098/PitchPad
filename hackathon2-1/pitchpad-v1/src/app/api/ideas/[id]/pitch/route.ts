// POST /api/ideas/:id/pitch — generate pitch deck summary
import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import Anthropic from '@anthropic-ai/sdk'
import { COACH_MODEL, MAX_TOKENS, parseJsonObject, textFrom } from '@/lib/ai'
import { checkAiBudget, logClaude } from '@/lib/ai-budget'

export const maxDuration = 60

const SYSTEM_PROMPT = `You are an expert pitch consultant for the PitchPad platform.
Given an idea and reviewer feedback, generate an 8-slide investor pitch deck.

Return ONLY valid JSON:
{
  "slides": [
    {
      "id": 1,
      "type": "cover|problem|solution|market|traction|team|ask|summary",
      "headline": "Compelling one-liner (max 10 words)",
      "body": "2-3 sentences of context",
      "bullets": ["optional", "bullet", "points"],
      "metric": { "value": "$2B", "label": "Market size" }
    }
  ],
  "summary": "3-sentence executive summary of the entire pitch",
  "strengthScore": 78,
  "topRecommendation": "Single most important improvement to make"
}
Return ONLY the JSON, no markdown fences.`

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params

  const anthropicApiKey = process.env.ANTHROPIC_API_KEY
  if (!anthropicApiKey) {
    return NextResponse.json({ error: 'ANTHROPIC_API_KEY not configured' }, { status: 500 })
  }

  const client = new Anthropic({ apiKey: anthropicApiKey })

  const idea = await prisma.idea.findUnique({
    where: { id },
    include: {
      feedbacks: {
        where: { visibility: { in: ['TEAM', 'PUBLIC'] } },
        orderBy: { createdAt: 'desc' },
        take: 8,
      }
    }
  })

  if (!idea) return NextResponse.json({ error: 'Idea not found' }, { status: 404 })
  if (idea.authorId !== session.user.id && session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const blocked = await checkAiBudget(session.user.id, 'deck')
  if (blocked) return blocked

  const feedbackText = idea.feedbacks.length
    ? idea.feedbacks.map((f, i) =>
        `Reviewer ${i + 1}: ${f.content}` +
        (f.scoreclarity ? ` [Clarity:${f.scoreclarity} Market:${f.scoreMarket} Innovation:${f.scoreInnovation} Execution:${f.scoreExecution}]` : '')
      ).join('\n')
    : 'No reviewer feedback yet.'

  let deckData: any = null
  try {
    const message = await client.messages.create({
      model: COACH_MODEL,
      max_tokens: MAX_TOKENS,
      system: SYSTEM_PROMPT,
      messages: [{
        role: 'user',
        content: `TITLE: ${idea.title}\nPROBLEM: ${idea.problem}\nSOLUTION: ${idea.solution}\nMARKET: ${idea.market}\n${idea.ask ? `ASK: ${idea.ask}\n` : ''}FEEDBACK:\n${feedbackText}`
      }],
    })
    await logClaude(session.user.id, 'deck', message.usage)
    deckData = parseJsonObject(textFrom(message))
  } catch (err) {
    console.error('Deck generation failed:', err)
    return NextResponse.json({ error: 'Deck generation failed. Please try again.' }, { status: 502 })
  }
  if (!deckData?.slides?.length) {
    return NextResponse.json({ error: 'The AI returned an incomplete deck. Please try again.' }, { status: 502 })
  }

  // Upsert pitch deck
  const existingDeck = await prisma.pitchDeck.findFirst({
    where: { ideaId: id },
    orderBy: { version: 'desc' },
  })

  if (existingDeck) {
    await prisma.pitchDeck.update({
      where: { id: existingDeck.id },
      data: {
        slides: deckData.slides,
        version: existingDeck.version + 1,
      }
    })
  } else {
    await prisma.pitchDeck.create({
      data: {
        ideaId: id,
        slides: deckData.slides,
        version: 1,
      }
    })
  }

  // Update idea pitch score
  if (deckData.strengthScore) {
    await prisma.idea.update({
      where: { id },
      data: { pitchScore: deckData.strengthScore }
    })
  }

  return NextResponse.json({
    data: {
      slides: deckData.slides,
      summary: deckData.summary ?? null,
      strengthScore: deckData.strengthScore ?? null,
      topRecommendation: deckData.topRecommendation ?? null,
    }
  })
}

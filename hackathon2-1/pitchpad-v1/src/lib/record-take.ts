// src/lib/record-take.ts
// Turns one uploaded recording into a transcript, metrics and coaching, and saves it as a take.
// Callers must check that the user may practice against the target before calling this.
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import OpenAI from 'openai'
import Anthropic from '@anthropic-ai/sdk'
import { countFillerWords } from '@/lib/utils'
import { COACH_MODEL, MAX_TOKENS, parseJsonObject, textFrom, transcriptionParams } from '@/lib/ai'

const IDEAL_WPM_MIN = 130
const IDEAL_WPM_MAX = 160

// Every take costs money, and anyone can sign up. Override with MAX_TAKES_PER_DAY.
const MAX_TAKES_PER_DAY = Number(process.env.MAX_TAKES_PER_DAY) || 30

function calcPacingScore(wpm: number): number {
  if (wpm >= IDEAL_WPM_MIN && wpm <= IDEAL_WPM_MAX) return 95
  if (wpm < IDEAL_WPM_MIN) return Math.max(20, 95 - (IDEAL_WPM_MIN - wpm) * 1.5)
  return Math.max(20, 95 - (wpm - IDEAL_WPM_MAX) * 1.5)
}

interface TakeTarget {
  ideaId?: string
  assignmentId?: string
  /** Words the pitch should mention, for keyword match */
  keywords?: string[]
  /** What the speaker was asked to do, for the coach */
  brief?: string
}

export async function recordTake(req: NextRequest, userId: string, target: TakeTarget) {
  const openaiApiKey = process.env.OPENAI_API_KEY
  const anthropicApiKey = process.env.ANTHROPIC_API_KEY
  if (!openaiApiKey) {
    return NextResponse.json({ error: 'OPENAI_API_KEY not configured' }, { status: 500 })
  }
  if (!anthropicApiKey) {
    return NextResponse.json({ error: 'ANTHROPIC_API_KEY not configured' }, { status: 500 })
  }

  const openai = new OpenAI({ apiKey: openaiApiKey })
  const anthropic = new Anthropic({ apiKey: anthropicApiKey })

  const formData = await req.formData()
  const audioFile = formData.get('audio') as File | null
  const durationSec = parseInt((formData.get('duration') as string) ?? '0', 10)

  if (!audioFile) return NextResponse.json({ error: 'No audio file provided' }, { status: 400 })

  const takesToday = await prisma.practiceSession.count({
    where: { userId, createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } },
  })
  if (takesToday >= MAX_TAKES_PER_DAY) {
    return NextResponse.json({ error: `You have reached the limit of ${MAX_TAKES_PER_DAY} takes in 24 hours.` }, { status: 429 })
  }

  let transcript = ''
  try {
    const transcription = await openai.audio.transcriptions.create(transcriptionParams(audioFile))
    transcript = typeof transcription === 'string' ? transcription : (transcription as any).text ?? ''
  } catch (err) {
    console.error('Practice transcription failed:', err)
    return NextResponse.json({ error: 'Could not transcribe the recording. Please try again.' }, { status: 502 })
  }
  if (!transcript.trim()) {
    return NextResponse.json({ error: 'No speech was detected. Check your microphone and try again.' }, { status: 422 })
  }

  const wordCount = transcript.split(/\s+/).filter(Boolean).length
  const wpm = durationSec > 0 ? Math.round((wordCount / durationSec) * 60) : 0
  const fillerWords = countFillerWords(transcript)
  const pacingScore = Math.round(calcPacingScore(wpm))

  const sentences = transcript.split(/[.!?]+/).filter((s: string) => s.trim().length > 10)
  const avgSentenceLen = sentences.length ? wordCount / sentences.length : 0
  const clarityScore = Math.round(Math.max(20, Math.min(100,
    100 - Math.abs(avgSentenceLen - 18) * 2 - fillerWords * 3
  )))

  let keywordMatch: number | null = null
  if (target.keywords) {
    const keywords = target.keywords.map(w => w.toLowerCase().replace(/[^a-z]/g, '')).filter(w => w.length > 4)
    const uniqueKeywords = [...new Set(keywords)]
    const lowerTranscript = transcript.toLowerCase()
    const matched = uniqueKeywords.filter(kw => lowerTranscript.includes(kw))
    keywordMatch = uniqueKeywords.length
      ? Math.round((matched.length / uniqueKeywords.length) * 100)
      : 50
  }

  // The measured metrics above stand on their own, so a coaching failure must not lose the session.
  let aiText = ''
  try {
    const coachMsg = await anthropic.messages.create({
      model: COACH_MODEL,
      max_tokens: MAX_TOKENS,
      messages: [{
        role: 'user',
        content: `You are a pitch delivery coach. Analyze this recorded pitch transcript and rate the delivery.

TRANSCRIPT:
${transcript}

METRICS:
- Duration: ${durationSec}s | Pace: ${wpm} WPM (ideal: 130-160)
- Filler words: ${fillerWords} | Clarity: ${clarityScore}/100${keywordMatch === null ? '' : ` | Keywords hit: ${keywordMatch}%`}${target.brief ? `\n\nASSIGNMENT (judge the pitch against this):\n${target.brief}` : ''}

Respond with JSON only:
{
  "delivery_score": <1-10 rating>,
  "overall": "<1 sentence overall impression>",
  "strengths": "<what worked well, cite specific phrases>",
  "improvements": "<top 2 things to improve with concrete suggestions>",
  "pacing": "<pacing feedback based on WPM>"
}

Rating guide:
1-3: Needs significant work (unclear, many fillers, poor pacing)
4-5: Getting there (some good points but needs polish)
6-7: Good (clear message, reasonable pacing, minor issues)
8-9: Excellent (compelling, confident, well-paced)
10: Outstanding (investor-ready, memorable delivery)

Be direct, specific, and encouraging. Return ONLY valid JSON.`
      }],
    })
    aiText = textFrom(coachMsg)
  } catch (err) {
    console.error('Practice coaching failed:', err)
  }

  // No score is better than an invented one: delivery_score stays null when there is no valid evaluation.
  const evaluation: any = parseJsonObject(aiText) ?? {
    delivery_score: null,
    overall: aiText || 'AI coaching is unavailable right now. Your measured metrics are below.',
  }

  const rawScore = Number(evaluation.delivery_score ?? NaN)
  const deliveryScore = rawScore >= 1 && rawScore <= 10 ? rawScore : null

  const practiceSession = await prisma.practiceSession.create({
    data: {
      transcript,
      durationSec,
      wpm,
      deliveryScore,
      fillerWords,
      pacingScore,
      clarityScore,
      keywordMatch,
      aiFeedback: JSON.stringify(evaluation),
      ideaId: target.ideaId,
      assignmentId: target.assignmentId,
      userId,
    },
  })

  return NextResponse.json({
    transcript,
    evaluation: {
      delivery_score: deliveryScore,
      overall: evaluation.overall ?? '',
      strengths: evaluation.strengths ?? '',
      improvements: evaluation.improvements ?? '',
      pacing: evaluation.pacing ?? `Your pace was ${wpm} WPM`,
    },
    metrics: {
      durationSec,
      wpm,
      fillerWords,
      pacingScore,
      clarityScore,
      keywordMatch,
    },
    sessionId: practiceSession.id,
  })
}

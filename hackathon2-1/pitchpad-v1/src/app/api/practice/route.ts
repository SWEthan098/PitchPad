// GET /api/practice — the signed-in user's own practice history. Never returns anyone else's.
import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { parseJsonObject } from '@/lib/ai'

const RECENT_LIMIT = 50

export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const where = { userId: session.user.id }
  const [totals, recent] = await Promise.all([
    prisma.practiceSession.aggregate({
      where,
      _count: true,
      _sum: { durationSec: true },
      _avg: { deliveryScore: true },
      _max: { deliveryScore: true },
    }),
    prisma.practiceSession.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: RECENT_LIMIT,
      select: {
        id: true, createdAt: true, durationSec: true, wpm: true, deliveryScore: true,
        fillerWords: true, clarityScore: true, transcript: true, aiFeedback: true,
        idea: { select: { title: true } },
        assignment: { select: { title: true } },
      },
    }),
  ])

  return NextResponse.json({
    totals: {
      takes: totals._count,
      seconds: totals._sum.durationSec ?? 0,
      avgScore: totals._avg.deliveryScore,
      bestScore: totals._max.deliveryScore,
    },
    sessions: recent.map(({ aiFeedback, idea, assignment, fillerWords, ...s }) => ({
      ...s,
      title: idea?.title ?? assignment?.title ?? 'Practice',
      fillerWords,
      fillersPerMin: s.durationSec > 0 ? Math.round((fillerWords / s.durationSec) * 600) / 10 : null,
      feedback: aiFeedback ? parseJsonObject(aiFeedback) : null,
    })),
  })
}

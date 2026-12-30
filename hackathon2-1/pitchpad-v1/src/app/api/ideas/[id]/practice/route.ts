// POST /api/ideas/:id/practice - upload audio, get Whisper transcript + delivery score
import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { recordTake } from '@/lib/record-take'

export const maxDuration = 60

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params

  // You practice your own ideas, not ones you are reviewing
  const idea = await prisma.idea.findFirst({
    where: { id, authorId: session.user.id },
    select: { title: true, solution: true, market: true },
  })
  if (!idea) return NextResponse.json({ error: 'Idea not found' }, { status: 404 })

  return recordTake(req, session.user.id, {
    ideaId: id,
    keywords: [
      ...idea.title.split(' '),
      ...idea.solution.split(' ').slice(0, 20),
      ...idea.market.split(' ').slice(0, 10),
    ],
  })
}

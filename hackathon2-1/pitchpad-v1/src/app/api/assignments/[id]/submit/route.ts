// POST /api/assignments/:id/submit — share one of my takes with the instructor. Submitting again replaces it.
import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { assignmentFor } from '@/lib/classes'

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params
  const userId = session.user.id

  const assignment = await assignmentFor(id, userId)
  if (assignment?.role !== 'STUDENT') return NextResponse.json({ error: 'Assignment not found' }, { status: 404 })

  const body = await req.json().catch(() => null)
  const [take, takeCount] = await Promise.all([
    prisma.practiceSession.findFirst({
      where: { id: String(body?.takeId ?? ''), userId, assignmentId: id },
      select: { id: true },
    }),
    prisma.practiceSession.count({ where: { userId, assignmentId: id } }),
  ])
  if (!take) return NextResponse.json({ error: 'Take not found' }, { status: 404 })
  if (takeCount < assignment.requiredTakes) {
    return NextResponse.json({ error: `Record ${assignment.requiredTakes} takes before you submit. You have ${takeCount}.` }, { status: 400 })
  }

  const submission = await prisma.submission.upsert({
    where: { assignmentId_userId: { assignmentId: id, userId } },
    create: { assignmentId: id, userId, takeId: take.id },
    update: { takeId: take.id, submittedAt: new Date() },
    select: { takeId: true, submittedAt: true },
  })
  return NextResponse.json(submission)
}

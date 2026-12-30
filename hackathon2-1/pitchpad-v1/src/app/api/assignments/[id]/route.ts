// GET /api/assignments/:id — students get their own takes, instructors get the roster. DELETE — instructors only.
import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { assignmentFor, assignmentRoster } from '@/lib/classes'
import { parseJsonObject } from '@/lib/ai'

type Context = { params: Promise<{ id: string }> }

export async function GET(_req: NextRequest, { params }: Context) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params

  const assignment = await assignmentFor(id, session.user.id)
  if (!assignment) return NextResponse.json({ error: 'Assignment not found' }, { status: 404 })

  if (assignment.role === 'INSTRUCTOR') {
    const roster = await assignmentRoster(assignment)
    return NextResponse.json({
      ...assignment,
      roster: roster.map(r => ({
        ...r,
        submission: r.submission && {
          ...r.submission,
          take: { ...r.submission.take, aiFeedback: undefined, feedback: parseJsonObject(r.submission.take.aiFeedback ?? '') },
        },
      })),
    })
  }

  const [takes, submission] = await Promise.all([
    prisma.practiceSession.findMany({
      where: { assignmentId: id, userId: session.user.id },
      orderBy: { createdAt: 'desc' },
      select: { id: true, createdAt: true, durationSec: true, wpm: true, deliveryScore: true, fillerWords: true },
    }),
    prisma.submission.findUnique({
      where: { assignmentId_userId: { assignmentId: id, userId: session.user.id } },
      select: { takeId: true, submittedAt: true },
    }),
  ])
  return NextResponse.json({ ...assignment, takes, submission })
}

export async function DELETE(_req: NextRequest, { params }: Context) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params

  const assignment = await assignmentFor(id, session.user.id)
  if (assignment?.role !== 'INSTRUCTOR') return NextResponse.json({ error: 'Assignment not found' }, { status: 404 })
  await prisma.assignment.delete({ where: { id } })
  return NextResponse.json({ success: true })
}

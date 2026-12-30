// POST /api/assignments/:id/practice — record a take for an assignment. Private until submitted.
import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { assignmentFor } from '@/lib/classes'
import { recordTake } from '@/lib/record-take'

export const maxDuration = 60

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params

  const assignment = await assignmentFor(id, session.user.id)
  if (!assignment) return NextResponse.json({ error: 'Assignment not found' }, { status: 404 })

  return recordTake(req, session.user.id, {
    assignmentId: id,
    brief: `${assignment.title}\n${assignment.instructions}`,
  })
}

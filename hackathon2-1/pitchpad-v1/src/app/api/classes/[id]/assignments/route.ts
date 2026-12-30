// POST /api/classes/:id/assignments — instructors only
import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { classRole } from '@/lib/classes'
import { z } from 'zod'

const schema = z.object({
  title: z.string().trim().min(2).max(120),
  instructions: z.string().trim().min(10).max(4000),
  dueAt: z.string().datetime().nullish(),
  requiredTakes: z.number().int().min(1).max(20).default(1),
})

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params

  if ((await classRole(id, session.user.id)) !== 'INSTRUCTOR') {
    return NextResponse.json({ error: 'Class not found' }, { status: 404 })
  }
  const parsed = schema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Add a title, instructions of at least 10 characters, and 1 to 20 required takes.' }, { status: 400 })
  }

  const { dueAt, ...data } = parsed.data
  const assignment = await prisma.assignment.create({
    data: { ...data, dueAt: dueAt ? new Date(dueAt) : null, classroomId: id },
    select: { id: true },
  })
  return NextResponse.json(assignment, { status: 201 })
}

// GET /api/classes — classes I am in. POST — create one and become its instructor.
import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { newJoinCode } from '@/lib/classes'
import { z } from 'zod'

const schema = z.object({
  name: z.string().trim().min(2).max(100),
  term: z.string().trim().max(40).optional(),
})

export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const memberships = await prisma.classMember.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: 'desc' },
    select: {
      role: true,
      classroom: {
        select: {
          id: true, name: true, term: true,
          _count: { select: { assignments: true, members: { where: { role: 'STUDENT' } } } },
        },
      },
    },
  })

  return NextResponse.json(memberships.map(({ role, classroom: { _count, ...c } }) => ({
    ...c, role, students: _count.members, assignments: _count.assignments,
  })))
}

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const parsed = schema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Enter a class name of 2 to 100 characters.' }, { status: 400 })

  const classroom = await prisma.classroom.create({
    data: {
      name: parsed.data.name,
      term: parsed.data.term || null,
      joinCode: newJoinCode(),
      members: { create: { userId: session.user.id, role: 'INSTRUCTOR' } },
    },
    select: { id: true },
  })
  return NextResponse.json(classroom, { status: 201 })
}

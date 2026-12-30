// GET /api/classes/:id — a class, shaped by the viewer's role. DELETE — instructors only.
import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { classRole } from '@/lib/classes'

type Context = { params: Promise<{ id: string }> }

export async function GET(_req: NextRequest, { params }: Context) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params

  const role = await classRole(id, session.user.id)
  if (!role) return NextResponse.json({ error: 'Class not found' }, { status: 404 })
  const teaching = role === 'INSTRUCTOR'

  const classroom = await prisma.classroom.findUniqueOrThrow({
    where: { id },
    select: {
      id: true, name: true, term: true, joinCode: true,
      members: {
        orderBy: { user: { name: 'asc' } },
        select: { role: true, user: { select: { id: true, name: true, email: true } } },
      },
      assignments: {
        orderBy: { createdAt: 'desc' },
        select: {
          id: true, title: true, dueAt: true, requiredTakes: true,
          _count: { select: { submissions: true } },
          submissions: { where: { userId: session.user.id }, select: { submittedAt: true } },
        },
      },
    },
  })

  const { members, joinCode, assignments, ...rest } = classroom
  return NextResponse.json({
    ...rest,
    role,
    instructors: members.filter(m => m.role === 'INSTRUCTOR').map(m => m.user.name ?? m.user.email),
    assignments: assignments.map(({ _count, submissions, ...a }) => ({
      ...a,
      submittedAt: submissions[0]?.submittedAt ?? null,
      ...(teaching ? { submitted: _count.submissions } : {}),
    })),
    // Students do not see each other or the join code
    ...(teaching ? { joinCode, students: members.filter(m => m.role === 'STUDENT').map(m => m.user) } : {}),
  })
}

export async function DELETE(_req: NextRequest, { params }: Context) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params

  if ((await classRole(id, session.user.id)) !== 'INSTRUCTOR') {
    return NextResponse.json({ error: 'Class not found' }, { status: 404 })
  }
  // Students keep their own takes; submissions and assignments go with the class
  await prisma.classroom.delete({ where: { id } })
  return NextResponse.json({ success: true })
}

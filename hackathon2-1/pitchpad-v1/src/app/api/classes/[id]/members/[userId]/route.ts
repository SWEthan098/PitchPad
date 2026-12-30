// DELETE — a student leaves, or the instructor removes them. Their submissions stop being shared.
import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { classRole } from '@/lib/classes'

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string; userId: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id, userId } = await params

  const isSelf = userId === session.user.id
  if (!isSelf && (await classRole(id, session.user.id)) !== 'INSTRUCTOR') {
    return NextResponse.json({ error: 'Class not found' }, { status: 404 })
  }
  if ((await classRole(id, userId)) !== 'STUDENT') {
    return NextResponse.json({ error: 'That student is not in this class.' }, { status: 404 })
  }

  await prisma.$transaction([
    prisma.submission.deleteMany({ where: { userId, assignment: { classroomId: id } } }),
    prisma.classMember.delete({ where: { classroomId_userId: { classroomId: id, userId } } }),
  ])
  return NextResponse.json({ success: true })
}

// POST /api/classes/join — join as a student. Consent to what the instructor can see is required.
import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { classRole } from '@/lib/classes'
import { z } from 'zod'

const schema = z.object({ code: z.string().trim().toUpperCase(), consent: z.literal(true) })

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const parsed = schema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Enter the class code and accept what your instructor can see.' }, { status: 400 })
  }

  const classroom = await prisma.classroom.findUnique({ where: { joinCode: parsed.data.code }, select: { id: true } })
  if (!classroom) return NextResponse.json({ error: 'No class uses that code. Check it with your instructor.' }, { status: 404 })

  // Joining twice is harmless, and an instructor who tries their own code stays an instructor
  if (!(await classRole(classroom.id, session.user.id))) {
    await prisma.classMember.create({
      data: { classroomId: classroom.id, userId: session.user.id, role: 'STUDENT', consentedAt: new Date() },
    })
  }
  return NextResponse.json(classroom)
}

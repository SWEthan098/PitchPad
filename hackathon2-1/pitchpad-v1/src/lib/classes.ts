// src/lib/classes.ts
import { randomInt } from 'crypto'
import { prisma } from '@/lib/prisma'

// No 0/O or 1/I/L, so codes can be read off a slide
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

export function newJoinCode(): string {
  return Array.from({ length: 8 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('')
}

/** The user's role in a class, or null when they are not in it. */
export async function classRole(classroomId: string, userId: string) {
  const member = await prisma.classMember.findUnique({
    where: { classroomId_userId: { classroomId, userId } },
    select: { role: true },
  })
  return member?.role ?? null
}

/** An assignment plus the user's role in its class, or null when they may not see it. */
export async function assignmentFor(id: string, userId: string) {
  const assignment = await prisma.assignment.findFirst({
    where: { id, classroom: { members: { some: { userId } } } },
    include: { classroom: { select: { id: true, name: true, members: { where: { userId }, select: { role: true } } } } },
  })
  if (!assignment) return null
  const { classroom, ...rest } = assignment
  return { ...rest, classroom: { id: classroom.id, name: classroom.name }, role: classroom.members[0].role }
}

/**
 * Every student in the assignment's class with what an instructor may know:
 * whether the practice requirement is met, and the one take they submitted.
 * Unsubmitted takes must never be added here.
 */
export async function assignmentRoster(assignment: { id: string; requiredTakes: number; dueAt: Date | null; classroom: { id: string } }) {
  const [students, submissions, takes] = await Promise.all([
    prisma.classMember.findMany({
      where: { classroomId: assignment.classroom.id, role: 'STUDENT' },
      select: { user: { select: { id: true, name: true, email: true } } },
      orderBy: { user: { name: 'asc' } },
    }),
    prisma.submission.findMany({
      where: { assignmentId: assignment.id },
      include: {
        take: {
          select: {
            transcript: true, durationSec: true, wpm: true, deliveryScore: true,
            fillerWords: true, clarityScore: true, aiFeedback: true,
          },
        },
      },
    }),
    prisma.practiceSession.groupBy({ by: ['userId'], where: { assignmentId: assignment.id }, _count: true }),
  ])

  return students.map(({ user }) => {
    const submission = submissions.find(s => s.userId === user.id)
    return {
      student: user,
      practiceMet: (takes.find(t => t.userId === user.id)?._count ?? 0) >= assignment.requiredTakes,
      submission: submission
        ? {
            submittedAt: submission.submittedAt,
            late: !!assignment.dueAt && submission.submittedAt > assignment.dueAt,
            take: submission.take,
          }
        : null,
    }
  })
}

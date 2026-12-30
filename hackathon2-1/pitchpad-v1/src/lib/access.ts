// src/lib/access.ts
// Who may see an idea. Every route that loads an idea by id must go through this.
import type { Prisma } from '@prisma/client'

interface Viewer { id: string; role: string }

/**
 * Submitted ideas from other people that this user may review.
 * Instructors: their own students. Site-wide reviewers (set in the database only): everyone.
 */
export function reviewableIdeas(viewer: Viewer): Prisma.IdeaWhereInput {
  const siteWide = viewer.role === 'REVIEWER' || viewer.role === 'ADMIN'
  return {
    status: { not: 'DRAFT' },
    visibility: { in: ['TEAM', 'PUBLIC'] },
    authorId: { not: viewer.id },
    ...(siteWide ? {} : {
      author: {
        classes: {
          some: {
            role: 'STUDENT',
            classroom: { members: { some: { userId: viewer.id, role: 'INSTRUCTOR' } } },
          },
        },
      },
    }),
  }
}

/** Prisma filter for the ideas this user may read. Combine it with the id so a hidden idea is a 404. */
export function visibleIdeas(viewer: Viewer): Prisma.IdeaWhereInput {
  if (viewer.role === 'ADMIN') return {}
  return { OR: [{ authorId: viewer.id }, reviewableIdeas(viewer)] }
}

/** Prisma filter for the classes this user belongs to, optionally in one role. */
export function myClasses(viewer: Pick<Viewer, 'id'>, role?: 'INSTRUCTOR' | 'STUDENT'): Prisma.ClassroomWhereInput {
  return { members: { some: { userId: viewer.id, ...(role ? { role } : {}) } } }
}

/** Removes the reviewer's identity from anonymous feedback, except for the reviewer and admins. */
export function hideAnonymousReviewer<T extends { isAnonymous: boolean; reviewerId: string; reviewer?: unknown }>(
  feedback: T,
  viewer: Viewer,
) {
  if (!feedback.isAnonymous || viewer.role === 'ADMIN' || feedback.reviewerId === viewer.id) return feedback
  return { ...feedback, reviewerId: null, reviewer: null }
}

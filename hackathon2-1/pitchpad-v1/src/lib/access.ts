// src/lib/access.ts
// Who may see an idea. Every route that loads an idea by id must go through this.
import type { Prisma } from '@prisma/client'

interface Viewer { id: string; role: string }

/** Prisma filter for the ideas this user may read. Combine it with the id so a hidden idea is a 404. */
export function visibleIdeas(viewer: Viewer): Prisma.IdeaWhereInput {
  if (viewer.role === 'ADMIN') return {}
  const own: Prisma.IdeaWhereInput = { authorId: viewer.id }
  if (viewer.role !== 'REVIEWER') return own
  return {
    OR: [own, { status: { not: 'DRAFT' }, visibility: { in: ['TEAM', 'PUBLIC'] } }],
  }
}

/** Removes the reviewer's identity from anonymous feedback, except for the reviewer and admins. */
export function hideAnonymousReviewer<T extends { isAnonymous: boolean; reviewerId: string; reviewer?: unknown }>(
  feedback: T,
  viewer: Viewer,
) {
  if (!feedback.isAnonymous || viewer.role === 'ADMIN' || feedback.reviewerId === viewer.id) return feedback
  return { ...feedback, reviewerId: null, reviewer: null }
}

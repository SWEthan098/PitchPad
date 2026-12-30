// GET /api/assignments/:id/export — CSV for a gradebook. Instructors only.
import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { assignmentFor, assignmentRoster } from '@/lib/classes'
import { slugify } from '@/lib/utils'

/** Quotes a cell, and stops spreadsheets from running a student-supplied name as a formula. */
function cell(value: unknown): string {
  const text = String(value ?? '')
  const safe = typeof value === 'string' && /^[=+\-@\t\r]/.test(text) ? `'${text}` : text
  return `"${safe.replace(/"/g, '""')}"`
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const { id } = await params

  const assignment = await assignmentFor(id, session.user.id)
  if (assignment?.role !== 'INSTRUCTOR') return NextResponse.json({ error: 'Assignment not found' }, { status: 404 })

  const rows = [['Name', 'Email', 'Practice met', 'Submitted (UTC)', 'Late', 'Score (1-10)', 'WPM', 'Filler words', 'Clarity', 'Seconds']] as unknown[][]
  for (const { student, practiceMet, submission } of await assignmentRoster(assignment)) {
    const t = submission?.take
    rows.push([
      student.name, student.email, practiceMet ? 'Yes' : 'No',
      submission?.submittedAt.toISOString().slice(0, 16).replace('T', ' '), submission ? (submission.late ? 'Yes' : 'No') : '',
      t?.deliveryScore, t?.wpm, t?.fillerWords, t?.clarityScore, t?.durationSec,
    ])
  }

  return new NextResponse('\uFEFF' + rows.map(r => r.map(cell).join(',')).join('\r\n'), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${slugify(assignment.title) || 'assignment'}.csv"`,
      'Cache-Control': 'private, no-store',
    },
  })
}

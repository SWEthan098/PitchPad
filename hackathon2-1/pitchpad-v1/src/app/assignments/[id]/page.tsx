// src/app/assignments/[id]/page.tsx — Students practice and submit; instructors see who is done
'use client'
import { useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { Badge, ErrorText, PageTitle, SectionTitle, formatDue, send, useSignedInData } from '@/components/class-ui'

interface TakeRow { id: string; createdAt: string; durationSec: number; wpm: number | null; deliveryScore: number | null; fillerWords: number }
interface RosterRow {
  student: { id: string; name: string | null; email: string }
  practiceMet: boolean
  submission: null | {
    submittedAt: string
    late: boolean
    take: Omit<TakeRow, 'id' | 'createdAt'> & { clarityScore: number | null; transcript: string; feedback: null | { overall?: string; strengths?: string; improvements?: string } }
  }
}
interface AssignmentDetail {
  id: string
  title: string
  instructions: string
  dueAt: string | null
  requiredTakes: number
  classroom: { id: string; name: string }
  role: 'INSTRUCTOR' | 'STUDENT'
  takes?: TakeRow[]
  submission?: { takeId: string; submittedAt: string } | null
  roster?: RosterRow[]
}

const when = (iso: string) => new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
const stats = (t: Pick<TakeRow, 'durationSec' | 'wpm' | 'fillerWords'>) =>
  [`${Math.floor(t.durationSec / 60)}:${String(t.durationSec % 60).padStart(2, '0')}`, t.wpm !== null && `${t.wpm} WPM`, `${t.fillerWords} filler${t.fillerWords === 1 ? '' : 's'}`].filter(Boolean).join(' · ')

function Score({ value }: { value: number | null | undefined }) {
  return (
    <span className="tabular-nums" style={{ width: 40, fontSize: 22, fontWeight: 300, color: value == null ? '#CCC' : value >= 8 ? '#00875A' : value >= 5 ? '#FF8800' : '#E2001A' }}>
      {value ?? '—'}
    </span>
  )
}

export default function AssignmentPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const { data: a, error, reload } = useSignedInData<AssignmentDetail>(`/api/assignments/${id}`)
  const [actionError, setActionError] = useState('')
  const [openId, setOpenId] = useState('')

  if (error) return <ErrorText>{error}</ErrorText>
  if (!a) return <div style={{ padding: 40, color: '#999', fontSize: 13 }}>Loading…</div>
  const teaching = a.role === 'INSTRUCTOR'
  const pastDue = !!a.dueAt && new Date(a.dueAt) < new Date()

  async function submitTake(takeId: string) {
    if (a!.submission && pastDue && !window.confirm('The due date has passed, so replacing your submission will mark it late. Continue?')) return
    setActionError('')
    try {
      await send(`/api/assignments/${id}/submit`, 'POST', { takeId })
      reload()
    } catch (err: any) {
      setActionError(err.message)
    }
  }

  async function remove() {
    if (!window.confirm('Delete this assignment and all of its submissions? This cannot be undone.')) return
    try {
      await send(`/api/assignments/${id}`, 'DELETE')
      router.push(`/classes/${a!.classroom.id}`)
    } catch (err: any) {
      setActionError(err.message)
    }
  }

  return (
    <div style={{ maxWidth: 860, margin: '0 auto' }}>
      <Link href={`/classes/${a.classroom.id}`} style={{ display: 'inline-block', fontSize: 13, color: '#E2001A', textDecoration: 'none', marginBottom: 16 }}>← {a.classroom.name}</Link>
      <PageTitle title={a.title} sub={`${formatDue(a.dueAt)} · ${a.requiredTakes} take${a.requiredTakes === 1 ? '' : 's'} required`}>
        {teaching
          ? <a href={`/api/assignments/${id}/export`} className="lv-btn lv-btn-outline">Download results (CSV)</a>
          : <Link href={`/practice?assignment=${id}`} className="lv-btn lv-btn-primary">Record a take</Link>}
      </PageTitle>

      <div className="lv-card anim-fade-up anim-stagger-1" style={{ padding: 24, marginBottom: 24 }}>
        <SectionTitle>Instructions</SectionTitle>
        <p style={{ fontSize: 14, color: '#444', lineHeight: 1.7, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{a.instructions}</p>
      </div>

      {!teaching && (
        <div className="anim-fade-up anim-stagger-2">
          <SectionTitle>Your takes ({a.takes!.length} of {a.requiredTakes} required)</SectionTitle>
          <p style={{ fontSize: 13, color: '#999', marginBottom: 12 }}>
            {a.submission ? `Submitted ${when(a.submission.submittedAt)}. You can submit a different take to replace it.` : 'Only you can see these. Your instructor sees the one you submit.'}
          </p>
          <div className="lv-card">
            {a.takes!.length === 0 && <p style={{ padding: 32, textAlign: 'center', color: '#999', fontSize: 13 }}>No takes yet. Record your first one.</p>}
            {a.takes!.map((t, i) => (
              <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '14px 20px', borderTop: i ? '1px solid #E6E6E6' : 'none' }}>
                <Score value={t.deliveryScore} />
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'block', fontSize: 13, color: '#111' }}>{when(t.createdAt)}</span>
                  <span style={{ display: 'block', fontSize: 12, color: '#999', marginTop: 2 }}>{stats(t)}</span>
                </span>
                {a.submission?.takeId === t.id
                  ? <Badge tone="green">Submitted</Badge>
                  : a.takes!.length >= a.requiredTakes && (
                    <button className="lv-btn lv-btn-outline lv-btn-sm" onClick={() => submitTake(t.id)}>{a.submission ? 'Submit instead' : 'Submit'}</button>
                  )}
              </div>
            ))}
          </div>
          <p style={{ fontSize: 13, marginTop: 12 }}><Link href="/practice/history" style={{ color: '#E2001A', textDecoration: 'none' }}>See coaching notes and transcripts →</Link></p>
        </div>
      )}

      {teaching && (
        <div className="anim-fade-up anim-stagger-2" style={{ marginBottom: 32 }}>
          <SectionTitle>Students ({a.roster!.filter(r => r.submission).length} of {a.roster!.length} submitted)</SectionTitle>
          <div className="lv-card">
            {a.roster!.length === 0 && <p style={{ padding: 32, textAlign: 'center', color: '#999', fontSize: 13 }}>No students in this class yet.</p>}
            {a.roster!.map(({ student, practiceMet, submission: s }, i) => {
              const open = openId === student.id
              return (
                <div key={student.id} style={{ borderTop: i ? '1px solid #E6E6E6' : 'none' }}>
                  <button disabled={!s} onClick={() => setOpenId(open ? '' : student.id)} aria-expanded={open}
                    style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 16, padding: '14px 20px', background: 'none', border: 'none', cursor: s ? 'pointer' : 'default', textAlign: 'left' }}>
                    <Score value={s?.take.deliveryScore} />
                    <span style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
                      <span style={{ display: 'block', fontSize: 13, fontWeight: 500, color: '#111' }}>{student.name ?? student.email}</span>
                      <span style={{ display: 'block', fontSize: 12, color: '#999', marginTop: 2 }}>{s ? stats(s.take) : student.email}</span>
                    </span>
                    {s
                      ? <Badge tone={s.late ? 'amber' : 'green'}>{s.late ? 'Late' : 'Submitted'}</Badge>
                      : practiceMet
                        ? <Badge tone="amber">Practiced, not submitted</Badge>
                        : <Badge tone={pastDue ? 'red' : 'gray'}>{pastDue ? 'Missing' : 'Not yet'}</Badge>}
                  </button>
                  {open && s && (
                    <div style={{ padding: '4px 20px 20px 76px' }}>
                      {([['Submitted', when(s.submittedAt)], ['Overall', s.take.feedback?.overall], ['Strengths', s.take.feedback?.strengths], ['To Improve', s.take.feedback?.improvements], ['Transcript', s.take.transcript]] as const).map(([label, text]) => text && (
                        <div key={label} style={{ marginBottom: 14 }}>
                          <p style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.07em', color: '#999', marginBottom: 6 }}>{label}</p>
                          <p style={{ fontSize: 13, color: '#444', lineHeight: 1.6 }}>{text}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
          <p style={{ fontSize: 12, color: '#999', margin: '12px 0 24px' }}>AI scores are practice feedback, not a grade. Read the transcript before you grade it.</p>
          <button className="lv-btn lv-btn-ghost lv-btn-sm" onClick={remove}>Delete assignment</button>
        </div>
      )}
      <ErrorText>{actionError}</ErrorText>
    </div>
  )
}

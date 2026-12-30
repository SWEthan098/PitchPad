// src/app/classes/[id]/page.tsx — One class: assignments for everyone, code and roster for the instructor
'use client'
import { useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import Link from 'next/link'
import { Badge, ErrorText, PageTitle, SectionTitle, formatDue, send, useSignedInData } from '@/components/class-ui'

interface ClassDetail {
  id: string
  name: string
  term: string | null
  role: 'INSTRUCTOR' | 'STUDENT'
  instructors: string[]
  joinCode?: string
  students?: { id: string; name: string | null; email: string }[]
  assignments: { id: string; title: string; dueAt: string | null; requiredTakes: number; submittedAt: string | null; submitted?: number }[]
}

export default function ClassPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const { data: session } = useSession()
  const { data: room, error, reload } = useSignedInData<ClassDetail>(`/api/classes/${id}`)
  const [adding, setAdding] = useState(false)
  const [copied, setCopied] = useState(false)
  const [actionError, setActionError] = useState('')

  if (error) return <ErrorText>{error}</ErrorText>
  if (!room) return <div style={{ padding: 40, color: '#999', fontSize: 13 }}>Loading…</div>
  const teaching = room.role === 'INSTRUCTOR'

  async function run(question: string, url: string, after: () => void) {
    if (!window.confirm(question)) return
    setActionError('')
    try {
      await send(url, 'DELETE')
      after()
    } catch (err: any) {
      setActionError(err.message)
    }
  }

  async function copyLink() {
    await navigator.clipboard.writeText(`${window.location.origin}/classes?code=${room!.joinCode}`)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div style={{ maxWidth: 860, margin: '0 auto' }}>
      <PageTitle title={room.name} sub={[room.term, `Taught by ${room.instructors.join(', ')}`].filter(Boolean).join(' · ')}>
        {teaching && <Link href="/review" className="lv-btn lv-btn-ghost">Review ideas</Link>}
        {teaching && !adding && <button className="lv-btn lv-btn-primary" onClick={() => setAdding(true)}>New assignment</button>}
      </PageTitle>

      {teaching && (
        <div className="lv-card anim-fade-up anim-stagger-1" style={{ padding: 20, marginBottom: 24, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 16 }}>
          <div style={{ flex: 1, minWidth: 180 }}>
            <span className="lv-label">Class code</span>
            <span style={{ fontFamily: 'IBM Plex Mono', fontSize: 24, letterSpacing: '0.12em', color: '#111' }}>{room.joinCode}</span>
          </div>
          <button className="lv-btn lv-btn-ghost lv-btn-sm" onClick={copyLink}>{copied ? 'Copied' : 'Copy join link'}</button>
        </div>
      )}

      {adding && <AssignmentForm classId={id} onDone={() => { setAdding(false); reload() }} onCancel={() => setAdding(false)} />}

      <div className="anim-fade-up anim-stagger-2" style={{ marginBottom: 32 }}>
        <SectionTitle>Assignments</SectionTitle>
        <div className="lv-card">
          {room.assignments.length === 0 && (
            <p style={{ padding: 32, textAlign: 'center', color: '#999', fontSize: 13 }}>
              {teaching ? 'No assignments yet. Create one to give students something to practice.' : 'No assignments yet.'}
            </p>
          )}
          {room.assignments.map((a, i) => (
            <Link key={a.id} href={`/assignments/${a.id}`} style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '16px 20px', borderTop: i ? '1px solid #E6E6E6' : 'none', textDecoration: 'none' }}>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: 'block', fontSize: 14, fontWeight: 500, color: '#111', overflowWrap: 'anywhere' }}>{a.title}</span>
                <span style={{ display: 'block', fontSize: 12, color: '#999', marginTop: 2 }}>{formatDue(a.dueAt)}</span>
              </span>
              {teaching
                ? <Badge tone="gray">{a.submitted} of {room.students!.length} submitted</Badge>
                : a.submittedAt
                  ? <Badge tone="green">Submitted</Badge>
                  : a.dueAt && new Date(a.dueAt) < new Date()
                    ? <Badge tone="red">Past due</Badge>
                    : <Badge tone="amber">To do</Badge>}
            </Link>
          ))}
        </div>
      </div>

      {teaching && (
        <div className="anim-fade-up anim-stagger-3" style={{ marginBottom: 32 }}>
          <SectionTitle>Students ({room.students!.length})</SectionTitle>
          <div className="lv-card">
            {room.students!.length === 0 && <p style={{ padding: 32, textAlign: 'center', color: '#999', fontSize: 13 }}>No one has joined yet. Share the class code above.</p>}
            {room.students!.map((s, i) => (
              <div key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '12px 20px', borderTop: i ? '1px solid #E6E6E6' : 'none' }}>
                <span style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
                  <span style={{ display: 'block', fontSize: 13, color: '#111' }}>{s.name}</span>
                  <span style={{ display: 'block', fontSize: 12, color: '#999' }}>{s.email}</span>
                </span>
                <button className="lv-btn lv-btn-ghost lv-btn-sm" aria-label={`Remove ${s.name ?? s.email}`}
                  onClick={() => run(`Remove ${s.name ?? s.email} from this class? Their submissions here will be deleted.`, `/api/classes/${id}/members/${s.id}`, reload)}>
                  Remove
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {teaching ? (
        <button className="lv-btn lv-btn-ghost lv-btn-sm"
          onClick={() => run('Delete this class? Its assignments and all submissions will be deleted. This cannot be undone.', `/api/classes/${id}`, () => router.push('/classes'))}>
          Delete class
        </button>
      ) : (
        <button className="lv-btn lv-btn-ghost lv-btn-sm" disabled={!session}
          onClick={() => run('Leave this class? Your instructor will lose access to your submissions. Your own takes stay in your progress.', `/api/classes/${id}/members/${session!.user.id}`, () => router.push('/classes'))}>
          Leave class
        </button>
      )}
      <ErrorText>{actionError}</ErrorText>
    </div>
  )
}

function AssignmentForm({ classId, onDone, onCancel }: { classId: string; onDone: () => void; onCancel: () => void }) {
  const [title, setTitle] = useState('')
  const [instructions, setInstructions] = useState('')
  const [dueAt, setDueAt] = useState('')
  const [requiredTakes, setRequiredTakes] = useState(1)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await send(`/api/classes/${classId}/assignments`, 'POST', {
        title, instructions, requiredTakes, dueAt: dueAt ? new Date(dueAt).toISOString() : null,
      })
      onDone()
    } catch (err: any) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <form className="lv-card" style={{ padding: 24, marginBottom: 24 }} onSubmit={submit}>
      <SectionTitle>New assignment</SectionTitle>
      <label className="lv-label" htmlFor="title">Title</label>
      <input id="title" className="lv-input" value={title} onChange={e => setTitle(e.target.value)} placeholder="60-second elevator pitch" maxLength={120} required style={{ marginBottom: 16 }} />
      <label className="lv-label" htmlFor="instructions">Instructions</label>
      <textarea id="instructions" className="lv-input" rows={5} value={instructions} onChange={e => setInstructions(e.target.value)} minLength={10} maxLength={4000} required
        placeholder="Who is the audience, what should they pitch, and what makes a strong one?" style={{ marginBottom: 4, resize: 'vertical' }} />
      <p style={{ fontSize: 12, color: '#999', marginBottom: 16 }}>The AI coach also uses these instructions when it scores.</p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4" style={{ marginBottom: 20 }}>
        <div>
          <label className="lv-label" htmlFor="due">Due (optional)</label>
          <input id="due" type="datetime-local" className="lv-input" value={dueAt} onChange={e => setDueAt(e.target.value)} />
        </div>
        <div>
          <label className="lv-label" htmlFor="takes">Takes required before submitting</label>
          <input id="takes" type="number" min={1} max={20} className="lv-input" value={requiredTakes} onChange={e => setRequiredTakes(Number(e.target.value))} required />
        </div>
      </div>
      <div style={{ display: 'flex', gap: 8 }}>
        <button className="lv-btn lv-btn-primary" disabled={busy}>Create assignment</button>
        <button type="button" className="lv-btn lv-btn-ghost" onClick={onCancel}>Cancel</button>
      </div>
      <ErrorText>{error}</ErrorText>
    </form>
  )
}

// src/app/classes/page.tsx — Classes I teach or take, with create and join forms
'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Badge, ErrorText, PageTitle, SectionTitle, send, useSignedInData } from '@/components/class-ui'

interface ClassRow { id: string; name: string; term: string | null; role: 'INSTRUCTOR' | 'STUDENT'; students: number; assignments: number }

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

export default function ClassesPage() {
  const router = useRouter()
  const { data: classes, error } = useSignedInData<ClassRow[]>('/api/classes')
  const [code, setCode] = useState('')
  const [consent, setConsent] = useState(false)
  const [name, setName] = useState('')
  const [term, setTerm] = useState('')
  const [busy, setBusy] = useState(false)
  const [joinError, setJoinError] = useState('')
  const [createError, setCreateError] = useState('')

  // Instructors can share /classes?code=ABCD2345
  useEffect(() => { setCode(new URLSearchParams(window.location.search).get('code') ?? '') }, [])

  async function submit(e: React.FormEvent, url: string, body: unknown, setFormError: (m: string) => void) {
    e.preventDefault()
    setBusy(true)
    setFormError('')
    try {
      const { id } = await send(url, 'POST', body)
      router.push(`/classes/${id}`)
    } catch (err: any) {
      setFormError(err.message)
      setBusy(false)
    }
  }

  if (error) return <ErrorText>{error}</ErrorText>
  if (!classes) return <div style={{ padding: 40, color: '#999', fontSize: 13 }}>Loading…</div>

  return (
    <div style={{ maxWidth: 860, margin: '0 auto' }}>
      <PageTitle title="Classes" sub="Practice for assignments, or run a class of your own" />

      {classes.length > 0 && (
        <div className="lv-card anim-fade-up anim-stagger-1" style={{ marginBottom: 32 }}>
          {classes.map((c, i) => (
            <Link key={c.id} href={`/classes/${c.id}`} style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '16px 20px', borderTop: i ? '1px solid #E6E6E6' : 'none', textDecoration: 'none' }}>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: 'block', fontSize: 14, fontWeight: 500, color: '#111', overflowWrap: 'anywhere' }}>{c.name}</span>
                <span style={{ display: 'block', fontSize: 12, color: '#999', marginTop: 2 }}>
                  {[c.term, c.role === 'INSTRUCTOR' && plural(c.students, 'student'), plural(c.assignments, 'assignment')].filter(Boolean).join(' · ')}
                </span>
              </span>
              <Badge tone={c.role === 'INSTRUCTOR' ? 'red' : 'gray'}>{c.role === 'INSTRUCTOR' ? 'Instructor' : 'Student'}</Badge>
            </Link>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 anim-fade-up anim-stagger-2">
        <form className="lv-card" style={{ padding: 24 }} onSubmit={e => submit(e, '/api/classes/join', { code, consent }, setJoinError)}>
          <SectionTitle>Join a class</SectionTitle>
          <label className="lv-label" htmlFor="code">Class code</label>
          <input id="code" className="lv-input" value={code} onChange={e => setCode(e.target.value.toUpperCase())} placeholder="From your instructor" autoComplete="off" maxLength={12} required />
          <div style={{ background: '#F8F8F8', borderRadius: 4, padding: 14, margin: '16px 0', fontSize: 12, color: '#666', lineHeight: 1.6 }}>
            <p style={{ fontWeight: 500, color: '#333', marginBottom: 4 }}>What your instructor can see</p>
            <p>Your name and email, whether you finished the required practice, any take you submit with its scores and transcript, and ideas you submit for review.</p>
            <p style={{ marginTop: 8 }}>They cannot see takes you do not submit. Recordings are sent to OpenAI for a transcript, and the transcript goes to Anthropic for coaching. PitchPad does not keep the audio.</p>
          </div>
          <label style={{ display: 'flex', gap: 10, fontSize: 13, color: '#333', marginBottom: 16, cursor: 'pointer' }}>
            <input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} style={{ accentColor: '#E2001A', marginTop: 2 }} />
            I understand and want to join
          </label>
          <button className="lv-btn lv-btn-primary" disabled={busy || !consent || !code.trim()} style={{ opacity: busy || !consent || !code.trim() ? 0.5 : 1 }}>Join class</button>
          <ErrorText>{joinError}</ErrorText>
        </form>

        <form className="lv-card" style={{ padding: 24 }} onSubmit={e => submit(e, '/api/classes', { name, term }, setCreateError)}>
          <SectionTitle>Teach a class</SectionTitle>
          <label className="lv-label" htmlFor="name">Class name</label>
          <input id="name" className="lv-input" value={name} onChange={e => setName(e.target.value)} placeholder="Professional Selling, Section 2" maxLength={100} required style={{ marginBottom: 16 }} />
          <label className="lv-label" htmlFor="term">Term (optional)</label>
          <input id="term" className="lv-input" value={term} onChange={e => setTerm(e.target.value)} placeholder="Spring 2027" maxLength={40} style={{ marginBottom: 16 }} />
          <p style={{ fontSize: 12, color: '#999', lineHeight: 1.6, marginBottom: 16 }}>You get a code to share. Students join with it, and you set assignments.</p>
          <button className="lv-btn lv-btn-outline" disabled={busy}>Create class</button>
          <ErrorText>{createError}</ErrorText>
        </form>
      </div>
    </div>
  )
}

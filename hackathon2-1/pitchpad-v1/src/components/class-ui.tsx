// src/components/class-ui.tsx — small pieces shared by the class and assignment pages
'use client'
import { useCallback, useEffect, useState } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'

export function PageTitle({ title, sub, children }: { title: string; sub?: string; children?: React.ReactNode }) {
  return (
    <div className="anim-fade-up" style={{ marginBottom: 32, display: 'flex', flexWrap: 'wrap', gap: 16, justifyContent: 'space-between', alignItems: 'flex-end' }}>
      <div style={{ minWidth: 0 }}>
        <div style={{ width: 40, height: 3, background: '#E2001A', marginBottom: 12 }} />
        <h1 style={{ fontSize: 28, fontWeight: 300, color: '#111', letterSpacing: '-0.02em', overflowWrap: 'anywhere' }}>{title}</h1>
        {sub && <p style={{ color: '#999', fontSize: 13, marginTop: 4 }}>{sub}</p>}
      </div>
      {children && <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>{children}</div>}
    </div>
  )
}

export function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h2 style={{ fontSize: 11, fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.07em', color: '#999', marginBottom: 12 }}>{children}</h2>
}

export function ErrorText({ children }: { children: React.ReactNode }) {
  return children ? <p role="alert" style={{ fontSize: 13, color: '#E2001A', marginTop: 12 }}>{children}</p> : null
}

const BADGE = {
  green: { background: '#E6F9F1', color: '#00875A' },
  amber: { background: '#FFF8E6', color: '#B35F00' },
  red:   { background: '#FFF0F2', color: '#E2001A' },
  gray:  { background: '#F2F2F2', color: '#666' },
}
export function Badge({ tone, children }: { tone: keyof typeof BADGE; children: React.ReactNode }) {
  return <span className="lv-badge" style={{ ...BADGE[tone], whiteSpace: 'nowrap' }}>{children}</span>
}

export const formatDue = (iso: string | null) =>
  iso
    ? `Due ${new Date(iso).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}`
    : 'No due date'

/** Sends JSON and returns the parsed reply, throwing the server's message when it fails. */
export async function send(url: string, method: 'POST' | 'DELETE', body?: unknown) {
  const res = await fetch(url, {
    method,
    ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(typeof data.error === 'string' ? data.error : 'Something went wrong. Please try again.')
  return data
}

/** Loads a signed-in page's data, sending signed-out visitors to the login page and back. */
export function useSignedInData<T>(url: string) {
  const router = useRouter()
  const { status } = useSession()
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState('')

  const reload = useCallback(async () => {
    const res = await fetch(url).catch(() => null)
    const body = await res?.json().catch(() => null)
    if (res?.ok) setData(body)
    else setError(body?.error ?? 'Could not load this page. Please refresh.')
  }, [url])

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push(`/auth/login?callbackUrl=${encodeURIComponent(window.location.pathname + window.location.search)}`)
    }
    if (status === 'authenticated') reload()
  }, [status, reload, router])

  return { data, error, reload }
}

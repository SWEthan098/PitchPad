// src/app/practice/history/page.tsx — Your own practice progress over time
'use client'
import { useState, useEffect } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

interface Take {
  id: string
  createdAt: string
  ideaTitle: string
  durationSec: number
  wpm: number | null
  deliveryScore: number | null
  clarityScore: number | null
  fillerWords: number
  fillersPerMin: number | null
  transcript: string
  feedback: { overall?: string; strengths?: string; improvements?: string } | null
}

type MetricKey = 'deliveryScore' | 'wpm' | 'fillersPerMin' | 'clarityScore'

const METRICS: { key: MetricKey; label: string; hint: string; floor: number; ceil: number; band?: [number, number] }[] = [
  { key: 'deliveryScore', label: 'Score',       hint: 'Delivery score out of 10. Higher is better.',         floor: 0, ceil: 10 },
  { key: 'wpm',           label: 'WPM',         hint: 'Words per minute. The shaded band is 130 to 160.',    floor: 80, ceil: 200, band: [130, 160] },
  { key: 'fillersPerMin', label: 'Fillers/min', hint: 'Filler words per minute. Lower is better.',           floor: 0, ceil: 5 },
  { key: 'clarityScore',  label: 'Clarity',     hint: 'Clarity out of 100. Higher is better.',               floor: 0, ceil: 100 },
]

const shortDate = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
const practiceTime = (s: number) =>
  s < 60 ? `${s}s` : s < 3600 ? `${Math.floor(s / 60)}m` : `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`
const scoreColor = (score: number) => (score >= 8 ? '#00875A' : score >= 5 ? '#FF8800' : '#E2001A')

function TrendChart({ takes, metric }: { takes: Take[]; metric: (typeof METRICS)[number] }) {
  const points = takes.flatMap(t => {
    const value = t[metric.key]
    return value === null ? [] : [{ id: t.id, value, date: t.createdAt }]
  })
  if (points.length < 2) {
    return (
      <div style={{ height: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#999', fontSize: 13 }}>
        Record at least two takes to see a trend
      </div>
    )
  }

  const W = 760, H = 200, L = 36, R = 24, T = 20, B = 26
  const values = points.map(p => p.value)
  const min = Math.min(metric.floor, ...values)
  const max = Math.max(metric.ceil, ...values)
  const x = (i: number) => L + (i / (points.length - 1)) * (W - L - R)
  const y = (v: number) => T + (1 - (v - min) / (max - min)) * (H - T - B)
  const last = points.length - 1

  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', minWidth: 560, height: 'auto', display: 'block' }} role="img"
      aria-label={`${metric.label} across ${points.length} takes, from ${values[0]} to ${values[last]}`}>
      {metric.band && (
        <rect x={L} width={W - L - R} y={y(metric.band[1])} height={y(metric.band[0]) - y(metric.band[1])} fill="#00875A" opacity="0.08" />
      )}
      {[min, (min + max) / 2, max].map(v => (
        <g key={v}>
          <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="#E6E6E6" strokeWidth="1" />
          <text x={L - 8} y={y(v)} textAnchor="end" dominantBaseline="central" fontSize="10" fill="#999">{Math.round(v * 10) / 10}</text>
        </g>
      ))}
      <polyline points={points.map((p, i) => `${x(i)},${y(p.value)}`).join(' ')} fill="none" stroke="#E2001A" strokeWidth="2" strokeLinejoin="round" />
      {points.map((p, i) => (
        <circle key={p.id} cx={x(i)} cy={y(p.value)} r="4" fill="#E2001A" stroke="#fff" strokeWidth="1.5">
          <title>{`${shortDate(p.date)}: ${p.value}`}</title>
        </circle>
      ))}
      <text x={x(last)} y={y(values[last]) - 10} textAnchor="middle" fontSize="12" fontWeight="500" fill="#111">{values[last]}</text>
      <text x={L} y={H - 6} fontSize="10" fill="#999">{shortDate(points[0].date)}</text>
      <text x={W - R} y={H - 6} textAnchor="end" fontSize="10" fill="#999">{shortDate(points[last].date)}</text>
    </svg>
  )
}

function Note({ label, color, text }: { label: string; color: string; text?: string }) {
  if (!text) return null
  return (
    <div style={{ marginBottom: 14 }}>
      <p style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.07em', color, marginBottom: 6 }}>{label}</p>
      <p style={{ fontSize: 13, color: '#444', lineHeight: 1.6 }}>{text}</p>
    </div>
  )
}

export default function PracticeHistoryPage() {
  const router = useRouter()
  const { status } = useSession()
  const [data, setData] = useState<{ totals: any; sessions: Take[] } | null>(null)
  const [error, setError] = useState('')
  const [metric, setMetric] = useState(METRICS[0])
  const [openId, setOpenId] = useState('')

  useEffect(() => {
    if (status === 'loading') return
    if (status === 'unauthenticated') {
      router.push('/auth/login')
      return
    }
    fetch('/api/practice')
      .then(res => (res.ok ? res.json() : Promise.reject()))
      .then(setData)
      .catch(() => setError('Could not load your practice history. Please refresh the page.'))
  }, [status, router])

  if (error) return <p style={{ color: '#E2001A', fontSize: 13 }}>{error}</p>
  if (!data) return <div style={{ padding: 40, color: '#999', fontSize: 13 }}>Loading…</div>

  const { totals, sessions } = data
  const oldestFirst = [...sessions].reverse()
  const kpis = [
    { label: 'Takes', value: totals.takes },
    { label: 'Practice Time', value: practiceTime(totals.seconds) },
    { label: 'Average Score', value: totals.avgScore === null ? '—' : totals.avgScore.toFixed(1) },
    { label: 'Best Score', value: totals.bestScore ?? '—' },
  ]

  return (
    <div style={{ maxWidth: 860, margin: '0 auto' }}>
      <div className="anim-fade-up" style={{ marginBottom: 32, display: 'flex', flexWrap: 'wrap', gap: 16, justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div>
          <div style={{ width: 40, height: 3, background: '#E2001A', marginBottom: 12 }} />
          <h1 style={{ fontSize: 28, fontWeight: 300, color: '#111', letterSpacing: '-0.02em' }}>Your Progress</h1>
          <p style={{ color: '#999', fontSize: 13, marginTop: 4 }}>Only you can see your practice takes</p>
        </div>
        <Link href="/practice" className="lv-btn lv-btn-primary">Record a take</Link>
      </div>

      {sessions.length === 0 ? (
        <div className="lv-card anim-fade-up anim-stagger-1" style={{ padding: 40, textAlign: 'center' }}>
          <p style={{ fontSize: 14, color: '#444' }}>No takes yet</p>
          <p style={{ fontSize: 13, color: '#999', marginTop: 6 }}>Record your first pitch and your scores will show up here.</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 anim-fade-up anim-stagger-1" style={{ marginBottom: 20 }}>
            {kpis.map(k => (
              <div key={k.label} className="lv-metric">
                <div className="lv-metric-value tabular-nums">{k.value}</div>
                <div className="lv-metric-label">{k.label}</div>
              </div>
            ))}
          </div>

          <div className="lv-card anim-fade-up anim-stagger-2" style={{ padding: 24, marginBottom: 20 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
              {METRICS.map(m => (
                <button key={m.key} onClick={() => setMetric(m)} aria-pressed={m.key === metric.key}
                  className={`lv-btn lv-btn-sm ${m.key === metric.key ? 'lv-btn-primary' : 'lv-btn-ghost'}`}>
                  {m.label}
                </button>
              ))}
            </div>
            <p style={{ fontSize: 12, color: '#999', marginBottom: 12 }}>{metric.hint}</p>
            <div style={{ overflowX: 'auto' }}>
              <TrendChart takes={oldestFirst} metric={metric} />
            </div>
          </div>

          <div className="lv-card anim-fade-up anim-stagger-3">
            {sessions.map((t, i) => {
              const open = openId === t.id
              return (
                <div key={t.id} style={{ borderTop: i ? '1px solid #E6E6E6' : 'none' }}>
                  <button onClick={() => setOpenId(open ? '' : t.id)} aria-expanded={open}
                    style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 16, padding: '16px 20px', background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left' }}>
                    <span className="tabular-nums" style={{ width: 40, fontSize: 22, fontWeight: 300, color: t.deliveryScore === null ? '#CCC' : scoreColor(t.deliveryScore) }}>
                      {t.deliveryScore ?? '—'}
                    </span>
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span style={{ display: 'block', fontSize: 13, fontWeight: 500, color: '#111', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.ideaTitle}</span>
                      <span style={{ display: 'block', fontSize: 12, color: '#999', marginTop: 2 }}>
                        {shortDate(t.createdAt)} · {clock(t.durationSec)}{t.wpm !== null && ` · ${t.wpm} WPM`} · {t.fillerWords} filler{t.fillerWords === 1 ? '' : 's'}
                      </span>
                    </span>
                    <span style={{ fontSize: 12, color: '#E2001A' }}>{open ? 'Hide' : 'Details'}</span>
                  </button>
                  {open && (
                    <div style={{ padding: '4px 20px 20px 76px' }}>
                      <Note label="Overall" color="#666" text={t.feedback?.overall} />
                      <Note label="Strengths" color="#00875A" text={t.feedback?.strengths} />
                      <Note label="To Improve" color="#FF8800" text={t.feedback?.improvements} />
                      <Note label="Transcript" color="#999" text={t.transcript} />
                    </div>
                  )}
                </div>
              )
            })}
          </div>
          {totals.takes > sessions.length && (
            <p style={{ fontSize: 12, color: '#999', marginTop: 12 }}>Showing your latest {sessions.length} takes. The totals above count all {totals.takes}.</p>
          )}
        </>
      )}
    </div>
  )
}

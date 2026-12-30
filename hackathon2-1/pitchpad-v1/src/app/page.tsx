// src/app/page.tsx - landing page
import Link from 'next/link'
import { auth } from '@/lib/auth'
import { redirect } from 'next/navigation'

export default async function HomePage() {
  const session = await auth()
  if (session) redirect('/dashboard')

  return (
    <main style={{ minHeight: '100vh', background: '#fff' }}>
      {/* Top red stripe */}
      <div style={{ height: 3, background: '#E2001A' }} />

      {/* Nav */}
      <nav className="lp-nav" style={{ borderBottom: '1px solid #E6E6E6', background: '#fff' }}>
        <div className="lp-nav-row" style={{ maxWidth: 1200, margin: '0 auto', padding: '0 24px', height: 56, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ width: 18, height: 18, background: '#E2001A', borderRadius: 1 }} />
            <span style={{ fontFamily: 'IBM Plex Sans', fontWeight: 600, fontSize: 15, color: '#111', letterSpacing: '-0.02em' }}>PitchPad</span>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <Link href="/auth/login" className="lv-btn lv-btn-ghost lv-btn-sm">Sign in</Link>
            <Link href="/auth/register" className="lv-btn lv-btn-primary lv-btn-sm">Get started</Link>
          </div>
        </div>
        <div className="lp-subnav" style={{ borderTop: '1px solid #F2F2F2' }}>
          <div className="lp-subnav-row" style={{ maxWidth: 1200, margin: '0 auto', padding: '0 24px', height: 40, display: 'flex', alignItems: 'center', gap: 18, color: '#666', fontSize: 12 }}>
            <span style={{ fontWeight: 600, color: '#111' }}>Solutions</span>
            <span>Pitch Practice</span>
            <span>AI Coaching</span>
            <span>Class Assignments</span>
            <span>Idea Reviews</span>
            <span>Pitch Decks</span>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="lp-hero" style={{ background: '#F8F8F8', borderBottom: '1px solid #E6E6E6' }}>
        <div className="lp-hero-grid" style={{ maxWidth: 1200, margin: '0 auto', padding: '80px 24px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 60, alignItems: 'center' }}>
          <div className="anim-fade-up">
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '4px 12px', background: '#FFF0F2', borderRadius: 2, marginBottom: 24 }}>
              <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#E2001A' }} />
              <span style={{ fontSize: 11, fontWeight: 500, color: '#E2001A', textTransform: 'uppercase', letterSpacing: '0.08em' }}>For sales students</span>
            </div>
            <h1 style={{ fontSize: 44, fontWeight: 300, color: '#111', lineHeight: 1.15, letterSpacing: '-0.03em', marginBottom: 20 }}>
              Practice the pitch<br /><strong style={{ fontWeight: 600, color: '#E2001A' }}>before the room</strong><br />hears it.
            </h1>
            <p style={{ fontSize: 15, color: '#666', lineHeight: 1.7, marginBottom: 32, maxWidth: 440 }}>
              Record yourself, see your pace and filler words, and get a score with coaching on what to fix. Practice in private until it is ready, then submit your best take to your instructor.
            </p>
            <div className="lp-hero-cta" style={{ display: 'flex', gap: 12 }}>
              <Link href="/auth/register" className="lv-btn lv-btn-primary" style={{ padding: '12px 28px', fontSize: 14 }}>Start practicing</Link>
              <Link href="/auth/register?callbackUrl=/classes" className="lv-btn lv-btn-outline" style={{ padding: '12px 28px', fontSize: 14 }}>Teach a class</Link>
            </div>
          </div>

          {/* Flow diagram */}
          <div className="anim-fade-up anim-stagger-2 lp-flow" style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
            {[
              { n: '01', label: 'Record Your Pitch', desc: 'Right in your browser',        color: '#E2001A' },
              { n: '02', label: 'See Your Numbers',  desc: 'Pace, filler words and clarity', color: '#FF8800' },
              { n: '03', label: 'Get Coached',       desc: 'What worked and what to fix',   color: '#0066CC' },
              { n: '04', label: 'Submit Your Best',  desc: 'Only the take you choose',      color: '#00875A' },
            ].map((step, i) => (
              <div key={step.n} className="lp-step" style={{ display: 'flex', gap: 0 }}>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  <div style={{ width: 36, height: 36, borderRadius: 2, background: step.color, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <span style={{ fontFamily: 'IBM Plex Mono', fontSize: 11, color: '#fff', fontWeight: 500 }}>{step.n}</span>
                  </div>
                  {i < 3 && <div style={{ width: 1, height: 24, background: '#E6E6E6' }} />}
                </div>
                <div style={{ padding: '6px 16px 28px' }}>
                  <p style={{ fontSize: 14, fontWeight: 500, color: '#111', margin: 0 }}>{step.label}</p>
                  <p style={{ fontSize: 12, color: '#999', margin: '2px 0 0' }}>{step.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Promo band */}
      <section className="lp-promo" style={{ background: '#fff', borderBottom: '1px solid #E6E6E6' }}>
        <div className="lp-promo-grid" style={{ maxWidth: 1200, margin: '0 auto', padding: '16px 24px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
          {[
            { title: 'Private by default', desc: 'Your instructor sees the take you submit, not the ones you do not.' },
            { title: 'Progress you can see', desc: 'Charts of your score, pace, fillers and clarity across every take.' },
            { title: 'Specific coaching', desc: 'Notes on your own words, with a delivery score out of 10.' },
            { title: 'Ready for class', desc: 'Share one code, set an assignment and see who has submitted.' },
          ].map((p) => (
            <div key={p.title} className="lv-card" style={{ padding: 16, background: '#F8F8F8' }}>
              <div style={{ width: 24, height: 2, background: '#E2001A', marginBottom: 8 }} />
              <p style={{ fontSize: 13, fontWeight: 600, color: '#111', margin: 0 }}>{p.title}</p>
              <p style={{ fontSize: 12, color: '#666', margin: '6px 0 0' }}>{p.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Feature tiles */}
      <section className="lp-features" style={{ maxWidth: 1200, margin: '0 auto', padding: '56px 24px 64px' }}>
        <div className="lp-feature-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>
          {[
            { icon: '◈', title: 'Voice Practice',            desc: 'Record a take and get a transcript, words per minute, filler count and clarity score.' },
            { icon: '◉', title: 'AI Coaching',               desc: 'Strengths, the top things to improve and pacing notes, written about the pitch you just gave.' },
            { icon: '◎', title: 'Your Progress',             desc: 'Every take is saved to your own history, so you can see what is improving and what is not.' },
            { icon: '◇', title: 'Class Assignments',         desc: 'Instructors set the brief, due date and number of takes, then download the results as a spreadsheet file.' },
            { icon: '◆', title: 'Idea Reviews',              desc: 'Write up what you are pitching and get rubric scores and notes from your instructor.' },
            { icon: '⬢', title: 'Pitch Decks',               desc: 'Turn an idea into an 8-slide draft and export it to PowerPoint.' },
          ].map(f => (
            <div key={f.title} className="lv-card" style={{ padding: 28 }}>
              <div style={{ fontSize: 22, color: '#E2001A', marginBottom: 12 }}>{f.icon}</div>
              <div style={{ width: 32, height: 2, background: '#E2001A', marginBottom: 14 }} />
              <h3 style={{ fontSize: 15, fontWeight: 500, color: '#111', marginBottom: 8 }}>{f.title}</h3>
              <p style={{ fontSize: 13, color: '#666', lineHeight: 1.65 }}>{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Support strip */}
      <section className="lp-support" style={{ borderTop: '1px solid #E6E6E6', borderBottom: '1px solid #E6E6E6', background: '#F8F8F8' }}>
        <div className="lp-support-grid" style={{ maxWidth: 1200, margin: '0 auto', padding: '18px 24px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
          {[
            { label: 'Your audio is not kept', value: 'PitchPad saves the transcript, not the recording' },
            { label: 'Clear consent', value: 'You see what is shared before you join a class' },
            { label: 'Nothing to install', value: 'All you need is a browser and a microphone' },
            { label: 'Feedback, not a grade', value: 'AI scores guide practice; instructors decide grades' },
          ].map(s => (
            <div key={s.label} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#E2001A' }} />
              <div>
                <div style={{ fontSize: 12, fontWeight: 600, color: '#111' }}>{s.label}</div>
                <div style={{ fontSize: 12, color: '#666' }}>{s.value}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer style={{ borderTop: '1px solid #E6E6E6', padding: '20px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', maxWidth: 1200, margin: '0 auto' }}>
        <span style={{ fontSize: 12, color: '#CCC' }}>© 2026 PitchPad</span>
        <span style={{ fontSize: 11, color: '#E6E6E6', fontFamily: 'IBM Plex Mono' }}>PitchPad v2.0</span>
      </footer>
    </main>
  )
}

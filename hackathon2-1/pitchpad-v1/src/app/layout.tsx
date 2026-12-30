import type { Metadata } from 'next'
import './globals.css'
import { Toaster } from 'sonner'
import { Providers } from './providers'

export const metadata: Metadata = {
  title: { default: 'PitchPad', template: '%s | PitchPad' },
  description: 'Practice your sales pitch out loud, get AI coaching on your delivery, and submit your best take to your class.',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>
          {children}
        </Providers>
        <Toaster position="top-right" toastOptions={{ style: { background:'#fff', border:'1px solid #E6E6E6', color:'#333', fontFamily:'IBM Plex Sans, sans-serif', fontSize:'13px', borderRadius:'4px' } }} />
      </body>
    </html>
  )
}

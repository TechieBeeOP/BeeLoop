import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Plus_Jakarta_Sans } from 'next/font/google'
import './globals.css'

const jakarta = Plus_Jakarta_Sans({ subsets: ['latin'], variable: '--font-jakarta' })

export const metadata: Metadata = {
  title: 'BeeMusic — Offline Music Player',
  description:
    'BeeMusic is an offline music player that plays songs stored on your device, with themes, equalizer, lyrics, playlists and sleep timer.',
  generator: 'v0.app',
  applicationName: 'BeeMusic',
  icons: { icon: '/brand/bee-teal.png', apple: '/brand/bee-teal.png' },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#f3f1e8',
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-theme="teal" data-mode="light" className={`${jakarta.variable} bg-background`}>
      <body className="bm-backdrop min-h-dvh font-sans antialiased">
        {children}
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}

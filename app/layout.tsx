import type { Metadata, Viewport } from 'next'
import { Google_Sans_Flex } from 'next/font/google'
import { Analytics } from '@vercel/analytics/next'
import { SITE_NAME, SITE_URL } from '@/lib/site'
import { CoverMotionProvider } from '@/components/home/CoverMotion'
import './globals.css'
import './editorial.css'
import './lab-visuals.css'
import './objects.css'
import './system.css'
import './home.css'
import './labs.css'
import './sports.css'
import './pages.css'

// Straight for reading, rounded for headlines and numbers. The rounding is an
// axis of the same file, so it costs one download.
const sans = Google_Sans_Flex({
  subsets: ['latin'],
  axes: ['ROND'],
  variable: '--font-sans-flex',
  // Next has no metrics for this font yet. system.css has a matched fallback.
  adjustFontFallback: false,
})

const TITLE = `${SITE_NAME} · An Interactive Public Health Platform`
const DESCRIPTION =
  'Nine interactive, evidence-led models covering sleep, hydration, stress, energy, and other everyday health topics.'

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: TITLE,
  description: DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: ['teen health', 'sleep', 'energy', 'stress', 'interactive science', 'health education'],
  openGraph: {
    type: 'website',
    url: SITE_URL,
    siteName: SITE_NAME,
    title: TITLE,
    description: DESCRIPTION,
  },
  twitter: {
    card: 'summary_large_image',
    title: TITLE,
    description: DESCRIPTION,
  },
  robots: {
    index: true,
    follow: true,
  },
  // Icons come from app/icon.tsx and app/apple-icon.tsx, generated from the
  // brand mark so the favicon can never drift from the logo.
}

export const viewport: Viewport = {
  themeColor: '#f6f7f9',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${sans.variable} bg-background`}>
      <body className="font-sans antialiased">
        <a href="#main-content" className="skip-link">Skip to main content</a>
        <CoverMotionProvider>{children}</CoverMotionProvider>
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}

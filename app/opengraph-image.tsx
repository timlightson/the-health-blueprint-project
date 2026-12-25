import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ImageResponse } from 'next/og'
import { BRAND_NAVY } from '@/components/site/BrandMark'
import { LABS, LAB_THEMES } from '@/components/labs/labs-meta'

export const alt = 'The Health Blueprint. Your body, explained.'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

// Brand mark: navy circle + white cross, matching components/site/BrandMark.
const mark =
  'data:image/svg+xml,' +
  encodeURIComponent(
    `<svg width="64" height="64" viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><circle cx="32" cy="32" r="32" fill="${BRAND_NAVY}"/><rect x="25" y="15" width="14" height="34" rx="1" fill="#fff"/><rect x="15" y="25" width="34" height="14" rx="1" fill="#fff"/></svg>`,
  )

export default async function OpengraphImage() {
  const moon = await readFile(join(process.cwd(), 'public/images/moon.png'), 'base64')
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          position: 'relative',
          color: '#fff',
          backgroundImage: 'linear-gradient(180deg, #141a52 0%, #2b2f82 62%, #5a55b4 100%)',
          fontFamily: 'sans-serif',
        }}
      >
        <img src={`data:image/png;base64,${moon}`} width={620} height={620} alt="" style={{ position: 'absolute', right: -50, top: -30 }} />
        <div style={{ position: 'absolute', left: 72, top: 60, display: 'flex', alignItems: 'center', gap: 18, fontSize: 32, fontWeight: 600 }}>
          <img src={mark} width={56} height={56} alt="" />
          The Health Blueprint
        </div>
        <div style={{ position: 'absolute', left: 72, bottom: 156, display: 'flex', flexDirection: 'column', fontSize: 108, fontWeight: 700, lineHeight: 1, letterSpacing: '-0.045em' }}>
          <span>Your body.</span>
          <span>Explained.</span>
        </div>
        <div style={{ position: 'absolute', left: 74, bottom: 66, display: 'flex', alignItems: 'center', gap: 20, fontSize: 32, color: '#dfe3ff' }}>
          <div style={{ display: 'flex', gap: 8 }}>
            {LABS.map((lab) => (
              <div key={lab.id} style={{ width: 26, height: 26, borderRadius: 9, backgroundColor: LAB_THEMES[lab.id].tile }} />
            ))}
          </div>
          Nine labs you can play with
        </div>
      </div>
    ),
    size,
  )
}

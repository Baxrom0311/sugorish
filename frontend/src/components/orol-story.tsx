import { useEffect, useMemo, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

/** Orol dengizi qurishi: aylantirganda qirg'oq konturlari qurigan tubga aylanadi, oxirida o'simliklar ekiladi. */

const CX = 210
const CY = 205

function rng(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Qirg'oq nuqtalari: tekis, "tirnoqsiz" organik shakl
function shore(scale: number, seed: number, cx: number, cy: number): [number, number][] {
  const pts: [number, number][] = []
  const N = 64
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2
    const r = 168 * scale * (1 + 0.1 * Math.sin(2 * a + seed) + 0.07 * Math.sin(3 * a + seed * 1.7) + 0.035 * Math.sin(5 * a + seed * 2.3))
    pts.push([cx + r * Math.cos(a) * 1.05, cy + r * Math.sin(a) * 1.15])
  }
  return pts
}

function smooth(pts: [number, number][]) {
  const n = pts.length
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n]
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
    d += ` C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`
  }
  return d + 'Z'
}

const YEARS = ['1960', '1987', '2002', '2022']
const STEPS = [
  { year: '1960', text: "Orol dengizi taxminan 68 ming km² maydonni egallagan." },
  { year: '1987', text: "Dengiz taxminan 43 ming km² gacha kichraydi va Katta hamda Kichik Orolga bo'linib ketdi." },
  { year: '2002', text: "Janubiy Orol taxminan 14 ming km² qoldi. Quriyotgan tub oqargan tuz bilan qoplana boshladi." },
  { year: '2022', text: "Dengizning deyarli hammasi qurigan. Shamol quruq tubdan tuz va changni ko'taradi. Yashillantirilishi kerak bo'lgan tub: taxminan 4,5 mln gektar." },
  { year: 'Bugun', text: "Tuz va changni to'xtatish uchun tubga saksovul va boshqa chidamli o'simliklar ekilmoqda. Ko'chat ildiz otguncha unga suv kerak. Loyiha aynan shu sug'orishni avtomatlashtiradi." },
]

export function OrolStory() {
  const [stage, setStage] = useState(0)
  const refs = useRef<(HTMLDivElement | null)[]>([])

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setStage(Number((e.target as HTMLElement).dataset.i))
      },
      { rootMargin: '-45% 0px -45% 0px' },
    )
    refs.current.forEach((el) => el && io.observe(el))
    return () => io.disconnect()
  }, [])

  const geo = useMemo(() => {
    const scales = [1, 0.7, 0.46, 0.15]
    const rings = scales.map((s, k) => {
      const cx = CX - k * 7
      const cy = CY + k * 5
      const pts = shore(s, 1.3 + k * 0.45, cx, cy)
      return { d: smooth(pts), label: pts[0], cx, cy, r: 168 * s }
    })
    // Shimoliy (Kichik) Orol saqlanib qolgan
    const north = smooth(shore(0.13, 4.1, 318, 74))
    // O'simliklar qator-qator ekiladi: to'r bo'yicha, quruq tubda, qolgan dengiz va yozuvlardan uzoqda
    const rand = rng(11)
    const outline = shore(1, 1.3, CX, CY)
    const inside = (x: number, y: number) => {
      let c = false
      for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
        const [xi, yi] = outline[i]
        const [xj, yj] = outline[j]
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c
      }
      return c
    }
    const sea = rings[3]
    const dots: [number, number][] = []
    const STEP = 15
    for (let y = 30; y < 400; y += STEP) {
      for (let x = 30; x < 440; x += STEP) {
        const px = x + (rand() - 0.5) * 4 + ((y / STEP) % 2) * (STEP / 2)
        const py = y + (rand() - 0.5) * 4
        if (!inside(px, py)) continue
        if (Math.hypot(px - 318, py - 74) < 34) continue // Kichik Orol
        if (Math.hypot(px - sea.cx, py - sea.cy) < sea.r * 1.35) continue
        if (rings.some((r) => Math.hypot(px - r.label[0] - 14, py - r.label[1]) < 18)) continue
        dots.push([px, py])
      }
    }
    return { rings, north, dots }
  }, [])

  return (
    <div className="mx-auto grid max-w-5xl gap-4 px-4 sm:px-6 md:grid-cols-2 md:gap-12">
      {/* Sahna: aylantirganda yopishib turadi */}
      <div className="order-first sticky top-[6.5rem] z-10 h-[40vh] bg-background md:order-last md:top-20 md:h-[78vh]">
        <svg viewBox="0 0 480 420" className="h-full w-full" role="img" aria-label={`Orol dengizi, ${STEPS[stage].year}`}>
          <defs>
            <pattern id="seabed" patternUnits="userSpaceOnUse" width="7" height="7" patternTransform="rotate(45)">
              <rect width="7" height="7" fill="var(--sand)" fillOpacity="0.55" />
              <line x1="0" y1="0" x2="0" y2="7" stroke="var(--foreground)" strokeOpacity="0.28" strokeWidth="1.1" />
            </pattern>
          </defs>

          {geo.rings.map((ring, i) => (
            <g key={i}>
              {/* quruq tub (shtrix) */}
              <path d={ring.d} fill="url(#seabed)" className={cn('transition-opacity duration-700 motion-reduce:transition-none', i < stage ? 'opacity-100' : 'opacity-0')} />
              {/* suv (ko'k) */}
              <path d={ring.d} fill="var(--water)" className={cn('transition-opacity duration-700 motion-reduce:transition-none', i === Math.min(stage, 3) ? 'opacity-100' : 'opacity-0')} />
              {/* qirg'oq chizig'i */}
              <path d={ring.d} fill="none" stroke="var(--foreground)" strokeWidth="1" className={cn('transition-opacity duration-700 motion-reduce:transition-none', i <= stage ? 'opacity-100' : 'opacity-0')} />
              {i <= 3 && (
                <text x={ring.label[0] + 6} y={ring.label[1] + 3} fontSize="11" fill="var(--foreground)" className={cn('transition-opacity duration-700', i <= stage ? 'opacity-100' : 'opacity-0')}>
                  {YEARS[i]}
                </text>
              )}
            </g>
          ))}

          <path d={geo.north} fill="var(--water)" stroke="var(--foreground)" strokeWidth="1" />

          {/* ekilgan o'simliklar */}
          {geo.dots.map(([x, y], i) => (
            <circle
              key={i}
              cx={x}
              cy={y}
              r="3"
              fill="var(--plant)"
              stroke="var(--background)"
              strokeWidth="1.6"
              className="transition-opacity duration-500 motion-reduce:transition-none"
              style={{ opacity: stage >= 4 ? 1 : 0, transitionDelay: stage >= 4 ? `${Math.round(geoDelay(i, geo.dots.length))}ms` : '0ms' }}
            />
          ))}
        </svg>

        <div className="absolute bottom-0 left-0 hidden gap-4 text-xs text-muted-foreground sm:flex">
          <Swatch className="bg-water" label="suv" />
          <Swatch className="border border-foreground/40 bg-sand/70" label="qurigan tub" />
          <Swatch className="rounded-full bg-plant" label="ekilgan o'simlik" />
        </div>
      </div>

      {/* Matn bosqichlari */}
      <div>
        {STEPS.map((s, i) => (
          <div
            key={s.year}
            data-i={i}
            ref={(el) => {
              refs.current[i] = el
            }}
            className={cn('flex min-h-[55vh] flex-col justify-center gap-4 transition-opacity duration-500 md:min-h-[85vh]', stage === i ? 'opacity-100' : 'opacity-30')}
          >
            <div className="numeral text-7xl sm:text-9xl">{s.year}</div>
            <p className="max-w-md text-xl leading-snug sm:text-2xl">{s.text}</p>
          </div>
        ))}
        <p className="pb-10 text-xs text-muted-foreground">Maydonlar GEITA-ARAL taqdimotidagi grafikdan taxminiy o'qilgan.</p>
      </div>
    </div>
  )
}

/** Nuqtalar chap-yuqoridan pastga qarab "ekilib" boradi */
function geoDelay(i: number, n: number) {
  return (i / n) * 1400
}

function Swatch({ className, label }: { className: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={cn('inline-block size-3', className)} />
      {label}
    </span>
  )
}

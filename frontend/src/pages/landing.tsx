import { HeartPulse, Sprout, TreePine, Wind, Gauge, Wifi, ShieldCheck, LineChart, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { OrolStory } from '@/components/orol-story'
import { SystemDiagram } from '@/components/system-diagram'
import { useLiveContext } from '@/lib/live-context'
import type { Telemetry } from '@/types'
import { cn } from '@/lib/utils'

const btn = 'inline-flex h-12 items-center justify-center rounded-md px-7 text-sm font-medium transition-colors'
const btnSolid = 'bg-primary text-primary-foreground hover:opacity-90'
const btnLine = 'border border-foreground/40 hover:border-foreground'

const problems: { icon: LucideIcon; t: string; d: string }[] = [
  { icon: Wind, t: 'Havo', d: "Shamol katta miqdordagi tuz va changni olib ketadi. Bu keng hududlarda havo sifatiga ta'sir qiladi." },
  { icon: Sprout, t: 'Tuproq', d: "Sho'rlanish va chuchuk suv yetishmasligi ekin yetishtirishni qiyinlashtiradi." },
  { icon: HeartPulse, t: 'Salomatlik', d: "Atrofdagi hududlarda nafas yo'llari va boshqa kasalliklar ko'paygan." },
  { icon: TreePine, t: 'Tabiat', d: "Cho'llanish davom etmoqda: biologik xilma-xillik va mahalliy ekotizimlar xavf ostida." },
]

const regions = [
  { name: "Qoraqalpog'iston", ha: 500 },
  { name: 'Navoiy viloyati', ha: 250 },
  { name: 'Buxoro viloyati', ha: 200 },
  { name: 'Xorazm viloyati', ha: 50 },
]

const principles: { icon: LucideIcon; t: string; d: string }[] = [
  { icon: Gauge, t: "Zonaga moslangan", d: "Har zonada alohida namlik sensori va nasos bor. Tuproq quriganda nasos yoqiladi, yetarli namlikda o'chadi." },
  { icon: Wifi, t: 'Aloqasiz ham ishlaydi', d: "Qaror qurilmaning o'zida qabul qilinadi. Internet uzilsa ham sug'orish to'xtamaydi." },
  { icon: ShieldCheck, t: "Chegaralar bilan", d: "Har nasos belgilangan vaqtdan uzoq ishlamaydi. Rezervuar bo'sh bo'lsa zonalar to'xtaydi." },
  { icon: LineChart, t: "Hammasi ko'rinadi", d: "Namlik tarixi saqlanadi, hodisalar yoziladi. Tizimni masofadan kuzatish va boshqarish mumkin." },
]

const hardware: [string, string][] = [
  ['Boshqaruv', 'ESP32 mikrokontrolleri'],
  ['Sensorlar', '3 ta kapasitiv tuproq namligi sensori'],
  ['Nasoslar', "4 kanalli rele: 1 ta to'ldirish, 3 ta zona nasosi"],
  ['Ekran', "LCD 1604A, qurilmaning o'zida holat ko'rsatadi"],
  ['Aloqa', 'WiFi va shifrlangan WebSocket (wss)'],
  ['Server va panel', 'Python FastAPI, SQLite, React'],
]

const next = [
  "Quyosh paneli va akkumulyator bilan avtonom ta'minot",
  'Shamol energiyasi manbai',
  "Havo harorati, havo namligi va yorug'lik sensorlari",
  'Rezervuar suv sathi sensori',
  'Ogohlantirish xabarlari',
  'Bir nechta qurilma va tajriba maydonlari',
]

const plants = ['saksovul', 'kandim', 'cherkez', 'yantoq', "yulg'un", 'tamariks']

/** dark = ritm uchun to'q ko'k "chuqur suv" bo'limi (har ikkala temada ham bir xil) */
function Band({ dark, tone, id, children, className }: { dark?: boolean; tone?: 'sky' | 'sand' | 'leaf'; id?: string; children: ReactNode; className?: string }) {
  return (
    <section id={id} className={cn('scroll-mt-20 bg-background py-20 text-foreground sm:py-28', dark && 'deep', tone && `tone-${tone}`, className)}>
      <div className="mx-auto max-w-5xl px-4 sm:px-6">{children}</div>
    </section>
  )
}

export default function Landing() {
  const live = useLiveContext()
  const id = live.deviceId
  const t = id ? live.latest[id] : undefined
  const online = !!(id && live.online[id])

  return (
    <div>
      {/* 1. Kirish */}
      <section className="hero-bg relative overflow-hidden">
        <svg className="pointer-events-none absolute -right-24 top-0 h-full w-[60rem] max-w-none text-water opacity-60 sm:right-0" viewBox="0 0 600 600" fill="none" aria-hidden>
          {[270, 205, 140, 80].map((r, i) => (
            <ellipse key={r} className="contour" cx="370" cy="330" rx={r * 1.05} ry={r * 0.78} stroke="currentColor" strokeWidth={i === 3 ? 2.5 : 1} strokeOpacity={0.25 + i * 0.2} fill={i === 3 ? 'currentColor' : 'none'} fillOpacity={0.12} transform={`rotate(${-18 + i * 7} 370 330)`} />
          ))}
        </svg>
        <div className="relative mx-auto max-w-5xl px-4 pb-16 pt-10 sm:px-6 sm:pb-24 sm:pt-20">
          <h1 className="headline max-w-4xl text-6xl sm:text-8xl">Dengiz ketdi, chang va tuz qoldi.</h1>
          <p className="mt-8 max-w-2xl text-xl text-muted-foreground sm:text-2xl">
            Orolbo'yida ularga qarshi o'simliklardan yashil to'siq o'stirilmoqda. Bu loyiha o'sha o'simliklarni avtomatik sug'orish tizimini yaratadi.
          </p>
          <div className="mt-10 flex flex-wrap gap-3">
            <Link to="/panel" className={cn(btn, btnSolid)}>Jonli panelni ochish</Link>
            <a href="#hikoya" className={cn(btn, btnLine)}>Orol qanday qurigan</a>
          </div>
          <LiveStrip t={t} online={online} />
        </div>
      </section>

      {/* 2. Orol qurishi: aylantirish hikoyasi */}
      <div id="hikoya" className="scroll-mt-20 pb-12">
        <OrolStory />
      </div>

      {/* 3. Muammo */}
      <Band dark>
        <h2 className="headline max-w-3xl text-4xl sm:text-6xl">Dengiz ketgach, to'rt narsa xavf ostida qoldi.</h2>
        <div className="mt-14 grid gap-x-12 gap-y-12 sm:grid-cols-2">
          {problems.map((p) => (
            <div key={p.t} className="space-y-3 border-t-2 border-sand pt-5">
              <p.icon className="size-7 text-sand" strokeWidth={1.5} aria-hidden />
              <h3 className="headline text-3xl">{p.t}</h3>
              <p className="max-w-sm text-lg text-muted-foreground">{p.d}</p>
            </div>
          ))}
        </div>
      </Band>

      {/* 4. Yashillantirish */}
      <Band tone="leaf">
        <div className="flex flex-wrap items-baseline gap-x-5">
          <span className="numeral text-8xl sm:text-[10rem]">4,5</span>
          <span className="headline text-3xl sm:text-4xl">mln gektar</span>
        </div>
        <p className="mt-2 max-w-xl text-xl text-muted-foreground">qurigan Orol tubi. Uning bir qismi yashillantirilgan, ko'p qismi hali yo'q.</p>

        <div className="mt-10 flex h-14 border border-foreground/70" role="img" aria-label="Qurigan tubning yashillantirilgan va yashillantirilmagan qismi">
          <div className="bg-plant" style={{ width: '24.4%' }} />
          <div className="border-l border-foreground/70 bg-[repeating-linear-gradient(135deg,var(--plant)_0_3px,transparent_3px_7px)]" style={{ width: '13.3%' }} />
          <div className="flex-1 border-l border-foreground/70 bg-sand/90" />
        </div>
        <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-3">
          <Legend swatch="bg-plant" k="O'zbekiston yashillantirgan" v="~1,1 mln ga" />
          <Legend swatch="border border-foreground/40 bg-[repeating-linear-gradient(135deg,var(--plant)_0_3px,transparent_3px_7px)]" k="Qozog'iston yashillantirgan" v="~0,6 mln ga" />
          <Legend swatch="border border-foreground/40 bg-sand/90" k="Hali yashillantirilmagan" v="~2,8 mln ga" />
        </dl>

        <div className="mt-20 grid gap-12 md:grid-cols-2">
          <div className="space-y-4">
            <h3 className="headline text-3xl sm:text-4xl">2022–2026: 1 mln gektar yashil qoplama</h3>
            <p className="max-w-md text-muted-foreground">
              O'zbekistonda himoya o'rmonlari yaratish rejalashtirilgan. Ekiladigan turlar: saksovul, qora saksovul, kandim va sho'ra.
            </p>
          </div>
          <ul className="space-y-4 self-end">
            {regions.map((r) => (
              <li key={r.name} className="grid grid-cols-[8.5rem_1fr_5.5rem] items-center gap-3 text-sm sm:grid-cols-[10rem_1fr_6rem]">
                <span>{r.name}</span>
                <span className="h-3 bg-plant" style={{ width: `${(r.ha / 500) * 100}%` }} />
                <span className="text-right tabular-nums text-muted-foreground">{r.ha} ming ga</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="mt-16 max-w-2xl border-t pt-8 text-xl">
          Ko'chat ildiz otguncha doimiy namlik kerak. Keng maydonda qo'lda sug'orish esa katta mehnat, vaqt va transport xarajatini talab qiladi.
        </p>
      </Band>

      {/* 5. Yechim: jonli tizim */}
      <Band dark>
        <h2 className="headline max-w-3xl text-4xl sm:text-6xl">Yechim: har zonani o'z namligiga qarab sug'oradigan tizim.</h2>
        <p className="mt-6 max-w-xl text-lg text-muted-foreground">
          {id
            ? "Bu jonli ko'rinish: ESP32 qurilmasi yuborayotgan namlik va nasos holati real vaqtda yangilanadi."
            : "Yer osti suvi filtrlanib rezervuarga yig'iladi, rezervuardan zonalar sug'oriladi. Qurilma ulangach, bu yerda jonli ko'rsatkichlar paydo bo'ladi."}
        </p>
        <div className="mt-12">
          <SystemDiagram t={t} cfg={live.config} online={online} canControl={false} command={() => {}} />
        </div>
        <div className="mt-20 grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {principles.map((p) => (
            <div key={p.t} className="space-y-2 border-t-2 border-sand pt-4">
              <p.icon className="size-6 text-primary" strokeWidth={1.5} aria-hidden />
              <h3 className="headline text-xl">{p.t}</h3>
              <p className="text-sm text-muted-foreground">{p.d}</p>
            </div>
          ))}
        </div>
        <div className="mt-12">
          <Link to="/panel" className={cn(btn, btnSolid)}>Jonli panelni ochish</Link>
        </div>
      </Band>

      {/* 6. Qurilma */}
      <Band tone="sky">
        <h2 className="headline text-4xl sm:text-6xl">Qurilma</h2>
        <p className="mt-4 max-w-xl text-lg text-muted-foreground">Prototip shu tarkibda yig'ilgan va ishlamoqda.</p>
        <div className="mt-12 grid gap-14 md:grid-cols-[3fr_2fr]">
          <dl className="divide-y border-y">
            {hardware.map(([k, v]) => (
              <div key={k} className="grid gap-1 py-4 sm:grid-cols-[10rem_1fr] sm:gap-6">
                <dt className="text-muted-foreground">{k}</dt>
                <dd className="text-lg">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="space-y-4">
            <h3 className="headline text-2xl">Keyingi bosqich</h3>
            <ul className="space-y-3 text-muted-foreground">
              {next.map((n) => (
                <li key={n} className="flex gap-3">
                  <span aria-hidden className="mt-3 h-0.5 w-4 shrink-0 bg-sand-strong" />
                  {n}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Band>

      {/* 7. O'simliklar */}
      <section className="tone-sand border-y py-16 sm:py-24" aria-label="O'simliklar">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <p className="mb-6 text-muted-foreground">Tuzga va qurg'oqchilikka chidamli turlar</p>
          <ul className="headline flex flex-wrap gap-x-8 gap-y-2 text-5xl sm:text-7xl">
            {plants.map((p, i) => (
              <li key={p} className={cn(i % 2 === 0 ? 'text-plant' : 'text-transparent [-webkit-text-stroke:1.5px_var(--plant)]')}>{p}</li>
            ))}
          </ul>
        </div>
      </section>

      {/* 8. Yakun */}
      <Band dark>
        <h2 className="headline max-w-3xl text-5xl sm:text-7xl">Tizimning o'zini ko'ring.</h2>
        <div className="mt-10 flex flex-wrap gap-3">
          <Link to="/panel" className={cn(btn, btnSolid)}>Jonli panelni ochish</Link>
          <Link to="/history" className={cn(btn, btnLine)}>Namlik tarixi</Link>
        </div>
        <p className="mt-20 max-w-2xl text-xs text-muted-foreground">
          Ma'lumotlar manbasi: «IoT qurilmalari asosida cho'l hududlarida chang va tuz ko'tarilishiga qarshi o'simliklarni avtomatik boshqariladigan
          qurilma yordamida o'stirish» magistrlik dissertatsiyasi (I–II boblar) va GEITA-ARAL tadqiqot loyihasi taqdimoti (05.11.2025).
          Yashillantirish dasturi: O'zbekiston Respublikasi Vazirlar Mahkamasining 2022-yil 18-yanvardagi 31-son qarori.
        </p>
      </Band>
    </div>
  )
}

/** Hero ostidagi jonli ko'rsatkich: tizim haqiqatan ishlayotganini darhol ko'rsatadi */
function LiveStrip({ t, online }: { t?: Telemetry; online: boolean }) {
  return (
    <div className="mt-14 max-w-2xl rounded-lg border bg-card/80 p-4 backdrop-blur sm:p-5" aria-live="polite">
      <div className="mb-3 flex items-center gap-2 text-sm text-muted-foreground">
        <span className={cn('size-2 rounded-full', online ? 'bg-plant' : 'border border-muted-foreground')} />
        {online ? 'Qurilma hozir ishlayapti' : 'Qurilma hozir aloqada emas'}
      </div>
      <div className="grid grid-cols-3 gap-4">
        {[0, 1, 2].map((i) => {
          const z = t?.zones[i]
          const v = online && z?.moisture != null ? Math.round(z.moisture) : null
          return (
            <div key={i} className="space-y-2">
              <div className="flex items-baseline justify-between">
                <span className="text-sm text-muted-foreground">Zona {i + 1}</span>
                <span className="numeral text-2xl">{v ?? '—'}{v != null && <span className="text-sm text-muted-foreground">%</span>}</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-soil">
                <div className="h-full rounded-full bg-water transition-[width] duration-700" style={{ width: `${v ?? 0}%` }} />
              </div>
              <div className="text-xs text-muted-foreground">{online ? (z?.pump ? 'Nasos ishlayapti' : 'Nasos o\'chiq') : 'Ma\'lumot yo\'q'}</div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function Legend({ swatch, k, v }: { swatch: string; k: string; v: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className={cn('mt-1 h-3 w-5 shrink-0', swatch)} />
      <div>
        <dt className="text-muted-foreground">{k}</dt>
        <dd className="font-medium">{v}</dd>
      </div>
    </div>
  )
}

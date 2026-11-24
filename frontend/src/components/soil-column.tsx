import { PumpToggle } from '@/components/pump-toggle'
import { cn } from '@/lib/utils'
import type { ZoneConfig, ZoneTelemetry } from '@/types'

interface Props {
  index: number
  zone?: ZoneTelemetry
  cfg?: ZoneConfig
  online: boolean
  pending?: boolean
  canControl: boolean
  onToggle: (on: boolean) => void
}

type Tone = 'dry' | 'ok' | 'wet' | 'none'

function status(m: number | null | undefined, online: boolean, cfg?: ZoneConfig, pump?: boolean): { text: string; tone: Tone } {
  if (!online) return { text: "Aloqa yo'q", tone: 'none' }
  if (cfg?.enabled === false) return { text: "O'chirilgan", tone: 'none' }
  if (pump) return { text: "Sug'orilmoqda", tone: 'wet' }
  if (m == null) return { text: 'Sensor ishlamayapti', tone: 'none' }
  if (!cfg) return { text: '', tone: 'none' }
  if (m < cfg.low) return { text: 'Quruq', tone: 'dry' }
  if (m >= cfg.high) return { text: 'Yetarli nam', tone: 'wet' }
  return { text: "Me'yorda", tone: 'ok' }
}

const dot: Record<Tone, string> = {
  dry: 'bg-sand-strong',
  ok: 'bg-plant',
  wet: 'bg-water',
  none: 'border border-muted-foreground',
}

function Numeral({ m }: { m: number | null | undefined }) {
  return (
    <div className="flex h-full items-center px-4 sm:px-6">
      <span className="numeral text-6xl sm:text-8xl">{m != null ? Math.round(m) : '—'}</span>
      {m != null && <span className="numeral ml-0.5 mt-2 text-2xl sm:mt-4 sm:text-3xl">%</span>}
    </div>
  )
}

/**
 * Tuproq maydoni (yon tomondan ko'rinish): tekis yer, yuqoridan tomchi tushadi va namlik
 * chapdan o'ngga qarab tuproqqa singib boradi. Raqam ikki qatlam: bo'sh qismda oddiy, ko'k qismda oq.
 */
export function SoilColumn({ index, zone, cfg, online, canControl, pending, onToggle }: Props) {
  const m = zone?.moisture
  const pct = m == null ? 0 : Math.max(0, Math.min(100, m))
  const off = cfg?.enabled === false
  const st = status(m, online, cfg, zone?.pump)
  const name = cfg?.name || `Zona ${index}`

  return (
    <div className={cn('grid min-w-0 gap-3 sm:grid-cols-[11rem_1fr] sm:items-stretch sm:gap-6', (!online || off) && 'opacity-75')}>
      <div className="flex min-w-0 flex-col justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h3 className="headline truncate text-2xl">{name}</h3>
          <p className="flex min-h-5 items-center gap-2 text-sm text-muted-foreground">
            <span className={cn('size-2 shrink-0 rounded-full', dot[st.tone])} />
            {st.text}
          </p>
        </div>
        <label className="flex items-center justify-between gap-2 border-t pt-3 text-sm">
          Nasos
          <PumpToggle checked={!!zone?.pump} pending={pending} disabled={!online || !canControl || off} onChange={onToggle} />
        </label>
      </div>

      <div
        className={cn(
          'relative h-32 overflow-hidden border border-foreground/70 bg-soil sm:h-44',
          m == null && 'bg-[repeating-linear-gradient(135deg,transparent_0_6px,var(--border)_6px_7px)]',
        )}
        role="img"
        aria-label={`${name}: ${m != null ? `${m.toFixed(0)} foiz` : "ma'lumot yo'q"}`}
      >
        {/* Namlik chapdan o'ngga singadi; chekkasi yumshoq, nasos ishlaganda to'lqinlanadi */}
        <div className="absolute inset-y-0 left-0 transition-[width] duration-1000 ease-out" style={{ width: `${pct}%` }}>
          <div className="absolute inset-0 bg-water" />
          <div className={cn('absolute inset-y-0 -right-6 w-6 bg-gradient-to-r from-water to-transparent', zone?.pump && 'soak-edge')} />
        </div>
        {/* Tomchilar: tekis yer yuzasiga tushadi */}
        {zone?.pump && (
          <div className="drip-layer-dark absolute inset-x-0 top-0 h-1/2 opacity-90" />
        )}
        {/* Yer yuzasi */}
        <div className="absolute inset-x-0 top-0 h-1 bg-plant/70" />

        {cfg && !off && (
          <>
            <Tick at={cfg.low} label={`yoqiladi ${cfg.low}`} />
            <Tick at={cfg.high} label={`o'chadi ${cfg.high}`} />
          </>
        )}

        <div className="pointer-events-none absolute inset-0 text-foreground transition-[clip-path] duration-1000 ease-out" style={{ clipPath: `inset(0 0 0 ${pct}%)` }} aria-hidden>
          <Numeral m={m} />
        </div>
        <div className="pointer-events-none absolute inset-0 text-on-water transition-[clip-path] duration-1000 ease-out" style={{ clipPath: `inset(0 ${100 - pct}% 0 0)` }} aria-hidden>
          <Numeral m={m} />
        </div>
      </div>
    </div>
  )
}

function Tick({ at, label }: { at: number; label: string }) {
  return (
    <div className="pointer-events-none absolute inset-y-0" style={{ left: `${at}%` }}>
      <div className="h-full border-l border-dashed border-foreground/70" />
      <span className="absolute bottom-1.5 left-1.5 whitespace-nowrap rounded-sm border bg-background px-1.5 py-0.5 text-[11px] leading-none text-foreground">{label}</span>
    </div>
  )
}

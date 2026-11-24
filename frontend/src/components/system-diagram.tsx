import { SoilColumn } from '@/components/soil-column'
import { PumpToggle } from '@/components/pump-toggle'
import { cn } from '@/lib/utils'
import type { DeviceConfig, Target, Telemetry } from '@/types'

interface Props {
  t?: Telemetry
  cfg: DeviceConfig | null
  online: boolean
  canControl: boolean
  command: (target: Target, on: boolean) => void
  pending?: Partial<Record<Target, boolean>>
}

/** Tizimning jonli sxemasi: yer osti suvi -> rezervuar -> 3 ta zona. Nasos ishlasa quvurda suv oqadi. */
export function SystemDiagram({ t, cfg, online, canControl, command, pending = {} }: Props) {
  const pumps = [0, 1, 2].map((i) => !!t?.zones[i]?.pump)
  const fillOn = !!t?.fill_on

  const hasSensors = t?.level_low != null && t?.level_high != null
  const level = !hasSensors ? null : t!.level_high ? 100 : t!.level_low ? 8 : 55
  const levelLabel = !hasSensors ? "Sath sensori yo'q" : t!.level_high ? "To'la" : t!.level_low ? "Bo'sh" : "O'rta"

  return (
    <section aria-label="Tizim sxemasi">
      {/* Rezervuar + yer osti suvi kirishi */}
      <div className="mx-auto mb-3 max-w-md sm:hidden">
        <FillSwitch fillOn={fillOn} pending={pending.fill} online={online} canControl={canControl} command={command} />
      </div>
      <div className="flex items-stretch">
        <div className="flex flex-1 flex-col justify-center gap-1 pr-0 sm:pr-0">
          <span className="hidden text-xs text-muted-foreground sm:block">Yer osti suvi</span>
          <svg viewBox="0 0 100 20" preserveAspectRatio="none" className="h-5 w-full" aria-hidden>
            <path d="M0 10 H100" className="pipe pipe-idle" />
            {fillOn && <path d="M0 10 H100" className="pipe pipe-flow" />}
          </svg>
        </div>
        <div className={cn('relative w-full max-w-md shrink-0 overflow-hidden border border-foreground/70 bg-water/10', !online && 'opacity-60')}>
          {level != null ? (
            <div className="absolute inset-x-0 bottom-0 bg-water transition-[height] duration-1000 ease-out" style={{ height: `${level}%` }} />
          ) : (
            <div className="absolute inset-0 bg-[repeating-linear-gradient(135deg,transparent_0_6px,var(--border)_6px_7px)]" />
          )}
          <div className={cn('relative p-4', level === 100 ? 'text-on-water' : 'text-foreground')}>
            <div className="headline text-2xl">Rezervuar</div>
            <div className="text-sm">{fillOn ? "To'ldirilmoqda" : levelLabel}</div>
          </div>
        </div>
        <div className="flex flex-1 items-center justify-end sm:justify-start">
          <div className="hidden pl-4 sm:block">
            <FillSwitch fillOn={fillOn} pending={pending.fill} online={online} canControl={canControl} command={command} />
          </div>
        </div>
      </div>

      {/* Zonalar: har biri alohida gorizontal tuproq maydoni; chap tomondagi quvur rezervuardan tushadi */}
      <div className="relative mt-2 space-y-6 sm:space-y-8">
        <span aria-hidden className={cn('absolute -top-2 bottom-1/6 left-0 hidden border-l-2 sm:block', pumps.some(Boolean) ? 'border-water' : 'border-foreground/20')} style={{ bottom: 'calc(16.66% - 0.5rem)' }} />
        {[1, 2, 3].map((n) => (
          <div key={n} className="relative sm:pl-8">
            {/* Tarmoq: chapdagi umumiy quvur va zonaga kirish */}
            <span aria-hidden className={cn('absolute left-0 hidden w-8 border-t-2 sm:block', 'top-1/2', pumps[n - 1] ? 'border-water' : 'border-foreground/20')} />
            <SoilColumn
              index={n}
              zone={t?.zones[n - 1]}
              cfg={cfg?.zones[n - 1]}
              online={online}
              canControl={canControl}
              pending={pending[`zone${n}` as Target]}
              onToggle={(on) => command(`zone${n}` as Target, on)}
            />
          </div>
        ))}
      </div>
    </section>
  )
}

function FillSwitch({ fillOn, pending, online, canControl, command }: { fillOn: boolean; pending?: boolean; online: boolean; canControl: boolean; command: Props['command'] }) {
  return (
    <label className="flex items-center justify-between gap-3 text-sm">
      <span className="leading-tight">Yer osti suvi<br className="hidden sm:block" /> nasosi</span>
      <PumpToggle checked={fillOn} pending={pending} disabled={!online || !canControl} onChange={(on) => command('fill', on)} />
    </label>
  )
}

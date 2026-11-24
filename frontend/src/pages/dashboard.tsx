import { SystemDiagram } from '@/components/system-diagram'
import { useLiveContext } from '@/lib/live-context'
import { ago, useNow } from '@/lib/time'
import type { DeviceConfig, Telemetry } from '@/types'

function signal(rssi: number | null | undefined) {
  if (rssi == null) return '—'
  const q = rssi > -60 ? "a'lo" : rssi > -70 ? 'yaxshi' : rssi > -80 ? "o'rtacha" : 'zaif'
  return `${q}, ${rssi} dBm`
}

function names(idx: number[], cfg: DeviceConfig | null) {
  const n = idx.map((i) => cfg?.zones[i]?.name || `Zona ${i + 1}`)
  return n.length > 1 ? `${n.slice(0, -1).join(', ')} va ${n[n.length - 1]}` : n[0]
}

/** Holatni bir jumlada aytadi: sahifaning bosh sarlavhasi */
function summary(id: string | null, online: boolean, t: Telemetry | undefined, cfg: DeviceConfig | null) {
  if (!id) return 'Qurilma kutilmoqda'
  if (!online) return 'Qurilma aloqada emas'
  if (!t) return "Ma'lumot kutilmoqda"
  const watering = [0, 1, 2].filter((i) => t.zones[i]?.pump)
  if (watering.length) return `${names(watering, cfg)} sug'orilmoqda`
  if (t.fill_on) return "Rezervuar to'ldirilmoqda"
  const dry = [0, 1, 2].filter((i) => {
    const m = t.zones[i]?.moisture
    const z = cfg?.zones[i]
    return m != null && z?.enabled !== false && z && m < z.low
  })
  if (dry.length) return `${names(dry, cfg)} quruq`
  return "Hammasi me'yorda"
}

export default function Dashboard() {
  const live = useLiveContext()
  const now = useNow()
  const id = live.deviceId
  const t = id ? live.latest[id] : undefined
  const cfg = live.config
  const online = !!(id && live.online[id])
  const canControl = true // nasos tugmalari hamma uchun ochiq

  return (
    <div className="mx-auto max-w-5xl space-y-12">
      <header className="space-y-4">
        <h1 className="headline text-4xl sm:text-6xl">{summary(id, online, t, cfg)}</h1>
        {id && (
          <dl className="flex flex-wrap gap-x-8 gap-y-1 text-sm text-muted-foreground">
            <Meta k="Yangilandi" v={online ? ago(t?.ts, now) : t ? `${ago(t.ts, now)} (oxirgi)` : '—'} />
            <Meta k="Rejim" v={t ? (t.mode === 'auto' ? 'avtomatik' : "qo'lda") : '—'} />
            <Meta k="WiFi" v={signal(t?.rssi)} />
          </dl>
        )}
      </header>

      {!id ? (
        <p className="max-w-prose border-t pt-6 text-muted-foreground">
          Qurilma yoqilib WiFi'ga ulangach, tizim sxemasi shu yerda paydo bo'ladi.
        </p>
      ) : (
        <SystemDiagram t={t} cfg={cfg} online={online} canControl={canControl} command={live.command} pending={live.pending} />
      )}

      {id && (
        <section className="grid gap-10 border-t pt-8 md:grid-cols-[1fr_2fr]">
          <div className="space-y-3">
            <h2 className="headline text-2xl">Sozlama</h2>
            <dl className="space-y-1.5 text-sm">
              <Meta k="Nasoslar bir vaqtda" v={cfg ? `${cfg.max_parallel} ta` : '—'} />
              <Meta k="Qayta yoqish oldidan kutish" v={cfg ? `${Math.round(cfg.cooldown_s / 60)} daqiqa` : '—'} />
              <Meta k="Rezervuar sensori" v={cfg ? (cfg.level_sensors ? 'bor' : "yo'q") : '—'} />
            </dl>
          </div>
          <div className="space-y-3">
            <h2 className="headline text-2xl">So'nggi hodisalar</h2>
            {live.events.length === 0 ? (
              <p className="text-sm text-muted-foreground">Hozircha hodisa bo'lmadi. Nasos yoqilsa yoki o'chsa, shu yerda ko'rinadi.</p>
            ) : (
              <ul className="divide-y text-sm">
                {live.events.slice(0, 8).map((e, i) => (
                  <li key={`${e.ts}-${i}`} className="flex gap-4 py-2">
                    <time className="w-20 shrink-0 tabular-nums text-muted-foreground">{new Date(e.ts).toLocaleTimeString()}</time>
                    <span>{e.msg}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}
    </div>
  )
}

function Meta({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex gap-2">
      <dt>{k}</dt>
      <dd className="text-foreground">{v}</dd>
    </div>
  )
}

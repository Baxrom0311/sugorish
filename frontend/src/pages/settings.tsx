import { useEffect, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { api } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { useLiveContext } from '@/lib/live-context'
import type { DeviceConfig, ZoneConfig } from '@/types'

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="grid gap-6 border-t pt-8 md:grid-cols-[1fr_2fr]">
      <div className="space-y-1">
        <h2 className="headline text-2xl">{title}</h2>
        {hint && <p className="max-w-xs text-sm text-muted-foreground">{hint}</p>}
      </div>
      <div className="space-y-5">{children}</div>
    </section>
  )
}

function Toggle({ label, hint, checked, onChange, disabled }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void; disabled: boolean }) {
  return (
    <label className="flex items-center justify-between gap-6">
      <span>
        <span className="block text-sm">{label}</span>
        {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
      </span>
      <Switch checked={checked} onCheckedChange={onChange} disabled={disabled} />
    </label>
  )
}

function Num({ label, value, onChange, min, max, disabled, suffix }: { label: string; value: number; onChange: (v: number) => void; min?: number; max?: number; disabled: boolean; suffix?: string }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      <div className="flex items-center gap-2">
        <Input type="number" value={value} min={min} max={max} disabled={disabled} onChange={(e) => onChange(Number(e.target.value))} />
        {suffix && <span className="text-sm text-muted-foreground">{suffix}</span>}
      </div>
    </div>
  )
}

// Qurilma ulanmagan paytda sahifa bo'sh qolmasligi uchun namunaviy qiymatlar (faqat ko'rish)
const DEMO: DeviceConfig = {
  mode: 'auto',
  level_sensors: false,
  fill_max_run_s: 600,
  cooldown_s: 300,
  max_parallel: 1,
  zones: [1, 2, 3].map((n) => ({ name: `Zona ${n}`, enabled: true, low: 30, high: 60, max_run_s: 120, dry_raw: 3200, wet_raw: 1400 })),
}

export default function Settings() {
  const { deviceId, latest, config, setConfig } = useLiveContext()
  const { isAdmin, authRequired, openLogin } = useAuth()
  const demo = !deviceId || !config
  const ro = demo || (authRequired && !isAdmin)
  const [cfg, setCfg] = useState<DeviceConfig>(config ?? DEMO)
  const [saving, setSaving] = useState(false)

  useEffect(() => setCfg(config ?? DEMO), [config])

  const set = (patch: Partial<DeviceConfig>) => setCfg({ ...cfg, ...patch })
  const setZone = (i: number, patch: Partial<ZoneConfig>) => set({ zones: cfg.zones.map((z, k) => (k === i ? { ...z, ...patch } : z)) })

  const save = async () => {
    if (!deviceId) return
    setSaving(true)
    try {
      const saved = await api.put<DeviceConfig>(`/devices/${deviceId}/config`, cfg)
      setCfg(saved)
      setConfig(saved)
      toast('Saqlandi va qurilmaga yuborildi')
    } catch (e) {
      toast(`Saqlab bo'lmadi: ${e instanceof Error ? e.message : ''}`)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <h1 className="headline text-4xl sm:text-5xl">Sozlamalar</h1>
          <p className="text-muted-foreground">
            {demo ? "Namunaviy qiymatlar. Qurilma ulangach haqiqiylari shu yerda chiqadi." : ro ? "Siz mehmon sifatida ko'ryapsiz. O'zgartirish uchun admin sifatida kiring." : "O'zgarishlar saqlangach qurilmaga darhol yuboriladi."}
          </p>
        </div>
        {demo ? null : ro ? <Button variant="outline" onClick={openLogin}>Admin sifatida kirish</Button> : <Button onClick={save} disabled={saving}>Saqlash</Button>}
      </div>

      <Section title="Umumiy" hint="Sug'orish qanday ishlashini belgilaydi.">
        <Toggle label="Avtomatik sug'orish" hint="O'chiq bo'lsa nasoslar faqat qo'lda boshqariladi" checked={cfg.mode === 'auto'} onChange={(v) => set({ mode: v ? 'auto' : 'manual' })} disabled={ro} />
        <Toggle label="Rezervuarda sath sensori bor" hint="Bo'shda zonalar to'xtaydi, to'lganda to'ldirish to'xtaydi va bo'shaganda o'zi to'ldiriladi" checked={cfg.level_sensors} onChange={(v) => set({ level_sensors: v })} disabled={ro} />
        <div className="grid gap-4 sm:grid-cols-3">
          <Num label="To'ldirish ko'pi bilan" suffix="soniya" value={cfg.fill_max_run_s} min={10} max={7200} onChange={(v) => set({ fill_max_run_s: v })} disabled={ro} />
          <Num label="Qayta yoqishdan oldin kutish" suffix="soniya" value={cfg.cooldown_s} min={0} max={86400} onChange={(v) => set({ cooldown_s: v })} disabled={ro} />
          <Num label="Bir vaqtda zonalar" suffix="ta" value={cfg.max_parallel} min={1} max={3} onChange={(v) => set({ max_parallel: v })} disabled={ro} />
        </div>
      </Section>

      {cfg.zones.map((z, i) => {
        const raw = deviceId ? latest[deviceId]?.zones[i]?.raw : undefined
        return (
          <Section key={i} title={z.name || `Zona ${i + 1}`} hint={`${i + 1}-nasos va ${i + 1}-sensor.`}>
            <Toggle label="Zona yoqilgan" checked={z.enabled} onChange={(v) => setZone(i, { enabled: v })} disabled={ro} />
            <div className="space-y-1.5">
              <Label>Nomi</Label>
              <Input value={z.name} disabled={ro} onChange={(e) => setZone(i, { name: e.target.value })} />
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <Num label="Shundan quruq bo'lsa yoqiladi" suffix="%" value={z.low} min={0} max={100} onChange={(v) => setZone(i, { low: v })} disabled={ro} />
              <Num label="Shunga yetsa o'chadi" suffix="%" value={z.high} min={0} max={100} onChange={(v) => setZone(i, { high: v })} disabled={ro} />
              <Num label="Ko'pi bilan ishlaydi" suffix="soniya" value={z.max_run_s} min={5} max={3600} onChange={(v) => setZone(i, { max_run_s: v })} disabled={ro} />
            </div>
            <div className="space-y-3 border-t pt-4">
              <div>
                <div className="text-sm">Sensorni sozlash</div>
                <div className="text-xs text-muted-foreground">
                  Sensor hozir {raw ?? '—'} deb o'qiyapti. Havodagi sensor uchun "quruq", suvga botirilgani uchun "ho'l" tugmasini bosing.
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Num label="Quruq (havoda)" value={z.dry_raw} min={0} max={4095} onChange={(v) => setZone(i, { dry_raw: v })} disabled={ro} />
                  <Button variant="outline" size="sm" disabled={ro || raw == null} onClick={() => raw != null && setZone(i, { dry_raw: raw })}>Hozirgini quruq deb olish</Button>
                </div>
                <div className="space-y-2">
                  <Num label="Ho'l (suvda)" value={z.wet_raw} min={0} max={4095} onChange={(v) => setZone(i, { wet_raw: v })} disabled={ro} />
                  <Button variant="outline" size="sm" disabled={ro || raw == null} onClick={() => raw != null && setZone(i, { wet_raw: raw })}>Hozirgini ho'l deb olish</Button>
                </div>
              </div>
            </div>
          </Section>
        )
      })}
    </div>
  )
}

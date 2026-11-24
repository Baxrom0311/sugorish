import { useEffect, useState } from 'react'
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from 'recharts'
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from '@/components/ui/chart'
import { api } from '@/lib/api'
import { useLiveContext } from '@/lib/live-context'
import { cn } from '@/lib/utils'
import type { HistoryPoint } from '@/types'

const RANGES = [
  { label: '1 soat', minutes: 60 },
  { label: '24 soat', minutes: 1440 },
  { label: '7 kun', minutes: 10080 },
]

export default function History() {
  const { deviceId, config } = useLiveContext()
  const [minutes, setMinutes] = useState(60)
  const [data, setData] = useState<HistoryPoint[]>([])

  useEffect(() => {
    if (!deviceId) return
    const load = () => api.get<HistoryPoint[]>(`/devices/${deviceId}/history?minutes=${minutes}`).then(setData).catch(() => {})
    load()
    const t = setInterval(load, 15000)
    return () => clearInterval(t)
  }, [deviceId, minutes])

  // Zonalar rang va chiziq uslubi bilan farqlanadi (rang ko'rmaydiganlar uchun ham)
  const name = (i: number) => config?.zones[i]?.name || `Zona ${i + 1}`
  const chartConfig = {
    z1: { label: name(0), color: 'var(--water)' },
    z2: { label: name(1), color: 'var(--sand-strong)' },
    z3: { label: name(2), color: 'var(--plant)' },
  } satisfies ChartConfig

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <h1 className="headline text-4xl sm:text-5xl">Tarix</h1>
          <p className="text-muted-foreground">Zonalardagi tuproq namligi (%) vaqt bo'yicha.</p>
        </div>
        <div className="flex gap-1" role="tablist" aria-label="Davr">
          {RANGES.map((r) => (
            <button
              key={r.minutes}
              role="tab"
              aria-selected={minutes === r.minutes}
              onClick={() => setMinutes(r.minutes)}
              className={cn(
                'border-b-2 border-transparent px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground',
                minutes === r.minutes && 'border-primary text-foreground',
              )}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {!deviceId ? (
        <p className="border-t pt-6 text-muted-foreground">Qurilma ulangach, grafik shu yerda ko'rinadi.</p>
      ) : data.length === 0 ? (
        <p className="border-t pt-6 text-muted-foreground">Bu davr uchun o'lchov yo'q. Qurilma ma'lumot yuborgach grafik paydo bo'ladi.</p>
      ) : (
        <ChartContainer config={chartConfig} className="h-[26rem] w-full border-t pt-6">
          <LineChart data={data} margin={{ left: 0, right: 8, top: 8 }}>
            <CartesianGrid vertical={false} strokeDasharray="2 4" />
            <XAxis dataKey="ts" tickLine={false} axisLine={false} tickFormatter={(v) => new Date(v).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} minTickGap={48} />
            <YAxis domain={[0, 100]} width={32} tickLine={false} axisLine={false} />
            <ChartTooltip content={<ChartTooltipContent labelFormatter={(v) => new Date(v).toLocaleString()} />} />
            <ChartLegend content={<ChartLegendContent />} />
            <Line dataKey="z1" stroke="var(--color-z1)" strokeWidth={2.5} dot={false} isAnimationActive={false} connectNulls />
            <Line dataKey="z2" stroke="var(--color-z2)" strokeWidth={1.5} strokeDasharray="7 4" dot={false} isAnimationActive={false} connectNulls />
            <Line dataKey="z3" stroke="var(--color-z3)" strokeWidth={2} strokeDasharray="2 4" dot={false} isAnimationActive={false} connectNulls />
          </LineChart>
        </ChartContainer>
      )}
    </div>
  )
}

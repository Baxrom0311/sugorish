import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { useLive } from '@/hooks/use-live'
import { api, ApiError } from '@/lib/api'
import type { Device, DeviceConfig, DeviceEvent, Target, Telemetry } from '@/types'

const CONFIRM_TIMEOUT_MS = 10000
const LABEL: Record<Target, string> = { fill: 'Yer osti suvi nasosi', zone1: 'Zona 1 nasosi', zone2: 'Zona 2 nasosi', zone3: 'Zona 3 nasosi' }

/** Qurilma telemetriyasida shu nasosning haqiqiy holati */
function actual(t: Telemetry | undefined, target: Target): boolean | undefined {
  if (!t) return undefined
  return target === 'fill' ? t.fill_on : t.zones[Number(target.slice(4)) - 1]?.pump
}

type Live = Omit<ReturnType<typeof useLive>, 'setState'> & {
  devices: Device[]
  deviceId: string | null
  selectDevice: (id: string) => void
  config: DeviceConfig | null
  setConfig: (c: DeviceConfig) => void
  command: (target: Target, on: boolean) => Promise<void>
  /** Yuborilgan, lekin qurilma hali tasdiqlamagan buyruqlar: target -> kutilayotgan holat */
  pending: Partial<Record<Target, boolean>>
}
const LiveContext = createContext<Live | null>(null)

export function LiveProvider({ children }: { children: ReactNode }) {
  const { setState, ...live } = useLive()
  const [devices, setDevices] = useState<Device[]>([])
  const [selected, setSelected] = useState<string | null>(null)
  const [config, setConfig] = useState<DeviceConfig | null>(null)
  const [pending, setPending] = useState<Partial<Record<Target, boolean>>>({})
  const timers = useRef<Partial<Record<Target, ReturnType<typeof setTimeout>>>>({})

  const settle = useCallback((target: Target) => {
    clearTimeout(timers.current[target])
    delete timers.current[target]
    setPending((p) => {
      const { [target]: _, ...rest } = p
      return rest
    })
  }, [])

  // Qurilmalar ro'yxati: ulanish holati o'zgarganda yangilanadi
  const onlineKey = Object.keys(live.online).filter((id) => live.online[id]).join(',')
  useEffect(() => {
    api.get<Device[]>('/devices').then(setDevices).catch(() => {})
  }, [onlineKey, live.connected])

  const ids = Array.from(new Set([...devices.map((d) => d.id), ...Object.keys(live.latest)]))
  const deviceId = selected && ids.includes(selected) ? selected : (ids.find((id) => live.online[id]) ?? ids[0] ?? null)

  // Tanlangan qurilma sozlamasi va oldingi hodisalar (qurilma tanlanganda bir marta)
  useEffect(() => {
    if (!deviceId) return
    api.get<DeviceConfig>(`/devices/${deviceId}/config`).then(setConfig).catch(() => {})
    api
      .get<DeviceEvent[]>(`/devices/${deviceId}/events`)
      .then((evs) => setState((s) => ({ ...s, events: evs })))
      .catch(() => {})
  }, [deviceId, setState])

  // Sozlama o'zgarsa (WS 'config' xabari) nusxamiz yangilanadi
  const pushed = deviceId ? live.configs[deviceId] : undefined
  useEffect(() => {
    if (pushed) setConfig(pushed)
  }, [pushed])

  // Qurilma telemetriyasi so'ralgan holatni ko'rsatsa, buyruq bajarilgan
  const tel = deviceId ? live.latest[deviceId] : undefined
  useEffect(() => {
    for (const target of Object.keys(pending) as Target[]) {
      if (actual(tel, target) === pending[target]) {
        toast(`${LABEL[target]} ${pending[target] ? 'yondi' : "o'chdi"}`)
        settle(target)
      }
    }
  }, [tel, pending, settle])

  const ack = live.lastAck
  useEffect(() => {
    if (ack && !ack.ok) {
      toast(`Buyruq rad etildi${ack.error ? `: ${ack.error}` : ''}`)
      for (const target of Object.keys(timers.current) as Target[]) settle(target)
    }
  }, [ack, settle])

  useEffect(() => () => Object.values(timers.current).forEach(clearTimeout), [])

  const command = useCallback(
    async (target: Target, on: boolean) => {
      if (!deviceId || target in timers.current) return
      if (actual(live.latest[deviceId], target) === on) return
      setPending((p) => ({ ...p, [target]: on }))
      timers.current[target] = setTimeout(() => {
        toast(`${LABEL[target]} javob bermadi. Qurilma ulanganini tekshiring.`)
        settle(target)
      }, CONFIRM_TIMEOUT_MS)
      try {
        await api.post(`/devices/${deviceId}/command`, { target, on })
      } catch (e) {
        const status = e instanceof ApiError ? e.status : 0
        if (status === 429) toast('Juda tez-tez bosildi, biroz kuting')
        else if (status === 503) toast('Qurilma oflayn')
        else toast('Buyruq yuborilmadi')
        settle(target)
      }
    },
    [deviceId, live.latest, settle],
  )

  return (
    <LiveContext.Provider value={{ ...live, devices, deviceId, selectDevice: setSelected, config, setConfig, command, pending }}>
      {children}
    </LiveContext.Provider>
  )
}

export function useLiveContext() {
  const ctx = useContext(LiveContext)
  if (!ctx) throw new Error('LiveProvider kerak')
  return ctx
}

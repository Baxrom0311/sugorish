import { useEffect, useState } from 'react'
import type { DeviceConfig, DeviceEvent, Telemetry } from '@/types'

interface LiveState {
  connected: boolean
  online: Record<string, boolean>
  latest: Record<string, Telemetry>
  events: DeviceEvent[]
  configs: Record<string, DeviceConfig>
  lastAck: { id: string; ok: boolean; error: string } | null
}

/** Backend bilan jonli WebSocket (faqat ko'rish): avtomatik qayta ulanadi, ma'lumot kelishi bilan yangilanadi. */
export function useLive() {
  const [state, setState] = useState<LiveState>({ connected: false, online: {}, latest: {}, events: [], configs: {}, lastAck: null })

  useEffect(() => {
    let closed = false
    let ws: WebSocket | null = null
    let timer: ReturnType<typeof setTimeout>
    let delay = 500

    const connect = () => {
      const proto = location.protocol === 'https:' ? 'wss' : 'ws'
      ws = new WebSocket(`${proto}://${location.host}/ws/live`)
      ws.onopen = () => {
        delay = 500
        setState((s) => ({ ...s, connected: true }))
      }
      ws.onclose = () => {
        setState((s) => ({ ...s, connected: false }))
        if (!closed) {
          timer = setTimeout(connect, delay)
          delay = Math.min(delay * 2, 8000)
        }
      }
      ws.onmessage = (e) => {
        const m = JSON.parse(e.data)
        setState((s) => {
          switch (m.type) {
            case 'snapshot':
              return { ...s, online: Object.fromEntries((m.online as string[]).map((id) => [id, true])), latest: m.latest }
            case 'status':
              return { ...s, online: { ...s.online, [m.device_id]: m.online } }
            case 'telemetry':
              return { ...s, latest: { ...s.latest, [m.device_id]: m } }
            case 'event':
              return { ...s, events: [m as DeviceEvent, ...s.events].slice(0, 50) }
            case 'ack':
              return { ...s, lastAck: { id: m.id, ok: !!m.ok, error: m.error ?? '' } }
            case 'config':
              return { ...s, configs: { ...s.configs, [m.device_id]: m } }
            default:
              return s
          }
        })
      }
    }
    connect()
    return () => {
      closed = true
      clearTimeout(timer)
      ws?.close()
    }
  }, [])

  return { ...state, setState }
}

export type Target = 'fill' | 'zone1' | 'zone2' | 'zone3'

export interface ZoneTelemetry {
  moisture: number | null
  raw: number | null
  pump: boolean
}

export interface Telemetry {
  mode: 'auto' | 'manual'
  zones: ZoneTelemetry[]
  fill_on: boolean
  level_low: boolean | null
  level_high: boolean | null
  rssi: number | null
  ts?: string
}

export interface ZoneConfig {
  name: string
  enabled: boolean
  low: number
  high: number
  max_run_s: number
  dry_raw: number
  wet_raw: number
}

export interface DeviceConfig {
  mode: 'auto' | 'manual'
  level_sensors: boolean
  fill_max_run_s: number
  cooldown_s: number
  max_parallel: number
  zones: ZoneConfig[]
}

export interface Device {
  id: string
  name: string
  online: boolean
  last_seen: string | null
  fw: string | null
  ip: string | null
}

export interface DeviceEvent {
  device_id: string
  msg: string
  ts: string
}

export interface HistoryPoint {
  ts: string
  z1?: number | null
  z2?: number | null
  z3?: number | null
}

import { Loader2 } from 'lucide-react'
import { Switch } from '@/components/ui/switch'

interface Props {
  checked: boolean
  /** Buyruq yuborilgan, qurilma javobi kutilmoqda: qaysi holatga o'tmoqchi (true = yoqish) */
  pending?: boolean
  disabled?: boolean
  onChange: (on: boolean) => void
}

/** Nasos tugmasi: buyruq yuborilgach qurilma tasdiqlaguncha aylanuvchi belgi va "Yoqilmoqda…" ko'rinadi. */
export function PumpToggle({ checked, pending, disabled, onChange }: Props) {
  const waiting = pending !== undefined
  return (
    <span className="flex items-center gap-2" aria-busy={waiting}>
      {waiting && (
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground" role="status">
          <Loader2 className="size-3.5 animate-spin" aria-hidden />
          {pending ? 'Yoqilmoqda…' : "O'chirilmoqda…"}
        </span>
      )}
      <Switch checked={waiting ? pending : checked} disabled={disabled || waiting} onCheckedChange={onChange} />
    </span>
  )
}

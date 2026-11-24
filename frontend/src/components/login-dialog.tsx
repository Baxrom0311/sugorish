import { useState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/lib/auth'

export function LoginDialog() {
  const { loginOpen, closeLogin, login } = useAuth()
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await login(password)
      setPassword('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Xatolik')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={loginOpen} onOpenChange={(o) => !o && closeLogin()}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Admin sifatida kirish</DialogTitle>
          <DialogDescription>Nasoslarni boshqarish va sozlamalarni o'zgartirish uchun parol kiriting.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <Input type="password" autoFocus placeholder="Parol" value={password} onChange={(e) => setPassword(e.target.value)} />
          {error && <p className="text-sm text-muted-foreground">{error}</p>}
          <Button type="submit" className="w-full" disabled={busy || !password}>
            Kirish
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}

import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router'
import { ThemeProvider } from '@/components/theme-provider'
import { Toaster } from '@/components/ui/sonner'
import { AppLayout } from '@/layouts/app-layout'
import { AuthProvider } from '@/lib/auth'
import { LiveProvider } from '@/lib/live-context'
import Dashboard from '@/pages/dashboard'
import Landing from '@/pages/landing'
import Settings from '@/pages/settings'

const History = lazy(() => import('@/pages/history'))

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <LiveProvider>
          <BrowserRouter>
            <Routes>
              <Route element={<AppLayout />}>
                <Route index element={<Landing />} />
                <Route path="panel" element={<Dashboard />} />
                <Route path="history" element={<Suspense fallback={null}><History /></Suspense>} />
                    <Route path="settings" element={<Settings />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </LiveProvider>
      </AuthProvider>
      <Toaster />
    </ThemeProvider>
  )
}

'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { subscribeAuth, logout } from '@/lib/firebase'
import { Flame, LogOut, Wifi } from 'lucide-react'

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const [user, setUser] = useState<any>(null)
  const [checking, setChecking] = useState(true)

  useEffect(() => {
    const unsub = subscribeAuth((u) => {
      setUser(u)
      setChecking(false)
      if (!u) router.replace('/')
    })
    return unsub
  }, [router])

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-sm text-gray-400">Memuat...</div>
      </div>
    )
  }

  if (!user) return null

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Topbar */}
      <header className="bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between sticky top-0 z-10">
        <div className="flex items-center gap-2">
          <Flame size={20} className="text-red-500" />
          <span className="font-medium text-gray-900 text-sm">SIGAP</span>
          <span className="text-xs text-gray-400 hidden sm:block">— Monitoring Alarm Kebakaran</span>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs text-green-700 bg-green-50 px-2.5 py-1 rounded-full">
            <Wifi size={12} />
            <span>Online</span>
          </div>
          <button
            onClick={() => logout().then(() => router.replace('/'))}
            className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-900 px-2 py-1 rounded-lg hover:bg-gray-100 transition-colors"
          >
            <LogOut size={14} />
            Keluar
          </button>
        </div>
      </header>

      <main className="p-4 max-w-6xl mx-auto">{children}</main>
    </div>
  )
}

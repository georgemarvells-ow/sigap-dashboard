import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'SIGAP — Monitoring Kebakaran',
  description: 'Sistem Deteksi dan Mitigasi Kebakaran Berbasis IoT',
  manifest: '/manifest.json',
  themeColor: '#E24B4A',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  )
}

'use client'
import { useEffect, useState, useRef } from 'react'
import {
  subscribeSensor, subscribeAlerts, setDeviceControl, pushAlert,
  type SensorData, type AlertLog
} from '@/lib/firebase'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend
} from 'recharts'
import {
  Thermometer, Wind, Flame, Bell, BellOff,
  CheckCircle, AlertTriangle, XCircle, Clock
} from 'lucide-react'

const DEVICE_ID = process.env.NEXT_PUBLIC_DEVICE_ID || 'sigap-unit-01'
const CHART_MAX = 60 // titik data di grafik

type StatusLevel = 'normal' | 'warning' | 'danger'

function getStatus(data: SensorData): StatusLevel {
  if (data.api || data.suhu > 50 || data.gas > 500) return 'danger'
  if (data.suhu > 35 || data.gas > 200) return 'warning'
  return 'normal'
}

function formatTime(ts: number) {
  return new Date(ts).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

// ── Komponen kartu sensor ──────────────────────────────────
function SensorCard({
  icon, label, value, unit, status
}: {
  icon: React.ReactNode
  label: string
  value: string | number
  unit?: string
  status?: 'ok' | 'warn' | 'danger'
}) {
  const bg = status === 'danger' ? 'bg-red-50 border-red-200'
    : status === 'warn' ? 'bg-amber-50 border-amber-200'
    : 'bg-white border-gray-200'
  const valColor = status === 'danger' ? 'text-red-600'
    : status === 'warn' ? 'text-amber-700'
    : 'text-gray-900'

  return (
    <div className={`rounded-xl border p-4 ${bg} transition-colors`}>
      <div className="flex items-center gap-2 text-gray-500 text-xs mb-2">
        {icon}
        {label}
      </div>
      <div className={`text-2xl font-medium ${valColor}`}>
        {value}
        {unit && <span className="text-sm text-gray-400 ml-1">{unit}</span>}
      </div>
    </div>
  )
}

// ── Komponen badge status ──────────────────────────────────
function StatusBadge({ level }: { level: StatusLevel }) {
  if (level === 'danger') return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium bg-red-100 text-red-700 px-3 py-1 rounded-full">
      <XCircle size={12} /> BAHAYA
    </span>
  )
  if (level === 'warning') return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium bg-amber-100 text-amber-700 px-3 py-1 rounded-full">
      <AlertTriangle size={12} /> Waspada
    </span>
  )
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium bg-green-100 text-green-700 px-3 py-1 rounded-full">
      <CheckCircle size={12} /> Aman
    </span>
  )
}

// ── Halaman utama ──────────────────────────────────────────
export default function DashboardPage() {
  const [sensor, setSensor] = useState<SensorData | null>(null)
  const [chartData, setChartData] = useState<any[]>([])
  const [alerts, setAlerts] = useState<AlertLog[]>([])
  const [buzzerOn, setBuzzerOn] = useState(false)
  const [connected, setConnected] = useState(false)
  const lastStatus = useRef<StatusLevel>('normal')
  const lastDataTime = useRef<number>(0)

  // Subscribe sensor data dari Firebase
  useEffect(() => {
    const unsub = subscribeSensor(DEVICE_ID, (data) => {
      if (!data) return
      setConnected(true)
      lastDataTime.current = Date.now()
      setSensor(data)

      // Update grafik
      setChartData(prev => {
        const newPt = {
          time: formatTime(data.timestamp || Date.now()),
          suhu: Math.round(data.suhu * 10) / 10,
          gas: Math.round(data.gas),
        }
        const updated = [...prev, newPt]
        return updated.slice(-CHART_MAX)
      })

      // Deteksi perubahan status dan push alert otomatis
      const currentStatus = getStatus(data)
      if (currentStatus !== lastStatus.current) {
        lastStatus.current = currentStatus
        const msg = currentStatus === 'danger'
          ? `BAHAYA! Suhu ${data.suhu.toFixed(1)}°C, Gas ${data.gas} ppm${data.api ? ', Api terdeteksi!' : ''}`
          : currentStatus === 'warning'
          ? `Waspada: Suhu ${data.suhu.toFixed(1)}°C, Gas ${data.gas} ppm`
          : 'Status kembali normal'
        pushAlert(DEVICE_ID, { type: currentStatus, message: msg, timestamp: Date.now() })

        // Auto-aktifkan buzzer saat bahaya
        if (currentStatus === 'danger') {
          setBuzzerOn(true)
          setDeviceControl(DEVICE_ID, { buzzerOn: true, relayOn: false })
        }
      }
    })
    return () => unsub()
  }, [])

  // Subscribe log alert
  useEffect(() => {
    const unsub = subscribeAlerts(DEVICE_ID, setAlerts)
    return () => unsub()
  }, [])

  // Deteksi disconnect (tidak ada data > 30 detik)
  useEffect(() => {
    const interval = setInterval(() => {
      if (lastDataTime.current > 0 && Date.now() - lastDataTime.current > 30000) {
        setConnected(false)
      }
    }, 5000)
    return () => clearInterval(interval)
  }, [])

  // Toggle buzzer manual
  async function toggleBuzzer() {
    const next = !buzzerOn
    setBuzzerOn(next)
    await setDeviceControl(DEVICE_ID, { buzzerOn: next, relayOn: false })
    await pushAlert(DEVICE_ID, {
      type: 'normal',
      message: `Buzzer ${next ? 'diaktifkan' : 'dimatikan'} manual dari dashboard`,
      timestamp: Date.now()
    })
  }

  const status = sensor ? getStatus(sensor) : 'normal'

  return (
    <div className="space-y-4">

      {/* Header status */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-base font-medium text-gray-900">Monitoring Sensor</h1>
          <p className="text-xs text-gray-400 mt-0.5">Device: {DEVICE_ID}</p>
        </div>
        <div className="flex items-center gap-2">
          {!connected && (
            <span className="text-xs text-red-500 bg-red-50 px-2 py-1 rounded-full">
              Tidak terhubung
            </span>
          )}
          <StatusBadge level={status} />
        </div>
      </div>

      {/* Kartu sensor */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <SensorCard
          icon={<Thermometer size={14} />}
          label="Suhu (DHT22)"
          value={sensor ? sensor.suhu.toFixed(1) : '--'}
          unit="°C"
          status={!sensor ? undefined : sensor.suhu > 50 ? 'danger' : sensor.suhu > 35 ? 'warn' : 'ok'}
        />
        <SensorCard
          icon={<Wind size={14} />}
          label="Gas MQ-2"
          value={sensor ? Math.round(sensor.gas) : '--'}
          unit="ppm"
          status={!sensor ? undefined : sensor.gas > 500 ? 'danger' : sensor.gas > 200 ? 'warn' : 'ok'}
        />
        <SensorCard
          icon={<Flame size={14} />}
          label="Flame sensor"
          value={sensor ? (sensor.api ? 'Terdeteksi' : 'Aman') : '--'}
          status={!sensor ? undefined : sensor.api ? 'danger' : 'ok'}
        />
        <SensorCard
          icon={buzzerOn ? <Bell size={14} /> : <BellOff size={14} />}
          label="Buzzer"
          value={buzzerOn ? 'Aktif' : 'Mati'}
          status={buzzerOn ? 'danger' : 'ok'}
        />
      </div>

      {/* Grafik + log */}
      <div className="grid md:grid-cols-3 gap-4">

        {/* Grafik real-time */}
        <div className="md:col-span-2 bg-white rounded-xl border border-gray-200 p-4">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-medium text-gray-700">Grafik sensor real-time</h2>
            <div className="flex items-center gap-3 text-xs text-gray-400">
              <span className="flex items-center gap-1">
                <span className="w-4 h-0.5 bg-red-400 inline-block"></span> Suhu (°C)
              </span>
              <span className="flex items-center gap-1">
                <span className="w-4 h-0.5 bg-blue-400 inline-block border-dashed"></span> Gas (/10 ppm)
              </span>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={chartData} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="time" tick={{ fontSize: 10 }} interval="preserveStartEnd" />
              <YAxis tick={{ fontSize: 10 }} />
              <Tooltip
                contentStyle={{ fontSize: 12, borderRadius: 8, border: '0.5px solid #e5e5e5' }}
              />
              <Line
                type="monotone" dataKey="suhu"
                stroke="#E24B4A" strokeWidth={1.5}
                dot={false} name="Suhu (°C)"
              />
              <Line
                type="monotone" dataKey="gas"
                stroke="#378ADD" strokeWidth={1.5}
                strokeDasharray="4 3"
                dot={false} name="Gas (/10 ppm)"
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Panel kanan: kontrol + log */}
        <div className="space-y-4">

          {/* Kontrol */}
          <div className="bg-white rounded-xl border border-gray-200 p-4">
            <h2 className="text-sm font-medium text-gray-700 mb-3">Kontrol perangkat</h2>
            <button
              onClick={toggleBuzzer}
              className={`w-full flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                buzzerOn
                  ? 'bg-red-500 text-white hover:bg-red-600'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {buzzerOn ? <Bell size={16} /> : <BellOff size={16} />}
              {buzzerOn ? 'Matikan buzzer' : 'Aktifkan buzzer'}
            </button>
          </div>

          {/* Log kejadian */}
          <div className="bg-white rounded-xl border border-gray-200 p-4 flex-1">
            <h2 className="text-sm font-medium text-gray-700 mb-3">Log kejadian</h2>
            {alerts.length === 0 ? (
              <p className="text-xs text-gray-400 text-center py-4">Belum ada log</p>
            ) : (
              <div className="space-y-2">
                {alerts.slice(0, 8).map((a) => (
                  <div key={a.id} className="flex gap-2 items-start">
                    <span className={`mt-1 flex-shrink-0 w-2 h-2 rounded-full ${
                      a.type === 'danger' ? 'bg-red-500'
                      : a.type === 'warning' ? 'bg-amber-500'
                      : 'bg-green-500'
                    }`} />
                    <div>
                      <p className="text-xs text-gray-700 leading-snug">{a.message}</p>
                      <p className="text-xs text-gray-400 mt-0.5 flex items-center gap-1">
                        <Clock size={10} />
                        {formatTime(a.timestamp)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

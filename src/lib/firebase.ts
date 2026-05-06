// src/lib/firebase.ts
// Ganti dengan credentials Firebase project kamu
// Buat di: https://console.firebase.google.com

import { initializeApp, getApps } from 'firebase/app'
import { getDatabase, ref, onValue, set, push, serverTimestamp } from 'firebase/database'
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } from 'firebase/auth'

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  databaseURL: process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
}

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0]
const db = getDatabase(app)
const auth = getAuth(app)

// ============================================================
// TIPE DATA
// ============================================================

export interface SensorData {
  suhu: number       // °C dari DHT22
  gas: number        // ppm dari MQ-2
  api: boolean       // true/false dari flame sensor
  timestamp: number  // unix ms
}

export interface AlertLog {
  id?: string
  type: 'danger' | 'warning' | 'normal'
  message: string
  timestamp: number
}

export interface DeviceControl {
  buzzerOn: boolean
  relayOn: boolean
}

// ============================================================
// REALTIME SENSOR — subscribe data dari ESP32
// ============================================================

export function subscribeSensor(
  deviceId: string,
  callback: (data: SensorData | null) => void
) {
  const sensorRef = ref(db, `devices/${deviceId}/sensor`)
  return onValue(sensorRef, (snap) => {
    callback(snap.exists() ? snap.val() as SensorData : null)
  })
}

// ============================================================
// KONTROL DEVICE — kirim perintah ke ESP32
// ============================================================

export async function setDeviceControl(
  deviceId: string,
  control: Partial<DeviceControl>
) {
  const ctrlRef = ref(db, `devices/${deviceId}/control`)
  await set(ctrlRef, control)
}

// ============================================================
// LOG KEJADIAN — simpan riwayat alert
// ============================================================

export async function pushAlert(deviceId: string, alert: Omit<AlertLog, 'id'>) {
  const alertsRef = ref(db, `devices/${deviceId}/alerts`)
  await push(alertsRef, { ...alert, timestamp: Date.now() })
}

export function subscribeAlerts(
  deviceId: string,
  callback: (alerts: AlertLog[]) => void
) {
  const alertsRef = ref(db, `devices/${deviceId}/alerts`)
  return onValue(alertsRef, (snap) => {
    if (!snap.exists()) { callback([]); return }
    const raw = snap.val() as Record<string, AlertLog>
    const list = Object.entries(raw)
      .map(([id, v]) => ({ ...v, id }))
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, 50)
    callback(list)
  })
}

// ============================================================
// AUTH
// ============================================================

export async function login(email: string, password: string) {
  return signInWithEmailAndPassword(auth, email, password)
}

export async function logout() {
  return signOut(auth)
}

export function subscribeAuth(callback: (user: any) => void) {
  return onAuthStateChanged(auth, callback)
}

export { db, auth }

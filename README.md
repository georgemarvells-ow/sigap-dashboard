# SIGAP Dashboard — Next.js + Firebase

Sistem monitoring kebakaran berbasis IoT untuk project PKKM FTI ITERA 2026.

## Stack
- **Next.js 14** (App Router) — frontend
- **Firebase Realtime Database** — data sensor real-time dari ESP32
- **Firebase Authentication** — login dashboard
- **Recharts** — grafik sensor
- **Tailwind CSS** — styling
- **Vercel** — hosting + PWA

---

## Setup Firebase

1. Buka [console.firebase.google.com](https://console.firebase.google.com)
2. Buat project baru (misal: `sigap-monitoring`)
3. Aktifkan **Realtime Database** (mode test dulu, nanti atur rules)
4. Aktifkan **Authentication** → Email/Password
5. Buat user di Authentication → Users → Add user
6. Pergi ke **Project Settings** → Your apps → Web → copy config

---

## Setup Lokal

```bash
# 1. Clone / ekstrak project
cd sigap-dashboard

# 2. Install dependencies
npm install

# 3. Buat file environment
cp .env.example .env.local
# Isi .env.local dengan credentials Firebase kamu

# 4. Jalankan dev server
npm run dev
# Buka http://localhost:3000
```

---

## Deploy ke Vercel

```bash
# Install Vercel CLI (sekali saja)
npm install -g vercel

# Deploy
vercel

# Atau: push ke GitHub → import di vercel.com → otomatis
```

Setelah deploy, atur **Environment Variables** di Vercel:
- Settings → Environment Variables
- Tambahkan semua isi `.env.example` dengan nilai aslinya

---

## Struktur Firebase Realtime Database

ESP32 harus menulis ke path berikut:

```
devices/
  sigap-unit-01/
    sensor/
      suhu: 28.5          ← float, °C dari DHT22
      gas: 120            ← integer, ppm dari MQ-2
      api: false          ← boolean, dari flame sensor
      timestamp: 1700000000000  ← unix ms
    control/
      buzzerOn: false     ← dashboard → ESP32
      relayOn: false
    alerts/
      -abc123/
        type: "danger"
        message: "..."
        timestamp: ...
```

### Contoh kode ESP32 (Arduino / PlatformIO)

```cpp
#include <WiFi.h>
#include <Firebase_ESP_Client.h>

#define WIFI_SSID "nama-wifi"
#define WIFI_PASSWORD "password-wifi"
#define FIREBASE_URL "https://project-id-rtdb.asia-southeast1.firebasedatabase.app"
#define FIREBASE_SECRET "database-secret-key"
#define DEVICE_ID "sigap-unit-01"

FirebaseData fbdo;
FirebaseAuth auth;
FirebaseConfig config;

void sendSensorData(float suhu, int gas, bool api) {
  String path = "/devices/" + String(DEVICE_ID) + "/sensor";
  FirebaseJson json;
  json.set("suhu", suhu);
  json.set("gas", gas);
  json.set("api", api);
  json.set("timestamp/.sv", "timestamp");
  Firebase.RTDB.setJSON(&fbdo, path.c_str(), &json);
}

void readControl() {
  String path = "/devices/" + String(DEVICE_ID) + "/control";
  if (Firebase.RTDB.getJSON(&fbdo, path.c_str())) {
    FirebaseJson &json = fbdo.jsonObject();
    FirebaseJsonData result;
    json.get(result, "buzzerOn");
    bool buzzerOn = result.boolValue;
    digitalWrite(BUZZER_PIN, buzzerOn ? HIGH : LOW);
  }
}

void loop() {
  float suhu = dht.readTemperature();
  int gas = analogRead(MQ2_PIN);
  bool api = digitalRead(FLAME_PIN) == LOW;

  sendSensorData(suhu, gas, api);
  readControl();
  delay(2000); // kirim setiap 2 detik
}
```

---

## Firebase Security Rules

Setelah testing, atur rules di Realtime Database:

```json
{
  "rules": {
    "devices": {
      "$deviceId": {
        "sensor": { ".read": "auth != null", ".write": true },
        "control": { ".read": true, ".write": "auth != null" },
        "alerts": { ".read": "auth != null", ".write": "auth != null" }
      }
    }
  }
}
```

---

## Fitur Dashboard

- [x] Login dengan Firebase Auth
- [x] Grafik sensor real-time (suhu + gas)
- [x] Kartu status 4 sensor
- [x] Auto-deteksi bahaya + push log otomatis
- [x] Toggle buzzer dari web
- [x] Log kejadian dengan timestamp
- [x] PWA (bisa install di HP)
- [x] Responsive mobile

## Roadmap
- [ ] Notifikasi push ke HP (Firebase Cloud Messaging)
- [ ] Halaman riwayat lengkap dengan filter tanggal
- [ ] Multi-device support
- [ ] Export log ke CSV

# Technical Requirements Document (TRD)

## 1. Spesifikasi Lingkungan Sistem
* **Sistem Operasi:** Windows 10/11, macOS, atau Linux.
* **Runtime Backend:** Node.js v20.x LTS & npm v10.x.
* **Database Server:** MariaDB 10.4.32+ atau MySQL 8.0+ (via XAMPP / Laragon / Docker).
* **Browser Target:** Google Chrome, Microsoft Edge, atau Firefox versi terbaru (mendukung WebGL & CSS Backdrop Filter untuk efek Material You).

## 2. Daftar Dependensi Paket

### Backend (`backend/package.json`)
```json
{
  "name": "rs-backend",
  "version": "1.0.0",
  "main": "server.js",
  "dependencies": {
    "cors": "^2.8.5",
    "dotenv": "^16.4.5",
    "express": "^4.19.2",
    "helmet": "^7.1.0",
    "jsonwebtoken": "^9.0.2",
    "mysql2": "^3.11.0"
  },
  "devDependencies": {
    "nodemon": "^3.1.4"
  }
}
```

### Frontend (`frontend/package.json`)
```json
{
  "name": "rs-frontend",
  "version": "1.0.0",
  "dependencies": {
    "axios": "^1.7.7",
    "framer-motion": "^11.5.4",
    "gsap": "^3.12.5",
    "lenis": "^1.1.13",
    "lucide-react": "^0.441.0",
    "react": "^18.3.1",
    "react-dom": "^18.3.1",
    "react-router-dom": "^6.26.2"
  },
  "devDependencies": {
    "@vitejs/plugin-react": "^4.3.1",
    "autoprefixer": "^10.4.20",
    "postcss": "^8.4.47",
    "tailwindcss": "^3.4.11",
    "vite": "^5.4.6"
  }
}
```

## 3. Konfigurasi Database Connection Pool
Koneksi MySQL dioptimalkan dengan pool berukuran 10 koneksi konkuren dan dukungan `decimalNumbers: true` agar kolom bertipe `DECIMAL(12,2)` (seperti `harga`, `tarif_per_hari`, dan `total_biaya`) otomatis dikonversi menjadi tipe `Number` di JavaScript.
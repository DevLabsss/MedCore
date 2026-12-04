# System Architecture (`architecture.md`)

## 1. Diagram Arsitektur Sistem
```text
+-------------------------------------------------------------------+
|                     FRONTEND (React 19 + Vite)                    |
|  - Tailwind CSS (Midnight Black, Electric Blue, Orange)           |
|  - GSAP (Parallax) + Lenis (Smooth Scroll) + Framer Motion        |
|  - Axios HTTP Client + JWT Auth Context                           |
+---------------------------------+---------------------------------+
                                  | REST API (JSON over HTTP)
                                  v
+-------------------------------------------------------------------+
|                   BACKEND (Node.js + Express.js)                  |
|  - Route Layer (/api/auth, /api/kunjungan, /api/resep, dll.)      |
|  - Auth & RBAC Middleware (JWT Verification + Role Guard)         |
|  - Controller & Service Layer (Error Translator SQLSTATE 45000)   |
|  - mysql2/promise Connection Pool                                 |
+---------------------------------+---------------------------------+
                                  | TCP/IP Port 3306 (Prepared Stmt)
                                  v
+-------------------------------------------------------------------+
|                 DATABASE (MariaDB / MySQL 10.4+)                  |
|  - Database: db_rumah_sakit                                       |
|  - 12 Relational Tables + Foreign Key Constraints                 |
|  - View: v_laporan_kunjungan                                      |
|  - Triggers: trg_kurangi_stok, trg_kembalikan_stok                |
+-------------------------------------------------------------------+
```

## 2. Struktur Direktori Proyek
```text
sistem-rumah-sakit/
├── docs/                       # Seluruh dokumentasi teknis (.md)
├── backend/
│   ├── config/
│   │   └── db.js               # Konfigurasi mysql2/promise pool
│   ├── middleware/
│   │   └── authMiddleware.js   # Verifikasi JWT & pembatasan Role
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── dashboardRoutes.js
│   │   ├── pasienRoutes.js
│   │   ├── dokterRoutes.js
│   │   ├── kunjunganRoutes.js
│   │   ├── rekamMedisRoutes.js
│   │   ├── rawatInapRoutes.js
│   │   ├── resepRoutes.js
│   │   └── pembayaranRoutes.js
│   ├── .env
│   ├── package.json
│   └── server.js
└── frontend/
    ├── src/
    │   ├── components/         # Komponen Material You (Card, Modal, Badge)
    │   ├── context/            # AuthContext (User & Role state)
    │   ├── layouts/            # DashboardLayout & ParallaxLandingLayout
    │   ├── pages/              # Halaman per modul (Login, Dashboard, Apotek, dll.)
    │   ├── services/           # Konfigurasi Axios & API calls
    │   ├── App.jsx
    │   └── main.jsx
    ├── tailwind.config.js
    └── package.json
```

## 3. Prinsip Pemisahan Tanggung Jawab (*Separation of Concerns*)
* **Database-First Business Rules:** Validasi stok obat (`trg_kurangi_stok`) dan penggabungan laporan lintas 5 tabel (`v_laporan_kunjungan`) dipertahankan di sisi RDBMS sebagai bukti penerapan materi Basis Data II.
* **Stateless API Backend:** Express tidak menyimpan sesi di memori server melainkan mengandalkan JWT yang dikirim melalui header `Authorization: Bearer <token>`.
# MedCore — Sistem Informasi Manajemen Rumah Sakit

**MedCore** adalah aplikasi web Sistem Informasi Manajemen Rumah Sakit (SIMRS) untuk mengelola operasional klinis, rekam medis elektronik, farmasi, rawat inap, kasir pembayaran, serta pencetakan dokumen resmi rumah sakit dalam satu sistem terintegrasi.

---

## Fitur Utama

1. **Dashboard operasional** — Ringkasan rawat jalan aktif, okupansi tempat tidur rawat inap, total kunjungan, pasien terdaftar, distribusi kunjungan per poliklinik, status tagihan, dan pemantauan stok apotek.
2. **Data pasien & profil pasien** — Registrasi pasien baru, penomoran Rekam Medis (`No. RM`), validasi NIK 16 digit, peringatan alergi, status aktif/nonaktif, dan riwayat medis terintegrasi per pasien.
3. **Pendaftaran poli** — Pendaftaran kunjungan Rawat Jalan, IGD, dan pengantar Rawat Inap beserta nomor registrasi dan nomor antrian otomatis per poliklinik.
4. **Antrian & jadwal dokter** — Papan antrian rawat jalan per poliklinik (panggil berikutnya, periksa, terlewat, selesai) serta pengelolaan jadwal praktik dokter.
5. **Rekam medis (EMR)** — Input pemeriksaan klinis (tanda vital, diagnosa, tindakan, catatan), resep obat terintegrasi, adendum terkunci dengan alasan, dan riwayat revisi.
6. **Rawat inap** — Pemantauan okupansi kamar/bed per kelas, admisi check-in, perhitungan tarif hari rawat, dan proses checkout/pemulangan pasien.
7. **Apotek & inventori** — Pelayanan resep pasien, penyerahan obat, retur item, master obat, stok opname/penyesuaian stok, pemantauan kedaluwarsa, dan kartu riwayat mutasi stok.
8. **Kasir & pembayaran** — Perhitungan tagihan terpusat (konsultasi, tindakan medis, farmasi, rawat inap), pembayaran penuh/termin/kembalian tunai, refund/void, dan riwayat transaksi.
9. **Dokumen & cetak** — Penerbitan dan pratinjau cetak hitam-putih (A4, struk kwitansi 80mm, kartu pasien, label RM, surat sakit, surat sehat, surat rujukan, resume medis, pengantar lab/radiologi).
10. **Laporan & analitik** — 9 kategori laporan operasional dengan filter tanggal/poli/dokter/pencarian, ringkasan metrik, cetak PDF, dan ekspor CSV (Excel).
11. **Administrasi sistem** — Pengelolaan akun pengguna & staf, matriks hak akses peran, master dokter/poliklinik/ruangan/tarif, profil rumah sakit & kop dokumen, log aktivitas, dan unduh cadangan data SQL.

---

## Teknologi

- **Frontend:** React 19, Vite, Tailwind CSS v4, Axios, Lucide React, font IBM Plex Sans.
- **Backend:** Node.js, Express 5, MySQL (`mysql2`), JWT (`jsonwebtoken`), Helmet, CORS, Dotenv.
- **Database:** MySQL / MariaDB (`db_rumah_sakit.sql`).

---

## Struktur Direktori

```text
MedCore/
├── backend/                 # REST API Express & konfigurasi database MySQL
│   ├── config/              # Koneksi pool MySQL dan migrasi skema otomatis
│   ├── middleware/          # Autentikasi JWT, RBAC, dan sanitasi input
│   ├── routes/              # Endpoint per modul (auth, pasien, farmasi, kasir, dll.)
│   ├── utils/               # Helper audit log, formatter, dll.
│   └── server.js            # Entry point server API (default port 5001)
├── frontend/                # Aplikasi web React + Vite
│   ├── public/              # Aset statis & favicon MedCore
│   ├── src/
│   │   ├── components/      # AppShell, DocumentRenderer, dan komponen UI bersama
│   │   ├── pages/           # 13 halaman modul aplikasi
│   │   ├── services/        # Konfigurasi Axios API client
│   │   └── utils/           # Formatter tanggal, usia, Rupiah, dan ekspor CSV
│   └── index.html
├── docs/                    # Dokumentasi arsitektur, ERD/API, PRD, dan spesifikasi
└── db_rumah_sakit.sql       # Dump skema & data awal database MySQL
```

---

## Prasyarat

- Node.js versi 18 atau lebih baru
- MySQL / MariaDB server (lokal atau XAMPP/Laragon)

---

## Cara Menjalankan Proyek

### 1. Siapkan Database MySQL

1. Buat database baru di MySQL bernama `db_rumah_sakit` (atau sesuai konfigurasi `.env`).
2. Impor file `db_rumah_sakit.sql` ke database tersebut:
   ```bash
   mysql -u root -p db_rumah_sakit < db_rumah_sakit.sql
   ```

### 2. Jalankan Backend

1. Masuk ke folder `backend`:
   ```bash
   cd backend
   ```
2. Install dependensi:
   ```bash
   npm install
   ```
3. Salin file contoh konfigurasi `.env.example` menjadi `.env` dan sesuaikan dengan koneksi MySQL lokal:
   ```bash
   cp .env.example .env
   ```
   Isi variabel pada `backend/.env`:
   ```env
   PORT=5001
   DB_HOST=127.0.0.1
   DB_USER=root
   DB_PASSWORD=
   DB_NAME=db_rumah_sakit
   JWT_SECRET=ganti_dengan_secret_yang_aman
   ```
4. Jalankan server backend:
   ```bash
   npm run dev
   ```
   Atau tanpa nodemon:
   ```bash
   node server.js
   ```
   Backend berjalan di `http://localhost:5001` (endpoint cek kesehatan: `GET /api/health`).

### 3. Jalankan Frontend

1. Buka terminal baru, masuk ke folder `frontend`:
   ```bash
   cd frontend
   ```
2. Install dependensi:
   ```bash
   npm install
   ```
3. Jalankan server pengembangan Vite:
   ```bash
   npm run dev
   ```
4. Buka browser dan akses:
   `http://localhost:5173`

Untuk build produksi frontend:
```bash
cd frontend && npm run build
```

---

## Akun Pengujian (Lingkungan Pengembangan)

| Peran | Username | Kata Sandi |
| --- | --- | --- |
| Administrator | `admin` | `admin123` |
| Administrator | `widi_admin` | `widi123` |
| Dokter | `dr_andi` | `dokter123` |
| Perawat | `perawat1` | `perawat123` |
| Apoteker | `apt1` | `apoteker123` |
| Kasir | `kasir1` | `kasir123` |

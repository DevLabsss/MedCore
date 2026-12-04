# Implementation Plan (`implementation-plan.md`)

Rencana pengerjaan terstruktur dalam **5 Fase** agar mudah dibagi rata ke seluruh anggota kelompok.

## Fase 1: Persiapan Database & Fondasi Backend
* **Target:** Database aktif dan server Express dapat berkomunikasi dengan MySQL.
* **Tugas:**
  1. Import file `db_rumah_sakit.sql` ke MySQL/MariaDB lokal.
  2. Inisialisasi folder `backend/`, instal dependensi (`express`, `mysql2`, `cors`, `dotenv`, `jsonwebtoken`, `helmet`).
  3. Buat `config/db.js` dan verifikasi koneksi pool.
  4. Implementasikan `routes/authRoutes.js` (login SHA-256 + JWT) dan `middleware/authMiddleware.js`.

## Fase 2: Pengembangan Seluruh Endpoint REST API
* **Target:** Seluruh fitur CRUD dan integrasi *View* serta *Trigger* siap diuji via Postman/Thunder Client.
* **Tugas:**
  1. Buat `pasienRoutes.js` dan `dokterRoutes.js` (termasuk `JOIN` jadwal dokter & poliklinik).
  2. Buat `kunjunganRoutes.js` yang membaca `v_laporan_kunjungan` serta update status kunjungan.
  3. Buat `rekamMedisRoutes.js` dan `rawatInapRoutes.js`.
  4. Buat `resepRoutes.js` lengkap dengan penangkapan error `SQLSTATE '45000'` dari trigger stok obat.
  5. Buat `pembayaranRoutes.js` untuk kasir.

## Fase 3: Setup Frontend & Penerapan Design System
* **Target:** Proyek React + Vite terkonfigurasi dengan tema *Midnight Black*, *Electric Blue*, dan *Orange*.
* **Tugas:**
  1. Inisialisasi proyek dengan `npm create vite@latest frontend -- --template react`.
  2. Instal `tailwindcss`, `axios`, `react-router-dom`, `lucide-react`, `gsap`, `lenis`, `framer-motion`.
  3. Konfigurasi token warna di `tailwind.config.js` dan import font `Plus Jakarta Sans` serta `JetBrains Mono`.
  4. Bangun komponen dasar *Material You* (`MaterialCard`, `PillButton`, `StatusBadge`, `ModalDialog`).

## Fase 4: Integrasi Halaman & Motion Stack (GSAP + Lenis + Motion)
* **Target:** Seluruh halaman aplikasi terhubung ke API backend dan memiliki interaksi visual yang halus.
* **Tugas:**
  1. Buat **Landing & Login Page** dengan *Lenis smooth scroll* dan *GSAP ScrollTrigger Parallax*.
  2. Bangun `DashboardLayout` dengan navigasi dinamis berdasarkan `role` user.
  3. Implementasikan halaman operasional: **Dashboard Overview**, **Data Pasien**, **Kunjungan & Poli**, **Rekam Medis**, **Rawat Inap**, **Apotek & Simulasi Trigger**, dan **Kasir Pembayaran**.

## Fase 5: Pengujian End-to-End & Persiapan Presentasi
* **Target:** Aplikasi bebas bug dan siap didemokan di depan dosen pengampu Basis Data II.
* **Tugas:**
  1. Jalankan seluruh skenario pengujian pada `testing-guide.md` (`TC-01` s/d `TC-07`).
  2. Siapkan alur skenario demo langsung: *Daftar Pasien → Periksa Dokter → Input Resep hingga Trigger Stok Muncul → Pelunasan di Kasir*.
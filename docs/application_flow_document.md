# Application Flow Document (`app-flow-document.md`)

## 1. Alur Autentikasi & Navigasi Awal
```mermaid
flowchart TD
    A[Pengguna Buka Portal Web] --> B[Landing Page Parallax + Lenis]
    B --> C[Klik Login / Isi Form Portal]
    C --> D{Validasi POST /api/auth/login}
    D -- Gagal --> E[Tampilkan Alert Orange: Kredensial Salah]
    D -- Sukses --> F[Simpan JWT & Data User di AuthContext]
    F --> G{Cek Role User}
    G -- admin --> H[Workspace Admin: Master, Pasien, Kunjungan, Laporan]
    G -- dokter --> I[Workspace Dokter: Antrean Poli, Rekam Medis, Resep]
    G -- apoteker --> J[Workspace Apoteker: Resep Masuk, Detail Obat, Stok]
    G -- kasir --> K[Workspace Kasir: Tagihan Kunjungan, Pelunasan]
```

## 2. Alur Layanan Klinis & Transaksi End-to-End
1. **Tahap 1 — Registrasi (Admin):**
   * Pasien datang → Admin mencari `no_rm` atau `nik` di modul **Pasien**. Jika pasien baru, Admin mengisi form registrasi pasien.
   * Admin membuat tiket pada modul **Kunjungan** (memilih Pasien, Dokter, Jenis Kunjungan: `Rawat Jalan` / `Rawat Inap` / `IGD`, dan Keluhan). Status awal otomatis `'Menunggu'`.
2. **Tahap 2 — Pemeriksaan Medis (Dokter):**
   * Dokter melihat daftar pasien dengan status `'Menunggu'` lalu mengubah status menjadi `'Diperiksa'`.
   * Dokter mengisi form **Rekam Medis** (`diagnosa`, `tindakan`, `catatan`).
   * *Opsional A:* Jika pasien butuh obat, Dokter membuat header **Resep** untuk kunjungan tersebut.
   * *Opsional B:* Jika `jenis_kunjungan` adalah `'Rawat Inap'`, pasien dialokasikan ke **Ruangan** yang tersedia pada tabel `rawat_inap`.
   * Dokter mengubah status kunjungan menjadi `'Selesai'`.
3. **Tahap 3 — Penebusan Obat di Farmasi (Apoteker):**
   * Apoteker membuka **Resep** aktif dan menambahkan daftar obat ke `detail_resep`.
   * Database menjalankan trigger `trg_kurangi_stok`. Jika stok mencukupi, stok di tabel `obat` langsung berkurang. Jika tidak, muncul peringatan warna **Orange**.
4. **Tahap 4 — Penyelesaian Tagihan (Kasir):**
   * Kasir memilih kunjungan yang telah selesai, memverifikasi total biaya (jasa dokter + obat + tarif ruangan rawat inap), memilih metode bayar (`Tunai`, `Transfer`, `Debit`, `BPJS`, `Asuransi`), dan mengonfirmasi pembayaran menjadi `'Lunas'`.
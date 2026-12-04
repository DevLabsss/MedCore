# Testing Guide (`testing-guide.md`)

Panduan pengujian fungsional dan integritas database sebelum presentasi proyek Basis Data II.

## 1. Akun Pengujian (Seed Data)
Gunakan akun yang sudah tersedia pada tabel `users` di `db_rumah_sakit.sql`:

| Username | Password Asli | Role | Tujuan Pengujian |
| :--- | :--- | :--- | :--- |
| `admin` | `admin123` | `admin` | Akses penuh seluruh master data & pendaftaran kunjungan. |
| `dr_andi` | `dokter123` *(sesuai hash)* | `dokter` | Input rekam medis & pembuatan resep dokter. |
| `feby_apoteker` | *(sesuai hash SHA-256)* | `apoteker` | Pengujian trigger pengurangan & pengembalian stok obat. |
| `alit_kasir` | *(sesuai hash SHA-256)* | `kasir` | Pengujian transaksi pembayaran kunjungan. |

*(Catatan: Jika lupa teks asli password hash tertentu pada database dump, kelompok dapat menambahkan 1 user uji baru melalui SQL `INSERT INTO users ... VALUES (..., SHA2('123456', 256), ...)`).*

---

## 2. Daftar Test Case Wajib

| ID | Skenario Pengujian | Langkah Eksekusi | Hasil yang Diharapkan |
| :--- | :--- | :--- | :--- |
| **TC-01** | **Tampilan Database View** | Buka menu Laporan Kunjungan (`GET /api/kunjungan/laporan`). | Menampilkan 18 data kunjungan gabungan dari 5 tabel melalui `v_laporan_kunjungan`. |
| **TC-02** | **Trigger Kurangi Stok (Sukses)** | Pada menu Apotek, tambahkan `2` unit `Paracetamol 500mg` (stok awal `198`) ke `id_resep = 1`. | Data tersimpan di `detail_resep`, notifikasi sukses muncul, stok obat otomatis menjadi `196`. |
| **TC-03** | **Trigger Kurangi Stok (Gagal / Stok Kurang)** | Tambahkan `500` unit `Paracetamol 500mg` ke `id_resep = 1`. | MySQL memicu `SIGNAL SQLSTATE '45000'`, backend mengembalikan HTTP 400, UI menampilkan alert **Orange**: `"Stok obat tidak mencukupi!"`. |
| **TC-04** | **Trigger Kembalikan Stok** | Hapus item `detail_resep` yang baru ditambahkan pada TC-02. | Trigger `trg_kembalikan_stok` berjalan, stok `Paracetamol 500mg` kembali menjadi `198`. |
| **TC-05** | **Kendala Unique Rekam Medis** | Coba simpan `rekam_medis` baru untuk `id_kunjungan = 1` (yang sudah punya rekam medis). | Database menolak duplikasi (`UNIQUE KEY id_kunjungan`) dan UI menampilkan pesan bahwa rekam medis kunjungan ini sudah ada. |
| **TC-06** | **Referential Integrity (`RESTRICT`)** | Coba hapus pasien `Ahmad Fauzi` (`id_pasien = 1`) yang memiliki riwayat kunjungan. | Operasi ditolak oleh Foreign Key constraint dengan pesan error yang ramah pengguna. |
| **TC-07** | **Uji Animasi & Responsivitas** | Scroll halaman Landing dari atas ke bawah, lalu navigasi antar-menu dashboard. | Lenis smooth scroll aktif, layer Parallax bergerak halus, tidak ada overflow horizontal. |
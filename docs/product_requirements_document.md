# Product Requirements Document (PRD)
**Proyek:** Sistem Informasi Manajemen Rumah Sakit (`db_rumah_sakit`)  
**Mata Kuliah:** Basis Data II  
**Stack Teknologi:** MySQL/MariaDB, Node.js + Express.js, React + Vite + Tailwind CSS  

---

## 1. Ringkasan Produk
Aplikasi web *full-stack* untuk mendigitalisasi operasional inti rumah sakit—mulai dari pendaftaran pasien, antrean poliklinik, pencatatan rekam medis & jadwal dokter, manajemen stok apotek otomatis berbasis *database trigger*, administrasi rawat inap, hingga kasir pembayaran terpadu.

## 2. Target Pengguna & Hak Akses (RBAC)
Berdasarkan kolom `role` pada tabel `users`:

| Role | Contoh Akun | Hak Akses & Tanggung Jawab Utama |
| :--- | :--- | :--- |
| **`admin`** | `admin`, `widi_admin` | Mengelola data master (Poliklinik, Dokter, Jadwal Dokter, Ruangan, Obat, User), registrasi pasien & kunjungan, serta memantau seluruh laporan. |
| **`dokter`** | `dr_andi` | Melihat daftar antrean kunjungan pasien pada polinya, menginput Rekam Medis (`diagnosa`, `tindakan`, `catatan`), merujuk rawat inap, serta menerbitkan Resep. |
| **`apoteker`** | `apt1`, `feby_apoteker` | Memproses resep dari dokter, menginput item obat ke `detail_resep` (memicu pengurangan stok otomatis), serta memantau stok obat. |
| **`kasir`** | `kasir1`, `alit_kasir` | Menghitung total tagihan kunjungan (tindakan, obat, kamar rawat inap) dan memproses pelunasan (`Tunai`, `Transfer`, `Debit`, `BPJS`, `Asuransi`). |

## 3. Fitur Utama (Core Epics)
* **Epic 1 — Autentikasi & Otorisasi Multi-Role:** Login dengan verifikasi hash SHA-256 sesuai skema `users` yang ada serta proteksi rute frontend/backend berbasis peran.
* **Epic 2 — Registrasi Pasien & Kunjungan:** Manajemen data pasien unik (`no_rm`, `nik`) serta pembuatan tiket kunjungan (`Rawat Jalan`, `Rawat Inap`, `IGD`) dengan status berjenjang (`Menunggu` → `Diperiksa` → `Selesai` / `Batal`).
* **Epic 3 — Layanan Klinis & Rawat Inap:** Pengisian rekam medis 1-to-1 per kunjungan, alokasi ruangan rawat inap (`VIP`, `I`, `II`, `III`) berdasarkan kapasitas, serta pemantauan jadwal dokter.
* **Epic 4 — Farmasi & Integritas Stok Otomatis:** Integrasi langsung dengan database trigger `trg_kurangi_stok` (validasi stok minimal & lempar `SQLSTATE '45000'`) dan `trg_kembalikan_stok` saat item resep dibatalkan.
* **Epic 5 — Kasir & Laporan Eksekutif:** Pembayaran terintegrasi dengan pencatatan petugas kasir (`id_user`) dan tampilan laporan langsung dari Database View `v_laporan_kunjungan`.

## 4. Kriteria Keberhasilan (Success Metrics)
1. Seluruh 12 tabel, 1 *View*, dan 2 *Trigger* pada `db_rumah_sakit.sql` terintegrasi tanpa modifikasi yang merusak skema dasar.
2. Demonstrasi *custom error* MySQL (`Stok obat tidak mencukupi!`) tampil secara elegan di antarmuka pengguna.
3. Transisi halaman, *smooth scrolling*, dan *parallax* berjalan mulus di 60 FPS dengan tema *Midnight Black*, *Electric Blue*, dan *Orange*.
# Software Requirements Specification (SRS)
**Proyek:** Sistem Informasi Manajemen Rumah Sakit (`db_rumah_sakit`)

---

## 1. Kebutuhan Fungsional (Functional Requirements)
* **FR-01 (Validasi Unik Pasien):** Sistem harus memvalidasi keunikan `no_rm` dan `nik` (16 digit) saat pendaftaran pasien baru dan menolak duplikasi dengan pesan yang jelas.
* **FR-02 (Pemetaan Poli & Dokter):** Sistem harus memetakan `id_poli` secara otomatis sesuai `id_dokter` yang dipilih saat pendaftaran kunjungan.
* **FR-03 (Integritas Rekam Medis 1-to-1):** Sistem harus mencegah pembuatan lebih dari satu `rekam_medis` untuk `id_kunjungan` yang sama (kendala `UNIQUE KEY id_kunjungan`).
* **FR-04 (Penanganan Trigger Stok Apotek):** Sistem harus menangkap pesan error MySQL `'Stok obat tidak mencukupi!'` (`SQLSTATE '45000'`) dari trigger `trg_kurangi_stok` dan menampilkannya sebagai notifikasi antarmuka tanpa menyebabkan *server crash*.
* **FR-05 (Pengembalian Stok Otomatis):** Penghapusan baris pada `detail_resep` harus memicu `trg_kembalikan_stok` untuk menambah kembali kolom `stok` pada tabel `obat`.
* **FR-06 (Audit Kasir):** Sistem harus merekam `id_user` kasir yang sedang login pada setiap transaksi tabel `pembayaran`.

## 2. Kebutuhan Non-Fungsional (Non-Functional Requirements)
* **NFR-01 (Performa API & UI):** Waktu respons REST API rata-rata $< 200\text{ ms}$ menggunakan *connection pooling* `mysql2/promise`. Animasi antarmuka berjalan pada 60 FPS menggunakan akselerasi GPU (GSAP & Framer Motion).
* **NFR-02 (Keamanan Data):** Sanitasi 100% parameter query SQL menggunakan *Prepared Statements* (`?` placeholders), pembatasan CORS, dan autentikasi berbasis JWT (*JSON Web Token*) setelah verifikasi hash SHA-256.
* **NFR-03 (Aksesibilitas Visual):** Rasio kontras teks putih/terang di atas latar *Midnight Black* (`#090B10`) harus memenuhi standar WCAG AA ($\ge 4.5:1$).
* **NFR-04 (Portabilitas):** Aplikasi harus dapat dijalankan secara lokal pada lingkungan pengembangan standar (XAMPP/Laragon + Node.js) untuk kebutuhan demo perkuliahan.
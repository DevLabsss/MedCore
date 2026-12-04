# Entity Relationship Diagram (ERD) & API Endpoint List

---

## 1. Entity Relationship Diagram (ERD)
Merepresentasikan 12 tabel fisik, 1 *View* (`v_laporan_kunjungan`), dan 2 *Trigger* dari `db_rumah_sakit.sql`:

```mermaid
erDiagram
    POLIKLINIK ||--o{ DOKTER : "memiliki"
    POLIKLINIK ||--o{ KUNJUNGAN : "tujuan"
    DOKTER ||--o{ JADWAL_DOKTER : "mempunyai"
    DOKTER ||--o{ KUNJUNGAN : "menangani"
    PASIEN ||--o{ KUNJUNGAN : "melakukan"
    KUNJUNGAN ||--o| REKAM_MEDIS : "menghasilkan"
    KUNJUNGAN ||--o{ RAWAT_INAP : "dirujuk_ke"
    RUANGAN ||--o{ RAWAT_INAP : "menempati"
    KUNJUNGAN ||--o{ RESEP : "memiliki"
    RESEP ||--o{ DETAIL_RESEP : "berisi"
    OBAT ||--o{ DETAIL_RESEP : "diresepkan_dalam"
    KUNJUNGAN ||--o{ PEMBAYARAN : "ditagih_pada"
    USERS ||--o{ PEMBAYARAN : "memproses"

    PASIEN {
        int id_pasien PK
        varchar no_rm UK
        char nik UK
        varchar nama_pasien
        date tgl_lahir
        enum jenis_kelamin
        enum gol_darah
        text alamat
        varchar no_hp
        date tgl_daftar
    }
    POLIKLINIK {
        int id_poli PK
        varchar nama_poli
        varchar lokasi
    }
    DOKTER {
        int id_dokter PK
        varchar nama_dokter
        varchar spesialisasi
        varchar no_str UK
        varchar no_hp
        int id_poli FK
    }
    JADWAL_DOKTER {
        int id_jadwal PK
        int id_dokter FK
        enum hari
        time jam_mulai
        time jam_selesai
    }
    KUNJUNGAN {
        int id_kunjungan PK
        int id_pasien FK
        int id_dokter FK
        int id_poli FK
        datetime tgl_kunjungan
        enum jenis_kunjungan
        text keluhan
        enum status
    }
    REKAM_MEDIS {
        int id_rekam PK
        int id_kunjungan FK
        text diagnosa
        text tindakan
        text catatan
    }
    RUANGAN {
        int id_ruangan PK
        varchar nama_ruangan
        enum kelas
        int kapasitas
        decimal tarif_per_hari
    }
    RAWAT_INAP {
        int id_rawat_inap PK
        int id_kunjungan FK
        int id_ruangan FK
        date tgl_masuk
        date tgl_keluar
    }
    RESEP {
        int id_resep PK
        int id_kunjungan FK
        datetime tgl_resep
    }
    OBAT {
        int id_obat PK
        varchar nama_obat
        varchar satuan
        decimal harga
        int stok
    }
    DETAIL_RESEP {
        int id_detail PK
        int id_resep FK
        int id_obat FK
        int jumlah
        varchar aturan_pakai
    }
    PEMBAYARAN {
        int id_pembayaran PK
        int id_kunjungan FK
        int id_user FK
        decimal total_biaya
        enum metode
        enum status
        datetime tgl_bayar
    }
    USERS {
        int id_user PK
        varchar username UK
        varchar password
        varchar nama_lengkap
        enum role
        timestamp created_at
    }
```

---

## 2. API Endpoint List
**Base URL:** `http://localhost:5000/api`

| Modul | Method | Endpoint | Deskripsi & Query Utama | Role Akses |
| :--- | :--- | :--- | :--- | :--- |
| **Auth** | `POST` | `/auth/login` | Validasi `username` + SHA-256 `password`, kembalikan JWT & profil user. | Publik |
| | `GET` | `/auth/me` | Ambil data user aktif dari token JWT. | Semua Role |
| **Dashboard** | `GET` | `/dashboard/stats` | Agregasi total pasien, kunjungan hari ini, okupansi kamar, pendapatan. | Semua Role |
| **Pasien** | `GET` | `/pasien` | List seluruh pasien + filter pencarian `no_rm` / `nik` / `nama_pasien`. | Admin, Kasir |
| | `POST` | `/pasien` | Tambah pasien baru ke tabel `pasien`. | Admin |
| | `PUT` | `/pasien/:id` | Perbarui biodata pasien. | Admin |
| | `DELETE` | `/pasien/:id` | Hapus pasien (ditolak otomatis oleh MySQL jika terikat FK `kunjungan`). | Admin |
| **Poli & Dokter** | `GET` | `/poliklinik` | List semua poliklinik & lokasi gedung. | Semua Role |
| | `GET` | `/dokter` | `JOIN` tabel `dokter`, `poliklinik`, dan `jadwal_dokter`. | Semua Role |
| | `POST` | `/dokter/jadwal` | Tambah jadwal praktik dokter ke `jadwal_dokter`. | Admin |
| **Kunjungan** | `GET` | `/kunjungan/laporan` | `SELECT * FROM v_laporan_kunjungan` (Database View). | Semua Role |
| | `POST` | `/kunjungan` | Registrasi kunjungan baru (`Rawat Jalan` / `Rawat Inap` / `IGD`). | Admin |
| | `PATCH` | `/kunjungan/:id/status` | Ubah status (`Menunggu` → `Diperiksa` → `Selesai` / `Batal`). | Dokter, Admin |
| **Rekam Medis** | `GET` | `/rekam-medis/:id_kunjungan` | Detail diagnosa & tindakan berdasarkan kunjungan. | Dokter |
| | `POST` | `/rekam-medis` | Input `diagnosa`, `tindakan`, `catatan`. | Dokter |
| **Rawat Inap** | `GET` | `/ruangan` | List ruangan beserta sisa kapasitas tempat tidur aktif. | Admin, Dokter |
| | `POST` | `/rawat-inap` | Check-in pasien ke `id_ruangan` tertentu. | Admin |
| | `PATCH` | `/rawat-inap/:id/checkout` | Set `tgl_keluar` pasien rawat inap. | Admin, Kasir |
| **Farmasi** | `GET` | `/obat` | List master obat beserta `stok` real-time. | Apoteker, Dokter |
| | `POST` | `/resep` | Buat header resep untuk `id_kunjungan`. | Dokter |
| | `POST` | `/resep/detail` | Tambah item obat (memicu `trg_kurangi_stok`). | Apoteker |
| | `DELETE` | `/resep/detail/:id_detail` | Hapus item obat (memicu `trg_kembalikan_stok`). | Apoteker |
| **Kasir** | `GET` | `/pembayaran` | Riwayat transaksi `JOIN` `kunjungan`, `pasien`, dan `users`. | Kasir, Admin |
| | `POST` | `/pembayaran` | Simpan transaksi pembayaran (`Tunai`, `BPJS`, `Asuransi`, dll.). | Kasir |
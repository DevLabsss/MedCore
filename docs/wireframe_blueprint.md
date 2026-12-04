# Wireframe Blueprint (Low-Fidelity)

## 1. Landing Page & Portal Login (Parallax + Material You Cards)
```text
+------------------------------------------------------------------------------+
| [LOGO RS]  MedCore Hospital System          [Poliklinik] [Jadwal] [Portal]   |
+------------------------------------------------------------------------------+
|                                                                              |
|   [ PARALLAX HERO SECTION - Midnight Black #090B10 ]                         |
|   +-----------------------------------+   +-------------------------------+  |
|   |  SISTEM INFORMASI RUMAH SAKIT     |   |   [ MATERIAL YOU CARD ]       |  |
|   |  Integrasi Rekam Medis, Farmasi   |   |   Masuk ke Sistem             |  |
|   |  & Billing Real-Time.             |   |   Username: [ widi_admin    ] |  |
|   |                                   |   |   Password: [ ••••••••••    ] |  |
|   |  [ Electric Blue CTA: Mulai ]     |   |   [   LOGIN (Electric Blue) ] |  |
|   +-----------------------------------+   +-------------------------------+  |
|                                                                              |
|   --- Parallax Layer 2: Statistik Layanan & Jadwal Dokter Real-Time ---      |
|   [ Poli Umum ]     [ Poli Anak ]     [ Poli Gigi ]     [ Poli Jantung ]     |
+------------------------------------------------------------------------------+
```

## 2. Workspace Dashboard (Sidebar + Main Bento Grid)
```text
+------------------------------------------------------------------------------+
| [RS] MEDCORE DB2      |  Dashboard Overview            [Role: ADMIN] [Keluar]|
+-----------------------+------------------------------------------------------+
| > Dashboard           |  +-------------+ +-------------+ +-------------+     |
|   Pasien (RM)         |  | Total Pasien| | Kunjungan   | | Stok Kritis |     |
|   Kunjungan & Poli    |  |     18      | |     18      | |  0 Obat     |     |
|   Rekam Medis         |  | [Blue Glow] | | [Blue Glow] | | [Orange!]   |     |
|   Rawat Inap          |  +-------------+ +-------------+ +-------------+     |
|   Apotek & Resep      |                                                      |
|   Kasir Pembayaran    |  +------------------------------------------------+  |
|   Master Data         |  | LAPORAN KUNJUNGAN (v_laporan_kunjungan)        |  |
|                       |  | [Cari No. RM / Pasien...]    [+ Kunjungan Baru]|  |
|                       |  |------------------------------------------------|  |
|                       |  | No. RM  | Pasien       | Poli     | Status     |  |
|                       |  | RM-0001 | Ahmad Fauzi  | Umum     | [Selesai]  |  |
|                       |  | RM-1003 | Farhan F.    | Umum(IGD)| [Selesai]  |  |
|                       |  +------------------------------------------------+  |
+-----------------------+------------------------------------------------------+
```

## 3. Modul Apotek & Simulasi Trigger Stok (`detail_resep`)
```text
+------------------------------------------------------------------------------+
| APOTEK & RESEP OBAT                                     [Role: APOTEKER]     |
+------------------------------------------------------------------------------+
|  +-----------------------------------+   +--------------------------------+  |
|  | INPUT ITEM RESEP                  |   | STOK OBAT REAL-TIME            |  |
|  | Pilih Resep : [#1 - Ahmad Fauzi ] |   | • Paracetamol 500mg : 198 strip|  |
|  | Pilih Obat  : [Paracetamol 500mg] |   | • Amoxicillin 500mg : 150 strip|  |
|  | Jumlah      : [ 250             ] |   | • Vitamin C 500mg   :  99 botol|  |
|  | Aturan Pakai: [ 3x1 sesudah mkn ] |   | • Sirup Batuk Anak  :  79 botol|  |
|  |                                   |   +--------------------------------+  |
|  | [!] ERROR TRIGGER (Orange Alert): |                                       |
|  | "Stok obat tidak mencukupi!"      |   [ BUTTON: Simpan Item (Blue) ]      |
|  +-----------------------------------+                                       |
+------------------------------------------------------------------------------+
```
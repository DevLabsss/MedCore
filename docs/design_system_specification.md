# Design System Specification (`design-system.md`)

## 1. Palet Warna (Color Tokens)
Aplikasi menggunakan mode gelap (*Dark-First*) kontras tinggi untuk meminimalkan kelelahan mata staf medis dan menonjolkan hierarki data klinis.

| Token | Nama | Kode Hex | Penggunaan Utama |
| :--- | :--- | :--- | :--- |
| `--bg-root` | **Midnight Black** | `#090B10` | Latar belakang utama kanvas halaman & workspace. |
| `--bg-surface-1` | **Obsidian Surface** | `#11151F` | Kontainer kartu Material You (*Bento Cards*), sidebar, navbar. |
| `--bg-surface-2` | **Elevated Slate** | `#181E2C` | Input field, baris tabel saat hover, modal dialog. |
| `--color-secondary` | **Electric Blue** | `#1D9BF0` / `#007BFF` | Tombol aksi utama, indikator tab aktif, tautan, *glow accent*. |
| `--color-add` | **Vibrant Orange** | `#FF6B00` / `#F97316` | Peringatan stok obat kritis, status darurat (`IGD`), error *trigger* SQL, badge prioritas. |
| `--text-primary` | **Pure Ice** | `#F8FAFC` | Judul halaman, angka statistik utama, nama pasien. |
| `--text-secondary` | **Cool Muted** | `#94A3B8` | Label form, subjudul, metadata sekunder. |

### Efek Cahaya (Glow Shadows)
* **Electric Blue Glow:** `box-shadow: 0 0 24px rgba(29, 155, 240, 0.30);`
* **Orange Alert Glow:** `box-shadow: 0 0 20px rgba(255, 107, 0, 0.28);`

---

## 2. Gaya Visual — Material You (M3 Dark Adaptation)
1. **Tonal Elevation:** Alih-alih memakai garis pembatas (*border*) yang ramai, pemisahan antar-elemen dilakukan menggunakan gradasi kecerahan warna permukaan (`#090B10` → `#11151F` → `#181E2C`).
2. **Organic Pill & Rounded Geometry:**
   * Kartu utama & panel: `border-radius: 24px` (`rounded-3xl`).
   * Tombol aksi & *filter chips*: `border-radius: 9999px` (`rounded-full`).
   * Input form: `border-radius: 16px` (`rounded-2xl`).
3. **Interactive State Layers:** Setiap kartu dan tombol memiliki lapisan overlay transparan (`rgba(29, 155, 240, 0.08)`) saat disentuh kursor.

---

## 3. Prinsip Unslop & AntiSlop UI
* **Anti-Generic Template:** Menghindari tata letak dashboard AI generik (tanpa gradien ungu klise, tanpa kotak putih polos dengan bayangan abu-abu berat).
* **Hierarki Tipografi Tegas:**
  * **Display & Heading:** `Plus Jakarta Sans` (Bold/ExtraBold, *tight tracking* `-0.02em`).
  * **Body & UI:** `Inter` / `Plus Jakarta Sans` (Regular/Medium).
  * **Clinical & SQL Data:** `JetBrains Mono` wajib digunakan untuk `no_rm`, `nik`, `no_str`, nominal rupiah, dan timestamp database agar rata kolom (*tabular-nums*).
* **Functional Micro-Feedback:** Perubahan angka stok obat setelah eksekusi trigger SQL dianimasikan dengan transisi angka dan kilatan indikator warna.

---

## 4. Arsitektur Motion & Scroll
* **Lenis (`@studio-freight/lenis`):** Mengatur *smooth inertial scrolling* pada halaman landing portal rumah sakit dan tabel laporan panjang.
* **GSAP + `ScrollTrigger`:** Menggerakkan **Parallax Scrolling** bertingkat pada halaman beranda (latar grid Midnight Black, ilustrasi elemen medis, dan kartu jadwal dokter bergerak dengan rasio kecepatan `0.2x`, `0.5x`, dan `1.0x`).
* **Motion (`framer-motion`):** Menangani transisi antar-halaman dashboard (`AnimatePresence`), perpindahan *pill* tab aktif (`layoutId`), serta animasi kemunculan modal dengan fisika pegas (*spring physics*).
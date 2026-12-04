# Security Specification (`security.md`)

## 1. Autentikasi & Hashing Password
* Tabel `users` pada `db_rumah_sakit.sql` menyimpan password dalam format **SHA-256 hexadecimal** (64 karakter).
* Saat endpoint `POST /api/auth/login` dipanggil, backend melakukan hashing input password menggunakan modul bawaan Node.js `crypto.createHash('sha256').update(password).digest('hex')` sebelum mencocokkannya dengan database.
* Jika kredensial valid, server menandatangani **JSON Web Token (JWT)** berisi `{ id_user, username, nama_lengkap, role }` dengan masa berlaku `8h`.

## 2. Otorisasi Berbasis Peran (RBAC)
Setiap rute sensitif dilindungi oleh middleware `authorizeRoles(...allowedRoles)`:
* `POST /api/pasien` → Hanya `['admin']`
* `POST /api/rekam-medis` → Hanya `['dokter']`
* `POST /api/resep/detail` → Hanya `['apoteker']`
* `POST /api/pembayaran` → Hanya `['kasir', 'admin']`

## 3. Pencegahan SQL Injection
* Seluruh interaksi database wajib menggunakan **Prepared Statements** (`pool.execute()` atau `pool.query()` dengan placeholder `?`).
* Dilarang keras menggabungkan input pengguna secara langsung ke dalam string query SQL (*string concatenation*).

## 4. Keamanan Transport & HTTP Headers
* **CORS Policy:** Dikonfigurasi secara eksplisit hanya mengizinkan origin frontend (`http://localhost:5173`).
* **HTTP Security Headers:** Menggunakan paket `helmet` pada Express untuk mencegah serangan XSS dasar dan *clickjacking*.
* **Environment Variables:** Kredensial database (`DB_HOST`, `DB_USER`, `DB_PASSWORD`, `JWT_SECRET`) disimpan di file `.env` dan dikecualikan dari Git melalui `.gitignore`.
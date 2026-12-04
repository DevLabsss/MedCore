const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const { runMigration } = require('./config/migrate');
const { sanitizeBody } = require('./middleware/authMiddleware');

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
    exposedHeaders: ['Content-Disposition'],
  })
);
app.use(express.json({ limit: '2mb' }));
app.use(sanitizeBody);

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'MEDCORE DB2 Enterprise API', timestamp: new Date().toISOString() });
});

app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/dashboard', require('./routes/dashboardRoutes'));
app.use('/api/pasien', require('./routes/pasienRoutes'));
app.use('/api/dokter', require('./routes/dokterRoutes'));
app.use('/api/kunjungan', require('./routes/kunjunganRoutes'));
app.use('/api/rekam-medis', require('./routes/rekamMedisRoutes'));
app.use('/api/rawat-inap', require('./routes/rawatInapRoutes'));
app.use('/api/farmasi', require('./routes/farmasiRoutes'));
app.use('/api/pembayaran', require('./routes/pembayaranRoutes'));
app.use('/api/dokumen', require('./routes/dokumenRoutes'));
app.use('/api/laporan', require('./routes/laporanRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));

// Centralized 404 & Error Handling
app.use((req, res) => {
  res.status(404).json({ message: `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan.` });
});

app.use((err, _req, res, _next) => {
  console.error('[MEDCORE API Error]:', err);
  res.status(err.status || 500).json({
    message: err.expose ? err.message : 'Terjadi kesalahan internal pada server rumah sakit.',
  });
});

const PORT = process.env.PORT || 5001;

runMigration()
  .then(() => {
    const server = app.listen(PORT, () => {
      console.log(`🚀 MEDCORE DB2 Enterprise API berjalan di http://localhost:${PORT}`);
    });
    server.on('error', (err) => console.error('Server error:', err));
  })
  .catch((err) => {
    console.error('Gagal menginisialisasi skema database:', err);
    process.exit(1);
  });

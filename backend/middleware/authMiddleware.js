const jwt = require('jsonwebtoken');

const verifyToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) {
    return res.status(401).json({ message: 'Akses ditolak: sesi autentikasi tidak ditemukan.' });
  }

  jwt.verify(token, process.env.JWT_SECRET, (err, decoded) => {
    if (err) {
      return res.status(401).json({ message: 'Sesi tidak valid atau telah berakhir. Silakan login kembali.' });
    }
    req.user = decoded;
    next();
  });
};

const verifyRole = (roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return res.status(403).json({
      message: `Akses ditolak: peran '${req.user?.role || 'tamu'}' tidak memiliki izin untuk operasi ini.`,
    });
  }
  next();
};

const sanitizeInput = (value) => {
  if (typeof value === 'string') {
    return value.replace(/<\s*script[^>]*>.*?<\s*\/\s*script\s*>/gi, '').replace(/[<>]/g, '').trim();
  }
  if (Array.isArray(value)) {
    return value.map(sanitizeInput);
  }
  if (value && typeof value === 'object') {
    const cleaned = {};
    for (const [k, v] of Object.entries(value)) {
      cleaned[k] = sanitizeInput(v);
    }
    return cleaned;
  }
  return value;
};

const sanitizeBody = (req, _res, next) => {
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeInput(req.body);
  }
  next();
};

module.exports = { verifyToken, verifyRole, sanitizeBody };

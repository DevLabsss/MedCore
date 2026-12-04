const db = require('../config/db');

async function logAudit(req, { aksi, modul, entitas_id = null, detail = null }) {
  try {
    const user = req?.user || {};
    const ip =
      (req?.headers?.['x-forwarded-for'] || '').split(',')[0].trim() ||
      req?.socket?.remoteAddress ||
      null;
    const detailText =
      typeof detail === 'object' && detail !== null ? JSON.stringify(detail) : detail;

    await db.query(
      `INSERT INTO audit_logs (id_user, username, role, aksi, modul, entitas_id, detail, ip_address)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        user.id_user || null,
        user.username || 'system',
        user.role || 'public',
        aksi,
        modul,
        entitas_id !== null && entitas_id !== undefined ? String(entitas_id) : null,
        detailText,
        ip,
      ]
    );
  } catch (err) {
    console.error('[AuditLog Warning]:', err.message);
  }
}

module.exports = { logAudit };

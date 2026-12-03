import { Router, Request, Response } from 'express';
import { queryAll, queryOne, run } from './dbHelper.js';
import {
  hashPassword,
  verifyPassword,
  createSession,
  destroySession,
  requireAuth,
  requireAdmin,
  checkLoginRateLimit,
  recordFailedLogin,
  resetLoginAttempts
} from './auth.js';
import { logAuditEvent } from './audit.js';
import { createDatabaseBackup, runIsolatedRestoreTest } from './backup.js';
import { ensureInitialSeed } from './seed.js';

export const apiRouter = Router();

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

// ==========================================
// 1. AUTHENTICATION & SESSION ROUTES
// ==========================================

apiRouter.post('/auth/login', async (req: Request, res: Response) => {
  const { identifier, password } = req.body;
  if (!identifier || !password) {
    return res.status(400).json({ error: 'Username/email and password are required.' });
  }

  const rateCheck = checkLoginRateLimit(identifier);
  if (!rateCheck.allowed) {
    return res.status(429).json({
      error: `Too many failed login attempts. Please wait ${rateCheck.waitMinutes} minute(s) before trying again.`
    });
  }

  const user = await queryOne(
    `SELECT * FROM users WHERE LOWER(username) = LOWER(?) OR LOWER(email) = LOWER(?)`,
    [identifier.trim(), identifier.trim()]
  );

  if (!user) {
    recordFailedLogin(identifier);
    return res.status(401).json({ error: 'Invalid login credentials.' });
  }

  if (user.account_status === 'Disabled') {
    return res.status(403).json({ error: 'This account has been deactivated. Please contact an Administrator.' });
  }

  const passwordMatch = await verifyPassword(password, user.password_hash);
  if (!passwordMatch) {
    recordFailedLogin(identifier);
    return res.status(401).json({ error: 'Invalid login credentials.' });
  }

  // Login successful
  resetLoginAttempts(identifier);
  const sessionToken = createSession({
    id: user.id,
    full_name: user.full_name,
    username: user.username,
    email: user.email,
    role: user.role
  });

  // Update last login
  await run(`UPDATE users SET last_login_at = datetime('now') WHERE id = ?`, [user.id]);

  // Set HTTP-only session cookie
  res.cookie('labtrack_session', sessionToken, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 24 * 60 * 60 * 1000
  });

  await logAuditEvent({
    actorUserId: user.id,
    action: 'USER_LOGIN',
    module: 'AUTH',
    entityType: 'users',
    entityId: user.id,
    newValues: { username: user.username, role: user.role }
  });

  return res.json({
    token: sessionToken,
    user: {
      id: user.id,
      fullName: user.full_name,
      username: user.username,
      email: user.email,
      role: user.role,
      mustChangePassword: Boolean(user.must_change_password),
      lastLoginAt: user.last_login_at
    }
  });
});

apiRouter.post('/auth/logout', requireAuth, async (req: Request, res: Response) => {
  const user = (req as any).user;
  const token = req.cookies?.labtrack_session || req.headers['x-session-token'];
  destroySession(token as string);
  res.clearCookie('labtrack_session');

  await logAuditEvent({
    actorUserId: user.userId,
    action: 'USER_LOGOUT',
    module: 'AUTH',
    entityType: 'users',
    entityId: user.userId
  });

  return res.json({ message: 'Logged out successfully.' });
});

apiRouter.get('/auth/me', requireAuth, async (req: Request, res: Response) => {
  const session = (req as any).user;
  const user = await queryOne('SELECT id, full_name, username, email, role, account_status, must_change_password, last_login_at, created_at FROM users WHERE id = ?', [session.userId]);
  if (!user) {
    return res.status(404).json({ error: 'User account not found.' });
  }
  return res.json({
    user: {
      id: user.id,
      fullName: user.full_name,
      username: user.username,
      email: user.email,
      role: user.role,
      mustChangePassword: Boolean(user.must_change_password),
      accountStatus: user.account_status,
      lastLoginAt: user.last_login_at,
      createdAt: user.created_at
    }
  });
});

apiRouter.put('/auth/change-password', requireAuth, async (req: Request, res: Response) => {
  const session = (req as any).user;
  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: 'Current password and new password are required.' });
  }

  if (newPassword.length < 8) {
    return res.status(400).json({ error: 'New password must be at least 8 characters long.' });
  }

  const user = await queryOne('SELECT * FROM users WHERE id = ?', [session.userId]);
  if (!user) {
    return res.status(404).json({ error: 'User not found.' });
  }

  const valid = await verifyPassword(currentPassword, user.password_hash);
  if (!valid) {
    return res.status(400).json({ error: 'Current password does not match records.' });
  }

  const newHash = await hashPassword(newPassword);
  await run(`UPDATE users SET password_hash = ?, must_change_password = 0, updated_at = datetime('now') WHERE id = ?`, [newHash, session.userId]);

  await logAuditEvent({
    actorUserId: session.userId,
    action: 'PASSWORD_CHANGED',
    module: 'AUTH',
    entityType: 'users',
    entityId: session.userId
  });

  return res.json({ message: 'Password updated successfully.' });
});

apiRouter.get('/auth/demo-credentials', async (_req: Request, res: Response) => {
  return res.json({
    administrator: {
      username: 'admin',
      email: 'admin',
      password: 'admin123',
      role: 'Administrator'
    },
    technicians: [{
      username: 'ash.tech',
      email: 'ash.tech',
      password: 'ash123',
      name: 'Ash Technician'
    }]
  });
});

apiRouter.get('/system/db-info', async (_req: Request, res: Response) => {
  const { isMySqlActive } = await import('./db.js');
  const isMySql = isMySqlActive();
  return res.json({
    dbType: isMySql ? 'MySQL' : 'SQLite',
    engine: isMySql ? 'MySQL 8.0+ / MariaDB (InnoDB)' : 'SQLite 3 (Persistent)',
    connection: isMySql
      ? `${process.env.MYSQL_USER || 'root'}@${process.env.MYSQL_HOST || 'localhost'}:${process.env.MYSQL_PORT || 3306}/${process.env.MYSQL_DATABASE || 'labtrack_db'}`
      : 'data/labtrack.sqlite',
    isMySql
  });
});

apiRouter.post('/system/seed', async (req: Request, res: Response) => {
  const force = req.body?.force === true;
  const result = await ensureInitialSeed(force);
  return res.json(result);
});

// ==========================================
// 2. ASSET MANAGEMENT MODULE
// ==========================================

apiRouter.get('/assets', requireAuth, async (req: Request, res: Response) => {
  const { search, category, laboratory, status, sort, order, page = '1', limit = '100' } = req.query;

  let query = `
    SELECT a.*, u.full_name as created_by_name,
      (SELECT COUNT(*) FROM maintenance_records m WHERE m.asset_id = a.id) as maintenance_count,
      (SELECT MAX(reported_at) FROM maintenance_records m WHERE m.asset_id = a.id) as last_maintenance_date
    FROM assets a
    LEFT JOIN users u ON a.created_by_user_id = u.id
    WHERE 1=1
  `;
  const params: any[] = [];

  if (search) {
    const term = `%${String(search).trim()}%`;
    query += ` AND (a.asset_code LIKE ? OR a.equipment_name LIKE ? OR a.serial_number LIKE ? OR a.laboratory_room LIKE ? OR a.brand LIKE ? OR a.model LIKE ?)`;
    params.push(term, term, term, term, term, term);
  }

  if (category) {
    query += ` AND a.category = ?`;
    params.push(String(category));
  }

  if (laboratory) {
    query += ` AND a.laboratory_room = ?`;
    params.push(String(laboratory));
  }

  if (status) {
    query += ` AND a.status = ?`;
    params.push(String(status));
  }

  // Sorting
  const sortCol = ['asset_code', 'equipment_name', 'category', 'laboratory_room', 'status', 'created_at', 'updated_at'].includes(String(sort))
    ? String(sort)
    : 'a.created_at';
  const sortOrder = String(order).toUpperCase() === 'ASC' ? 'ASC' : 'DESC';
  query += ` ORDER BY ${sortCol} ${sortOrder}`;

  const allFiltered = await queryAll(query, params);

  // Distinct filters for dropdowns
  const categories = await queryAll('SELECT DISTINCT category FROM assets ORDER BY category ASC');
  const laboratories = await queryAll('SELECT DISTINCT laboratory_room FROM assets ORDER BY laboratory_room ASC');

  return res.json({
    assets: allFiltered,
    total: allFiltered.length,
    filterOptions: {
      categories: categories.map(c => c.category),
      laboratories: laboratories.map(l => l.laboratory_room)
    }
  });
});

apiRouter.get('/assets/:id', requireAuth, async (req: Request, res: Response) => {
  const assetId = Number(req.params.id);
  const asset = await queryOne(
    `SELECT a.*, u.full_name as created_by_name,
      (SELECT COUNT(*) FROM maintenance_records m WHERE m.asset_id = a.id) as maintenance_count,
      (SELECT MAX(reported_at) FROM maintenance_records m WHERE m.asset_id = a.id) as last_maintenance_date,
      (SELECT COUNT(*) FROM maintenance_records m WHERE m.asset_id = a.id AND m.maintenance_status IN ('Reported', 'In Progress')) as active_issues_count
     FROM assets a
     LEFT JOIN users u ON a.created_by_user_id = u.id
     WHERE a.id = ?`,
    [assetId]
  );

  if (!asset) {
    return res.status(404).json({ error: 'Asset not found.' });
  }

  return res.json({ asset });
});

apiRouter.get('/assets/:id/maintenance', requireAuth, async (req: Request, res: Response) => {
  const assetId = Number(req.params.id);
  const records = await queryAll(
    `SELECT m.*,
      r.full_name as reporter_name,
      t.full_name as technician_name
     FROM maintenance_records m
     LEFT JOIN users r ON m.reported_by_user_id = r.id
     LEFT JOIN users t ON m.assigned_technician_id = t.id
     WHERE m.asset_id = ?
     ORDER BY m.reported_at DESC`,
    [assetId]
  );
  return res.json({ records });
});

apiRouter.post('/assets/import', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const user = (req as any).user;
  const { assets } = req.body as { assets?: Array<Record<string, unknown>> };
  if (!Array.isArray(assets) || assets.length === 0) {
    return res.status(400).json({ error: 'Provide at least one asset row to import.' });
  }
  if (assets.length > 500) {
    return res.status(400).json({ error: 'A single import is limited to 500 asset rows.' });
  }

  const validStatuses = ['Operational', 'Under Maintenance', 'Out of Service', 'Retired'];
  const errors: string[] = [];
  const normalizedAssets = assets.map((asset, index) => {
    const rowNumber = index + 2;
    const row = asset && typeof asset === 'object' ? asset : {};
    const value = (key: string) => String(row[key] ?? '').trim();
    const assetCode = value('assetCode');
    const equipmentName = value('equipmentName');
    const category = value('category');
    const laboratoryRoom = value('laboratoryRoom');
    const serialNumber = value('serialNumber');
    const acquisitionDate = value('acquisitionDate');
    const status = value('status') || 'Operational';

    if (!assetCode || !equipmentName || !category || !laboratoryRoom) {
      errors.push(`Row ${rowNumber}: asset code, equipment name, category, and laboratory location are required.`);
    }
    if (!validStatuses.includes(status)) {
      errors.push(`Row ${rowNumber}: '${status}' is not a valid asset status.`);
    }
    if (acquisitionDate && !isValidIsoDate(acquisitionDate)) {
      errors.push(`Row ${rowNumber}: acquisition date must use YYYY-MM-DD format.`);
    }

    return {
      assetCode,
      equipmentName,
      category,
      brand: value('brand'),
      model: value('model'),
      serialNumber,
      laboratoryRoom,
      workstationNumber: value('workstationNumber'),
      specifications: value('specifications'),
      acquisitionDate,
      status
    };
  });

  const codesInFile = new Set<string>();
  const serialsInFile = new Set<string>();
  normalizedAssets.forEach((asset, index) => {
    const code = asset.assetCode.toLowerCase();
    const serial = asset.serialNumber.toLowerCase();
    if (code && codesInFile.has(code)) errors.push(`Row ${index + 2}: duplicate asset code '${asset.assetCode}' in this file.`);
    if (code) codesInFile.add(code);
    if (serial && serialsInFile.has(serial)) errors.push(`Row ${index + 2}: duplicate serial number '${asset.serialNumber}' in this file.`);
    if (serial) serialsInFile.add(serial);
  });

  if (errors.length > 0) {
    return res.status(400).json({ error: `Import rejected. ${errors.slice(0, 10).join(' ')}` });
  }

  const existingAssets = await queryAll<{ asset_code: string; serial_number: string | null }>(
    'SELECT asset_code, serial_number FROM assets'
  );
  const existingCodes = new Set(existingAssets.map((asset) => asset.asset_code.toLowerCase()));
  const existingSerials = new Set(existingAssets.map((asset) => (asset.serial_number || '').toLowerCase()).filter(Boolean));
  const duplicateRows = normalizedAssets.flatMap((asset, index) => {
    const duplicateCode = existingCodes.has(asset.assetCode.toLowerCase());
    const duplicateSerial = asset.serialNumber && existingSerials.has(asset.serialNumber.toLowerCase());
    return duplicateCode || duplicateSerial
      ? [`Row ${index + 2}: asset code or serial number is already registered.`]
      : [];
  });
  if (duplicateRows.length > 0) {
    return res.status(400).json({ error: `Import rejected. ${duplicateRows.slice(0, 10).join(' ')}` });
  }

  const values = normalizedAssets.flatMap((asset) => [
    asset.assetCode,
    asset.equipmentName,
    asset.category,
    asset.brand || null,
    asset.model || null,
    asset.serialNumber || null,
    asset.laboratoryRoom,
    asset.workstationNumber || null,
    asset.specifications || null,
    asset.acquisitionDate || null,
    asset.status,
    user.userId
  ]);
  const placeholders = normalizedAssets.map(() => '(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').join(', ');
  await run(
    `INSERT INTO assets (
      asset_code, equipment_name, category, brand, model, serial_number,
      laboratory_room, workstation_number, specifications, acquisition_date,
      status, created_by_user_id
    ) VALUES ${placeholders}`,
    values
  );

  await logAuditEvent({
    actorUserId: user.userId,
    action: 'ASSETS_IMPORTED',
    module: 'ASSETS',
    entityType: 'assets',
    newValues: { importedCount: normalizedAssets.length }
  });

  return res.status(201).json({ importedCount: normalizedAssets.length, message: `${normalizedAssets.length} assets imported successfully.` });
});

apiRouter.post('/assets', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const user = (req as any).user;
  const {
    assetCode,
    equipmentName,
    category,
    brand,
    model,
    serialNumber,
    laboratoryRoom,
    workstationNumber,
    specifications,
    acquisitionDate,
    status = 'Operational'
  } = req.body;

  if (!assetCode || !equipmentName || !category || !laboratoryRoom) {
    return res.status(400).json({ error: 'Asset code, equipment name, category, and laboratory room are required.' });
  }

  // Check unique asset_code
  const existingCode = await queryOne('SELECT id FROM assets WHERE LOWER(asset_code) = LOWER(?)', [assetCode.trim()]);
  if (existingCode) {
    return res.status(400).json({ error: `Asset code '${assetCode}' is already registered. Asset codes must be unique.` });
  }

  // Check unique serial if provided
  if (serialNumber && serialNumber.trim()) {
    const existingSerial = await queryOne('SELECT id FROM assets WHERE LOWER(serial_number) = LOWER(?)', [serialNumber.trim()]);
    if (existingSerial) {
      return res.status(400).json({ error: `Serial number '${serialNumber}' is already registered to another asset.` });
    }
  }

  const validStatuses = ['Operational', 'Under Maintenance', 'Out of Service', 'Retired'];
  const finalStatus = validStatuses.includes(status) ? status : 'Operational';

  const result = await run(
    `INSERT INTO assets (
      asset_code, equipment_name, category, brand, model, serial_number,
      laboratory_room, workstation_number, specifications, acquisition_date,
      status, created_by_user_id, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))`,
    [
      assetCode.trim(),
      equipmentName.trim(),
      category.trim(),
      brand ? brand.trim() : null,
      model ? model.trim() : null,
      serialNumber ? serialNumber.trim() : null,
      laboratoryRoom.trim(),
      workstationNumber ? workstationNumber.trim() : null,
      specifications ? specifications.trim() : null,
      acquisitionDate ? acquisitionDate.trim() : null,
      finalStatus,
      user.userId
    ]
  );

  const newAsset = await queryOne('SELECT * FROM assets WHERE id = ?', [result.lastInsertRowid]);

  await logAuditEvent({
    actorUserId: user.userId,
    action: 'ASSET_CREATED',
    module: 'ASSETS',
    entityType: 'assets',
    entityId: result.lastInsertRowid,
    newValues: newAsset
  });

  return res.status(201).json({ asset: newAsset, message: 'Equipment asset registered successfully.' });
});

apiRouter.put('/assets/:id', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const user = (req as any).user;
  const assetId = Number(req.params.id);

  const existingAsset = await queryOne('SELECT * FROM assets WHERE id = ?', [assetId]);
  if (!existingAsset) {
    return res.status(404).json({ error: 'Asset not found.' });
  }

  const {
    assetCode,
    equipmentName,
    category,
    brand,
    model,
    serialNumber,
    laboratoryRoom,
    workstationNumber,
    specifications,
    acquisitionDate,
    status
  } = req.body;

  if (!assetCode || !equipmentName || !category || !laboratoryRoom) {
    return res.status(400).json({ error: 'Asset code, equipment name, category, and laboratory room are required.' });
  }

  // Check unique code if changed
  if (assetCode.trim().toLowerCase() !== existingAsset.asset_code.toLowerCase()) {
    const duplicate = await queryOne('SELECT id FROM assets WHERE LOWER(asset_code) = LOWER(?) AND id != ?', [assetCode.trim(), assetId]);
    if (duplicate) {
      return res.status(400).json({ error: `Asset code '${assetCode}' is already registered.` });
    }
  }

  // Check unique serial if changed
  if (serialNumber && serialNumber.trim() && serialNumber.trim().toLowerCase() !== (existingAsset.serial_number || '').toLowerCase()) {
    const duplicateSerial = await queryOne('SELECT id FROM assets WHERE LOWER(serial_number) = LOWER(?) AND id != ?', [serialNumber.trim(), assetId]);
    if (duplicateSerial) {
      return res.status(400).json({ error: `Serial number '${serialNumber}' is already in use.` });
    }
  }

  const validStatuses = ['Operational', 'Under Maintenance', 'Out of Service', 'Retired'];
  const finalStatus = validStatuses.includes(status) ? status : existingAsset.status;

  await run(
    `UPDATE assets SET
      asset_code = ?, equipment_name = ?, category = ?, brand = ?, model = ?,
      serial_number = ?, laboratory_room = ?, workstation_number = ?, specifications = ?,
      acquisition_date = ?, status = ?, updated_at = datetime('now')
     WHERE id = ?`,
    [
      assetCode.trim(),
      equipmentName.trim(),
      category.trim(),
      brand ? brand.trim() : null,
      model ? model.trim() : null,
      serialNumber ? serialNumber.trim() : null,
      laboratoryRoom.trim(),
      workstationNumber ? workstationNumber.trim() : null,
      specifications ? specifications.trim() : null,
      acquisitionDate ? acquisitionDate.trim() : null,
      finalStatus,
      assetId
    ]
  );

  const updatedAsset = await queryOne('SELECT * FROM assets WHERE id = ?', [assetId]);

  await logAuditEvent({
    actorUserId: user.userId,
    action: 'ASSET_UPDATED',
    module: 'ASSETS',
    entityType: 'assets',
    entityId: assetId,
    previousValues: existingAsset,
    newValues: updatedAsset
  });

  return res.json({ asset: updatedAsset, message: 'Asset updated successfully.' });
});

apiRouter.put('/assets/:id/retire', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const user = (req as any).user;
  const assetId = Number(req.params.id);

  const existingAsset = await queryOne('SELECT * FROM assets WHERE id = ?', [assetId]);
  if (!existingAsset) {
    return res.status(404).json({ error: 'Asset not found.' });
  }

  if (existingAsset.status === 'Retired') {
    return res.status(400).json({ error: 'Asset is already retired.' });
  }

  await run(`UPDATE assets SET status = 'Retired', updated_at = datetime('now') WHERE id = ?`, [assetId]);
  const updatedAsset = await queryOne('SELECT * FROM assets WHERE id = ?', [assetId]);

  await logAuditEvent({
    actorUserId: user.userId,
    action: 'ASSET_RETIRED',
    module: 'ASSETS',
    entityType: 'assets',
    entityId: assetId,
    previousValues: { status: existingAsset.status },
    newValues: { status: 'Retired' }
  });

  return res.json({ asset: updatedAsset, message: `Asset ${existingAsset.asset_code} has been marked as Retired.` });
});

// ==========================================
// 3. MAINTENANCE MANAGEMENT MODULE
// ==========================================

apiRouter.get('/maintenance', requireAuth, async (req: Request, res: Response) => {
  const { search, status, priority, technicianId, assetId, page = '1' } = req.query;

  let query = `
    SELECT m.*,
      a.asset_code, a.equipment_name, a.laboratory_room, a.category as asset_category,
      r.full_name as reporter_name,
      t.full_name as technician_name
    FROM maintenance_records m
    JOIN assets a ON m.asset_id = a.id
    LEFT JOIN users r ON m.reported_by_user_id = r.id
    LEFT JOIN users t ON m.assigned_technician_id = t.id
    WHERE 1=1
  `;
  const params: any[] = [];

  if (search) {
    const term = `%${String(search).trim()}%`;
    query += ` AND (m.record_number LIKE ? OR a.asset_code LIKE ? OR a.equipment_name LIKE ? OR m.issue_title LIKE ?)`;
    params.push(term, term, term, term);
  }

  if (status) {
    query += ` AND m.maintenance_status = ?`;
    params.push(String(status));
  }

  if (priority) {
    query += ` AND m.priority = ?`;
    params.push(String(priority));
  }

  if (technicianId) {
    query += ` AND m.assigned_technician_id = ?`;
    params.push(Number(technicianId));
  }

  if (assetId) {
    query += ` AND m.asset_id = ?`;
    params.push(Number(assetId));
  }

  query += ` ORDER BY m.reported_at DESC`;

  const records = await queryAll(query, params);
  const technicians = await queryAll(`SELECT id, full_name, username FROM users WHERE role = 'Technician' AND account_status = 'Active'`);

  return res.json({ records, total: records.length, technicians });
});

apiRouter.get('/maintenance/:id', requireAuth, async (req: Request, res: Response) => {
  const recordId = Number(req.params.id);
  const record = await queryOne(
    `SELECT m.*,
      a.asset_code, a.equipment_name, a.laboratory_room, a.category as asset_category, a.status as asset_current_status, a.brand, a.model, a.workstation_number,
      r.full_name as reporter_name, r.username as reporter_username,
      t.full_name as technician_name, t.username as technician_username
     FROM maintenance_records m
     JOIN assets a ON m.asset_id = a.id
     LEFT JOIN users r ON m.reported_by_user_id = r.id
     LEFT JOIN users t ON m.assigned_technician_id = t.id
     WHERE m.id = ?`,
    [recordId]
  );

  if (!record) {
    return res.status(404).json({ error: 'Maintenance record not found.' });
  }

  // Audit timeline associated with this maintenance record
  const timeline = await queryAll(
    `SELECT al.*, u.full_name as actor_name, u.role as actor_role
     FROM audit_logs al
     LEFT JOIN users u ON al.actor_user_id = u.id
     WHERE al.entity_type = 'maintenance_records' AND al.entity_id = ?
     ORDER BY al.created_at ASC`,
    [recordId]
  );

  return res.json({ record, timeline });
});

apiRouter.post('/maintenance', requireAuth, async (req: Request, res: Response) => {
  const user = (req as any).user;
  const { assetId, issueTitle, issueDescription, priority = 'Medium', assignedTechnicianId, dueDate } = req.body;

  if (!assetId || !issueTitle || !issueDescription) {
    return res.status(400).json({ error: 'Asset, issue title, and problem description are required.' });
  }

  const asset = await queryOne('SELECT * FROM assets WHERE id = ?', [Number(assetId)]);
  if (!asset) {
    return res.status(404).json({ error: 'Associated asset does not exist.' });
  }

  if (asset.status === 'Retired') {
    return res.status(400).json({ error: 'Cannot create maintenance tickets for retired assets. Equipment must be reactivated first by an Administrator.' });
  }

  // Determine assigned technician
  let assignedTech: number | null = null;
  if (user.role === 'Administrator') {
    assignedTech = assignedTechnicianId ? Number(assignedTechnicianId) : null;
  } else if (user.role === 'Technician') {
    // If technician self-reports and leaves assignedTechnicianId blank or checked, default to themselves
    assignedTech = assignedTechnicianId !== undefined && assignedTechnicianId !== null ? (Number(assignedTechnicianId) || null) : user.userId;
  }

  // Auto-generate record number MNT-YYYY-XXXX
  const year = new Date().getFullYear();
  const countRow = await queryOne(`SELECT COUNT(*) as count FROM maintenance_records WHERE record_number LIKE ?`, [`MNT-${year}-%`]);
  const nextNum = (Number(countRow?.count || 0) + 1).toString().padStart(4, '0');
  const recordNumber = `MNT-${year}-${nextNum}`;

  const validPriority = ['Low', 'Medium', 'High'].includes(priority) ? priority : 'Medium';
  if (dueDate && !isValidIsoDate(String(dueDate))) {
    return res.status(400).json({ error: 'Due date must use YYYY-MM-DD format.' });
  }

  const resMaint = await run(
    `INSERT INTO maintenance_records (
      record_number, asset_id, reported_by_user_id, assigned_technician_id,
      issue_title, issue_description, priority, due_date, maintenance_status,
      reported_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Reported', datetime('now'), datetime('now'))`,
    [
      recordNumber,
      asset.id,
      user.userId,
      assignedTech,
      issueTitle.trim(),
      issueDescription.trim(),
      validPriority,
      dueDate || null
    ]
  );

  // Business Rule 7: Update asset condition to 'Under Maintenance'
  if (asset.status !== 'Under Maintenance') {
    await run(`UPDATE assets SET status = 'Under Maintenance', updated_at = datetime('now') WHERE id = ?`, [asset.id]);
    await logAuditEvent({
      actorUserId: user.userId,
      action: 'ASSET_STATUS_AUTO_CHANGED',
      module: 'ASSETS',
      entityType: 'assets',
      entityId: asset.id,
      previousValues: { status: asset.status },
      newValues: { status: 'Under Maintenance', reason: `Maintenance ticket ${recordNumber} opened.` }
    });
  }

  await logAuditEvent({
    actorUserId: user.userId,
    action: 'MAINTENANCE_RECORD_CREATED',
    module: 'MAINTENANCE',
    entityType: 'maintenance_records',
    entityId: resMaint.lastInsertRowid,
    newValues: {
      recordNumber,
      assetCode: asset.asset_code,
      issueTitle: issueTitle.trim(),
      priority: validPriority,
      assignedTechnicianId: assignedTech
    }
  });

  const created = await queryOne('SELECT * FROM maintenance_records WHERE id = ?', [resMaint.lastInsertRowid]);
  return res.status(201).json({ record: created, message: `Maintenance report ${recordNumber} created successfully.` });
});

apiRouter.put('/maintenance/:id/assign', requireAuth, async (req: Request, res: Response) => {
  const user = (req as any).user;
  const recordId = Number(req.params.id);
  const { assignedTechnicianId } = req.body;

  const record = await queryOne('SELECT * FROM maintenance_records WHERE id = ?', [recordId]);
  if (!record) {
    return res.status(404).json({ error: 'Maintenance record not found.' });
  }

  // Technicians can only self-assign
  let targetTechId: number | null = null;
  if (user.role === 'Administrator') {
    targetTechId = assignedTechnicianId ? Number(assignedTechnicianId) : null;
  } else {
    targetTechId = user.userId;
  }

  await run(`UPDATE maintenance_records SET assigned_technician_id = ?, updated_at = datetime('now') WHERE id = ?`, [targetTechId, recordId]);

  await logAuditEvent({
    actorUserId: user.userId,
    action: 'MAINTENANCE_TECHNICIAN_ASSIGNED',
    module: 'MAINTENANCE',
    entityType: 'maintenance_records',
    entityId: recordId,
    previousValues: { assignedTechnicianId: record.assigned_technician_id },
    newValues: { assignedTechnicianId: targetTechId }
  });

  return res.json({ message: 'Technician assignment updated.' });
});

apiRouter.put('/maintenance/:id/start', requireAuth, async (req: Request, res: Response) => {
  const user = (req as any).user;
  const recordId = Number(req.params.id);
  const { diagnosis, notes } = req.body;

  const record = await queryOne('SELECT * FROM maintenance_records WHERE id = ?', [recordId]);
  if (!record) {
    return res.status(404).json({ error: 'Maintenance record not found.' });
  }

  if (record.maintenance_status === 'Completed' || record.maintenance_status === 'Cancelled') {
    return res.status(400).json({ error: `Cannot start maintenance on a ${record.maintenance_status} ticket.` });
  }

  // Auto-assign to current user if technician and unassigned
  const techId = record.assigned_technician_id || (user.role === 'Technician' ? user.userId : null);

  await run(
    `UPDATE maintenance_records SET
      maintenance_status = 'In Progress',
      assigned_technician_id = ?,
      started_at = COALESCE(started_at, datetime('now')),
      diagnosis = COALESCE(?, diagnosis),
      resolution_notes = COALESCE(?, resolution_notes),
      updated_at = datetime('now')
     WHERE id = ?`,
    [techId, diagnosis || null, notes || null, recordId]
  );

  await logAuditEvent({
    actorUserId: user.userId,
    action: 'MAINTENANCE_STATUS_IN_PROGRESS',
    module: 'MAINTENANCE',
    entityType: 'maintenance_records',
    entityId: recordId,
    previousValues: { status: record.maintenance_status },
    newValues: { status: 'In Progress', startedAt: new Date().toISOString() }
  });

  return res.json({ message: 'Maintenance status changed to In Progress.' });
});

apiRouter.put('/maintenance/:id/progress', requireAuth, async (req: Request, res: Response) => {
  const user = (req as any).user;
  const recordId = Number(req.params.id);
  const { diagnosis, actionsTaken, resolutionNotes } = req.body;

  const record = await queryOne('SELECT * FROM maintenance_records WHERE id = ?', [recordId]);
  if (!record) {
    return res.status(404).json({ error: 'Maintenance record not found.' });
  }

  await run(
    `UPDATE maintenance_records SET
      diagnosis = ?,
      actions_taken = ?,
      resolution_notes = ?,
      updated_at = datetime('now')
     WHERE id = ?`,
    [
      diagnosis ? diagnosis.trim() : record.diagnosis,
      actionsTaken ? actionsTaken.trim() : record.actions_taken,
      resolutionNotes ? resolutionNotes.trim() : record.resolution_notes,
      recordId
    ]
  );

  await logAuditEvent({
    actorUserId: user.userId,
    action: 'MAINTENANCE_WORK_UPDATED',
    module: 'MAINTENANCE',
    entityType: 'maintenance_records',
    entityId: recordId,
    newValues: { diagnosis, actionsTaken, resolutionNotes }
  });

  return res.json({ message: 'Maintenance notes and diagnosis saved.' });
});

apiRouter.put('/maintenance/:id/complete', requireAuth, async (req: Request, res: Response) => {
  const user = (req as any).user;
  const recordId = Number(req.params.id);
  const { diagnosis, actionsTaken, resolutionNotes } = req.body;

  // Business Rule 8: Prevent completing without resolution information
  if (!diagnosis || !diagnosis.trim() || !actionsTaken || !actionsTaken.trim() || !resolutionNotes || !resolutionNotes.trim()) {
    return res.status(400).json({
      error: 'Diagnosis, actions taken, and resolution notes are required to formally complete a maintenance record.'
    });
  }

  const record = await queryOne('SELECT * FROM maintenance_records WHERE id = ?', [recordId]);
  if (!record) {
    return res.status(404).json({ error: 'Maintenance record not found.' });
  }

  if (record.maintenance_status === 'Completed') {
    return res.status(400).json({ error: 'Maintenance record is already marked as Completed.' });
  }

  // Ensure assigned technician
  const techId = record.assigned_technician_id || user.userId;

  await run(
    `UPDATE maintenance_records SET
      maintenance_status = 'Completed',
      assigned_technician_id = ?,
      diagnosis = COALESCE(?, diagnosis),
      actions_taken = ?,
      resolution_notes = ?,
      started_at = COALESCE(started_at, datetime('now')),
      completed_at = datetime('now'),
      updated_at = datetime('now')
     WHERE id = ?`,
    [
      techId,
      diagnosis.trim(),
      actionsTaken.trim(),
      resolutionNotes.trim(),
      recordId
    ]
  );

  // Business Rule 9: Recalculate asset status.
  // "A completed repair must not automatically mark an asset Operational if other unresolved maintenance issues still exist for the same asset."
  const otherUnresolved = await queryAll(
    `SELECT id, record_number FROM maintenance_records
     WHERE asset_id = ? AND id != ? AND maintenance_status IN ('Reported', 'In Progress')`,
    [record.asset_id, recordId]
  );

  const asset = await queryOne('SELECT * FROM assets WHERE id = ?', [record.asset_id]);
  let newAssetStatus = asset.status;

  if (asset && asset.status !== 'Retired') {
    if (otherUnresolved.length === 0) {
      // No active unresolved issues remain! Safe to return to Operational
      newAssetStatus = 'Operational';
      await run(`UPDATE assets SET status = 'Operational', updated_at = datetime('now') WHERE id = ?`, [record.asset_id]);
      await logAuditEvent({
        actorUserId: user.userId,
        action: 'ASSET_STATUS_AUTO_CHANGED',
        module: 'ASSETS',
        entityType: 'assets',
        entityId: record.asset_id,
        previousValues: { status: asset.status },
        newValues: { status: 'Operational', reason: `All active maintenance issues resolved.` }
      });
    } else {
      // Keep Under Maintenance because other active issues exist
      newAssetStatus = 'Under Maintenance';
    }
  }

  await logAuditEvent({
    actorUserId: user.userId,
    action: 'MAINTENANCE_REPAIR_COMPLETED',
    module: 'MAINTENANCE',
    entityType: 'maintenance_records',
    entityId: recordId,
    previousValues: { status: record.maintenance_status },
    newValues: {
      status: 'Completed',
      actionsTaken: actionsTaken.trim(),
      resolutionNotes: resolutionNotes.trim(),
      assetStatusAfterCompletion: newAssetStatus
    }
  });

  return res.json({
    message: `Maintenance ${record.record_number} marked as Completed.`,
    assetStatus: newAssetStatus,
    activeRemainingIssues: otherUnresolved.length
  });
});

apiRouter.put('/maintenance/:id/cancel', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const user = (req as any).user;
  const recordId = Number(req.params.id);
  const { reason } = req.body;

  if (!reason || !reason.trim()) {
    return res.status(400).json({ error: 'A cancellation reason is required for audit verification.' });
  }

  const record = await queryOne('SELECT * FROM maintenance_records WHERE id = ?', [recordId]);
  if (!record) {
    return res.status(404).json({ error: 'Maintenance record not found.' });
  }

  const cancelNote = `[CANCELLED BY ADMIN ${user.fullName}]: ${reason.trim()}`;
  await run(
    `UPDATE maintenance_records SET
      maintenance_status = 'Cancelled',
      resolution_notes = CASE WHEN resolution_notes IS NULL THEN ? ELSE resolution_notes || '\n\n' || ? END,
      updated_at = datetime('now')
     WHERE id = ?`,
    [cancelNote, cancelNote, recordId]
  );

  // Recalculate asset status
  const otherUnresolved = await queryAll(
    `SELECT id FROM maintenance_records WHERE asset_id = ? AND id != ? AND maintenance_status IN ('Reported', 'In Progress')`,
    [record.asset_id, recordId]
  );

  const asset = await queryOne('SELECT * FROM assets WHERE id = ?', [record.asset_id]);
  if (asset && asset.status === 'Under Maintenance' && otherUnresolved.length === 0) {
    await run(`UPDATE assets SET status = 'Operational', updated_at = datetime('now') WHERE id = ?`, [record.asset_id]);
  }

  await logAuditEvent({
    actorUserId: user.userId,
    action: 'MAINTENANCE_RECORD_CANCELLED',
    module: 'MAINTENANCE',
    entityType: 'maintenance_records',
    entityId: recordId,
    previousValues: { status: record.maintenance_status },
    newValues: { status: 'Cancelled', reason: reason.trim() }
  });

  return res.json({ message: 'Maintenance record has been cancelled.' });
});

// ==========================================
// 4. USER MANAGEMENT MODULE (ADMIN ONLY)
// ==========================================

apiRouter.get('/users', requireAuth, requireAdmin, async (_req: Request, res: Response) => {
  const users = await queryAll(
    `SELECT id, full_name, username, email, role, account_status, last_login_at, created_at, updated_at
     FROM users
     ORDER BY role ASC, full_name ASC`
  );
  const formattedUsers = users.map((u: any) => ({
    id: u.id,
    fullName: u.full_name,
    full_name: u.full_name,
    username: u.username,
    email: u.email,
    role: u.role,
    accountStatus: u.account_status,
    account_status: u.account_status,
    lastLoginAt: u.last_login_at,
    last_login_at: u.last_login_at,
    createdAt: u.created_at,
    created_at: u.created_at,
    updatedAt: u.updated_at,
    updated_at: u.updated_at
  }));
  return res.json({ users: formattedUsers });
});

apiRouter.post('/users', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const admin = (req as any).user;
  const fullName = req.body.fullName || req.body.full_name || req.body.name;
  const username = req.body.username;
  const email = req.body.email;
  const role = req.body.role || 'Technician';

  if (!fullName || !username || !email) {
    return res.status(400).json({ error: 'Full name, username, and email are required.' });
  }

  const validRole = role === 'Administrator' ? 'Administrator' : 'Technician';

  // Check unique username
  const existingUser = await queryOne('SELECT id FROM users WHERE LOWER(username) = LOWER(?)', [username.trim()]);
  if (existingUser) {
    return res.status(400).json({ error: `Username '${username}' is already in use.` });
  }

  // Check unique email
  const existingEmail = await queryOne('SELECT id FROM users WHERE LOWER(email) = LOWER(?)', [email.trim()]);
  if (existingEmail) {
    return res.status(400).json({ error: `Email address '${email}' is already registered.` });
  }

  const passHash = await hashPassword('default123');
  const result = await run(
    `INSERT INTO users (full_name, username, email, password_hash, must_change_password, role, account_status, created_at, updated_at)
     VALUES (?, ?, ?, ?, 1, ?, 'Active', datetime('now'), datetime('now'))`,
    [fullName.trim(), username.trim(), email.trim(), passHash, validRole]
  );

  const newUser = await queryOne(
    `SELECT id, full_name, username, email, role, account_status, created_at FROM users WHERE id = ?`,
    [result.lastInsertRowid]
  );

  await logAuditEvent({
    actorUserId: admin.userId,
    action: 'USER_CREATED',
    module: 'USERS',
    entityType: 'users',
    entityId: result.lastInsertRowid,
    newValues: { username: newUser.username, role: newUser.role, fullName: newUser.full_name }
  });

  const formattedNewUser = {
    id: newUser.id,
    fullName: newUser.full_name,
    full_name: newUser.full_name,
    username: newUser.username,
    email: newUser.email,
    role: newUser.role,
    accountStatus: newUser.account_status,
    account_status: newUser.account_status,
    createdAt: newUser.created_at,
    created_at: newUser.created_at
  };

  return res.status(201).json({ user: formattedNewUser, message: `${validRole} account created successfully.` });
});

apiRouter.put('/users/:id', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const admin = (req as any).user;
  const targetId = Number(req.params.id);
  const fullName = req.body.fullName || req.body.full_name || req.body.name;
  const email = req.body.email;
  const role = req.body.role;

  const target = await queryOne('SELECT * FROM users WHERE id = ?', [targetId]);
  if (!target) {
    return res.status(404).json({ error: 'User not found.' });
  }

  if (!fullName || !email) {
    return res.status(400).json({ error: 'Full name and email are required.' });
  }

  // Check email uniqueness if modified
  if (email.trim().toLowerCase() !== target.email.toLowerCase()) {
    const existing = await queryOne('SELECT id FROM users WHERE LOWER(email) = LOWER(?) AND id != ?', [email.trim(), targetId]);
    if (existing) {
      return res.status(400).json({ error: 'Email is already used by another account.' });
    }
  }

  // If role is being changed from Administrator, ensure at least one other active Admin exists
  if (target.role === 'Administrator' && role === 'Technician') {
    const adminCount = await queryOne(`SELECT COUNT(*) as count FROM users WHERE role = 'Administrator' AND account_status = 'Active' AND id != ?`, [targetId]);
    if (Number(adminCount?.count || 0) < 1) {
      return res.status(400).json({ error: 'Cannot demote the sole active Administrator account.' });
    }
  }

  const finalRole = role === 'Administrator' ? 'Administrator' : (role === 'Technician' ? 'Technician' : target.role);

  await run(
    `UPDATE users SET full_name = ?, email = ?, role = ?, updated_at = datetime('now') WHERE id = ?`,
    [fullName.trim(), email.trim(), finalRole, targetId]
  );

  const updated = await queryOne('SELECT id, full_name, username, email, role, account_status FROM users WHERE id = ?', [targetId]);

  await logAuditEvent({
    actorUserId: admin.userId,
    action: 'USER_UPDATED',
    module: 'USERS',
    entityType: 'users',
    entityId: targetId,
    previousValues: { fullName: target.full_name, email: target.email, role: target.role },
    newValues: { fullName: updated.full_name, email: updated.email, role: updated.role }
  });

  const formattedUpdated = {
    id: updated.id,
    fullName: updated.full_name,
    full_name: updated.full_name,
    username: updated.username,
    email: updated.email,
    role: updated.role,
    accountStatus: updated.account_status,
    account_status: updated.account_status
  };

  return res.json({ user: formattedUpdated, message: 'User information updated.' });
});

apiRouter.put('/users/:id/status', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const admin = (req as any).user;
  const targetId = Number(req.params.id);
  const accountStatus = req.body.accountStatus || req.body.status || req.body.account_status;

  if (accountStatus !== 'Active' && accountStatus !== 'Disabled') {
    return res.status(400).json({ error: "accountStatus must be 'Active' or 'Disabled'." });
  }

  const target = await queryOne('SELECT * FROM users WHERE id = ?', [targetId]);
  if (!target) {
    return res.status(404).json({ error: 'User not found.' });
  }

  // Business Rule: "Do not allow the last active Administrator account to be deactivated."
  if (target.role === 'Administrator' && accountStatus === 'Disabled') {
    const activeAdmins = await queryOne(
      `SELECT COUNT(*) as count FROM users WHERE role = 'Administrator' AND account_status = 'Active' AND id != ?`,
      [targetId]
    );
    if (Number(activeAdmins?.count || 0) < 1) {
      return res.status(400).json({ error: 'Security restriction: You cannot deactivate the only active Administrator account.' });
    }
  }

  await run(`UPDATE users SET account_status = ?, updated_at = datetime('now') WHERE id = ?`, [accountStatus, targetId]);

  await logAuditEvent({
    actorUserId: admin.userId,
    action: accountStatus === 'Active' ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
    module: 'USERS',
    entityType: 'users',
    entityId: targetId,
    previousValues: { accountStatus: target.account_status },
    newValues: { accountStatus }
  });

  return res.json({ message: `Account for ${target.username} has been ${accountStatus.toLowerCase()}.` });
});

apiRouter.post('/users/:id/reset-password', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const admin = (req as any).user;
  const targetId = Number(req.params.id);
  const { newPassword } = req.body;

  if (!newPassword || newPassword.length < 8) {
    return res.status(400).json({ error: 'New password must be at least 8 characters long.' });
  }

  const target = await queryOne('SELECT * FROM users WHERE id = ?', [targetId]);
  if (!target) {
    return res.status(404).json({ error: 'User not found.' });
  }

  const passHash = await hashPassword(newPassword);
  await run(`UPDATE users SET password_hash = ?, must_change_password = 1, updated_at = datetime('now') WHERE id = ?`, [passHash, targetId]);

  await logAuditEvent({
    actorUserId: admin.userId,
    action: 'USER_PASSWORD_RESET',
    module: 'USERS',
    entityType: 'users',
    entityId: targetId,
    newValues: { targetUsername: target.username }
  });

  return res.json({ message: `Password reset successfully for ${target.username}.` });
});

// ==========================================
// 5. AUDIT LOGS MODULE (ADMIN ONLY)
// ==========================================

apiRouter.get('/audit-logs', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const { module, action, userId, startDate, endDate, limit = '200' } = req.query;

  let query = `
    SELECT al.*, u.full_name as actor_name, u.username as actor_username, u.role as actor_role
    FROM audit_logs al
    LEFT JOIN users u ON al.actor_user_id = u.id
    WHERE 1=1
  `;
  const params: any[] = [];

  if (module) {
    query += ` AND al.module = ?`;
    params.push(String(module));
  }

  if (action) {
    query += ` AND al.action LIKE ?`;
    params.push(`%${String(action)}%`);
  }

  if (userId) {
    query += ` AND al.actor_user_id = ?`;
    params.push(Number(userId));
  }

  if (startDate) {
    query += ` AND al.created_at >= ?`;
    params.push(`${String(startDate)} 00:00:00`);
  }

  if (endDate) {
    query += ` AND al.created_at <= ?`;
    params.push(`${String(endDate)} 23:59:59`);
  }

  query += ` ORDER BY al.created_at DESC LIMIT ?`;
  params.push(Math.min(Number(limit) || 200, 500));

  const logs = await queryAll(query, params);
  const modules = await queryAll('SELECT DISTINCT module FROM audit_logs ORDER BY module ASC');
  const actors = await queryAll('SELECT DISTINCT u.id, u.full_name, u.username FROM audit_logs al JOIN users u ON al.actor_user_id = u.id ORDER BY u.full_name ASC');

  return res.json({
    logs,
    total: logs.length,
    modules: modules.map(m => m.module),
    actors
  });
});

// ==========================================
// 6. BACKUP & RESTORE MODULE (ADMIN ONLY)
// ==========================================

apiRouter.get('/backup', requireAuth, requireAdmin, async (_req: Request, res: Response) => {
  const backups = await queryAll(
    `SELECT b.*, u.full_name as created_by_name
     FROM backup_records b
     LEFT JOIN users u ON b.created_by_user_id = u.id
     ORDER BY b.created_at DESC`
  );

  const totalBackups = backups.length;
  const totalBytes = backups.reduce((acc, curr) => acc + (Number(curr.file_size) || 0), 0);
  const latestBackup = backups[0] || null;
  const latestTest = backups.find(b => b.restore_test_status !== 'Untested') || null;

  return res.json({
    backups,
    stats: {
      totalBackups,
      totalBytes,
      latestBackupDate: latestBackup ? latestBackup.created_at : null,
      latestRestoreTestDate: latestTest ? latestTest.restored_test_at : null,
      passedRestoreTests: backups.filter(b => b.restore_test_status === 'Passed').length
    }
  });
});

apiRouter.post('/backup/create', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const user = (req as any).user;
  const result = await createDatabaseBackup(user.userId);
  if (!result.success) {
    return res.status(500).json({ error: result.error });
  }
  return res.status(201).json({
    message: 'Timestamped database backup SQL dump generated successfully.',
    backup: result.backupRecord
  });
});

apiRouter.get('/backup/:id/download', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const backupId = Number(req.params.id);
  const backup = await queryOne('SELECT * FROM backup_records WHERE id = ?', [backupId]);
  if (!backup) {
    return res.status(404).json({ error: 'Backup record not found.' });
  }

  res.download(backup.storage_location, backup.filename, (err) => {
    if (err) {
      console.error('Download error:', err);
      if (!res.headersSent) {
        res.status(500).json({ error: 'Failed to stream backup file.' });
      }
    }
  });
});

apiRouter.post('/backup/:id/test-restore', requireAuth, requireAdmin, async (req: Request, res: Response) => {
  const user = (req as any).user;
  const backupId = Number(req.params.id);
  const result = await runIsolatedRestoreTest(backupId, user.userId);
  return res.json(result);
});

// ==========================================
// 7. DASHBOARDS (ROLE-BASED REAL DATABASE STATS)
// ==========================================

apiRouter.get('/dashboard/stats', requireAuth, async (req: Request, res: Response) => {
  const user = (req as any).user;

  // 1. Core Asset Counts
  const totalAssetsRow = await queryOne('SELECT COUNT(*) as count FROM assets');
  const operationalRow = await queryOne("SELECT COUNT(*) as count FROM assets WHERE status = 'Operational'");
  const underMaintenanceRow = await queryOne("SELECT COUNT(*) as count FROM assets WHERE status = 'Under Maintenance'");
  const outOfServiceRow = await queryOne("SELECT COUNT(*) as count FROM assets WHERE status = 'Out of Service'");
  const retiredRow = await queryOne("SELECT COUNT(*) as count FROM assets WHERE status = 'Retired'");
  const openTicketsRow = await queryOne(
    "SELECT COUNT(*) as count FROM maintenance_records WHERE maintenance_status IN ('Reported', 'In Progress')"
  );

  // 2. Asset Category Distribution
  const categoryDistribution = await queryAll(`
    SELECT category as name, COUNT(*) as count
    FROM assets
    GROUP BY category
    ORDER BY count DESC
  `);

  // 3. Asset Status Distribution (Doughnut data)
  const statusDistribution = [
    { name: 'Operational', value: Number(operationalRow?.count || 0), color: '#16A34A' },
    { name: 'Under Maintenance', value: Number(underMaintenanceRow?.count || 0), color: '#F59E0B' },
    { name: 'Out of Service', value: Number(outOfServiceRow?.count || 0), color: '#DC2626' },
    { name: 'Retired', value: Number(retiredRow?.count || 0), color: '#64748B' }
  ];

  // 4. Monthly Maintenance Activity (Bar/Line data)
  const maintenanceTrends = await queryAll(`
    SELECT
      strftime('%Y-%m', reported_at) as month,
      COUNT(*) as total,
      SUM(CASE WHEN maintenance_status = 'Completed' THEN 1 ELSE 0 END) as completed,
      SUM(CASE WHEN maintenance_status IN ('Reported', 'In Progress') THEN 1 ELSE 0 END) as open
    FROM maintenance_records
    GROUP BY strftime('%Y-%m', reported_at)
    ORDER BY month ASC
    LIMIT 6
  `);

  // 5. Recent Maintenance Records
  const recentMaintenance = await queryAll(`
    SELECT m.id, m.record_number, m.issue_title, m.priority, m.maintenance_status, m.reported_at,
      a.asset_code, a.equipment_name, a.laboratory_room,
      t.full_name as technician_name
    FROM maintenance_records m
    JOIN assets a ON m.asset_id = a.id
    LEFT JOIN users t ON m.assigned_technician_id = t.id
    ORDER BY m.reported_at DESC
    LIMIT 5
  `);

  if (user.role === 'Administrator') {
    const roomSummaries = await queryAll(`
      SELECT laboratory_room,
        COUNT(*) as total_assets,
        SUM(CASE WHEN status = 'Operational' THEN 1 ELSE 0 END) as operational,
        SUM(CASE WHEN status = 'Under Maintenance' THEN 1 ELSE 0 END) as under_maintenance,
        SUM(CASE WHEN status = 'Out of Service' THEN 1 ELSE 0 END) as out_of_service
      FROM assets
      GROUP BY laboratory_room
      ORDER BY laboratory_room ASC
    `);

    // Recent Administrative Activities (Audit logs)
    const recentAudit = await queryAll(`
      SELECT al.*, u.full_name as actor_name, u.role as actor_role
      FROM audit_logs al
      LEFT JOIN users u ON al.actor_user_id = u.id
      ORDER BY al.created_at DESC
      LIMIT 6
    `);

    // Recently Registered Assets
    const recentAssets = await queryAll(`
      SELECT a.*, u.full_name as created_by_name
      FROM assets a
      LEFT JOIN users u ON a.created_by_user_id = u.id
      ORDER BY a.created_at DESC
      LIMIT 5
    `);

    return res.json({
      role: 'Administrator',
      overview: {
        totalAssets: Number(totalAssetsRow?.count || 0),
        operationalAssets: Number(operationalRow?.count || 0),
        underMaintenance: Number(underMaintenanceRow?.count || 0),
        outOfService: Number(outOfServiceRow?.count || 0),
        retired: Number(retiredRow?.count || 0),
        openTickets: Number(openTicketsRow?.count || 0)
      },
      roomSummaries,
      statusDistribution,
      categoryDistribution,
      maintenanceTrends,
      recentMaintenance,
      recentAudit,
      recentAssets
    });
  } else {
    // Technician-specific dashboard metrics
    const myAssignedRow = await queryOne(
      `SELECT COUNT(*) as count FROM maintenance_records WHERE assigned_technician_id = ? AND maintenance_status IN ('Reported', 'In Progress')`,
      [user.userId]
    );

    const openIssuesRow = await queryOne(
      `SELECT COUNT(*) as count FROM maintenance_records WHERE maintenance_status IN ('Reported', 'In Progress')`
    );

    const completedRepairsRow = await queryOne(
      `SELECT COUNT(*) as count FROM maintenance_records WHERE assigned_technician_id = ? AND maintenance_status = 'Completed'`,
      [user.userId]
    );

    const myAssignedTasks = await queryAll(
      `SELECT m.*, a.asset_code, a.equipment_name, a.laboratory_room, a.category as asset_category
       FROM maintenance_records m
       JOIN assets a ON m.asset_id = a.id
       WHERE m.assigned_technician_id = ? AND m.maintenance_status IN ('Reported', 'In Progress')
       ORDER BY CASE m.priority WHEN 'High' THEN 1 WHEN 'Medium' THEN 2 ELSE 3 END, m.reported_at ASC`,
      [user.userId]
    );

    const attentionAssets = await queryAll(
      `SELECT a.*,
        (SELECT COUNT(*) FROM maintenance_records m WHERE m.asset_id = a.id AND m.maintenance_status IN ('Reported', 'In Progress')) as open_issues
       FROM assets a
       WHERE a.status IN ('Under Maintenance', 'Out of Service')
       ORDER BY a.status DESC, open_issues DESC
       LIMIT 6`
    );

    return res.json({
      role: 'Technician',
      overview: {
        assetsUnderMaintenance: Number(underMaintenanceRow?.count || 0),
        myAssignedMaintenance: Number(myAssignedRow?.count || 0),
        openMaintenanceIssues: Number(openIssuesRow?.count || 0),
        completedRepairs: Number(completedRepairsRow?.count || 0)
      },
      myAssignedTasks,
      recentMaintenance,
      attentionAssets,
      maintenanceTrends
    });
  }
});

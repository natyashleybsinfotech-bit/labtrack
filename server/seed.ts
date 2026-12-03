import { queryOne, run } from './dbHelper.js';
import { hashPassword } from './auth.js';
import { logAuditEvent } from './audit.js';

export async function ensureInitialSeed(force: boolean = false): Promise<{ seeded: boolean; message: string }> {
  const existingUsers = await queryOne('SELECT COUNT(*) as count FROM users');
  const userCount = Number(existingUsers?.count || 0);

  if (userCount > 0 && !force) {
    return { seeded: false, message: 'Database already initialized with user accounts.' };
  }

  // 1. Create Default Administrator & Technicians
  const adminPassHash = await hashPassword('admin123');
  const techPassHash = await hashPassword('ash123');

  // Insert Admin
  const adminRes = await run(
    `INSERT INTO users (full_name, username, email, password_hash, role, account_status, created_at, updated_at)
     VALUES (?, ?, ?, ?, 'Administrator', 'Active', datetime('now', '-30 days'), datetime('now'))`,
    ['System Administrator', 'admin', 'admin', adminPassHash]
  );
  const adminId = adminRes.lastInsertRowid;

  // Insert the default Technician
  const techRes = await run(
    `INSERT INTO users (full_name, username, email, password_hash, must_change_password, role, account_status, created_at, updated_at)
     VALUES (?, ?, ?, ?, 1, 'Technician', 'Active', datetime('now', '-28 days'), datetime('now'))`,
    ['Ash Technician', 'ash.tech', 'ash.tech', techPassHash]
  );
  const techId = techRes.lastInsertRowid;

  await logAuditEvent({
    actorUserId: adminId,
    action: 'SYSTEM_INITIALIZED',
    module: 'SYSTEM',
    entityType: 'users',
    entityId: adminId,
    newValues: { message: 'LabTrack system accounts and master security parameters initialized.' }
  });

  // 2. Sample Assets (only seeded if SEED_SAMPLE_ASSETS is explicitly set)
  if (process.env.SEED_SAMPLE_ASSETS !== 'true') {
    return {
      seeded: true,
      message: 'System Administrator and Technician accounts initialized in database. Assets and maintenance kept clean at zero for presentation.'
    };
  }

  const sampleAssets = [
    {
      code: 'AST-LAB1-001',
      name: 'Desktop Workstation 01',
      category: 'Desktop Computer',
      brand: 'Dell',
      model: 'OptiPlex 7090 Tower',
      serial: 'DL-7090-001A',
      lab: 'Computer Lab 101',
      ws: 'WS-01',
      specs: 'Intel Core i7-11700, 16GB DDR4 RAM, 512GB NVMe SSD, Windows 11 Pro',
      date: '2024-01-15',
      status: 'Operational'
    },
    {
      code: 'AST-LAB1-002',
      name: 'Desktop Workstation 02',
      category: 'Desktop Computer',
      brand: 'Dell',
      model: 'OptiPlex 7090 Tower',
      serial: 'DL-7090-002B',
      lab: 'Computer Lab 101',
      ws: 'WS-02',
      specs: 'Intel Core i7-11700, 16GB DDR4 RAM, 512GB NVMe SSD, Windows 11 Pro',
      date: '2024-01-15',
      status: 'Operational'
    },
    {
      code: 'AST-LAB1-003',
      name: 'Desktop Workstation 03',
      category: 'Desktop Computer',
      brand: 'Dell',
      model: 'OptiPlex 7090 Tower',
      serial: 'DL-7090-003C',
      lab: 'Computer Lab 101',
      ws: 'WS-03',
      specs: 'Intel Core i7-11700, 16GB DDR4 RAM, 512GB NVMe SSD, Windows 11 Pro',
      date: '2024-01-15',
      status: 'Under Maintenance'
    },
    {
      code: 'AST-LAB1-004',
      name: 'Desktop Workstation 04',
      category: 'Desktop Computer',
      brand: 'Dell',
      model: 'OptiPlex 7090 Tower',
      serial: 'DL-7090-004D',
      lab: 'Computer Lab 101',
      ws: 'WS-04',
      specs: 'Intel Core i7-11700, 16GB DDR4 RAM, 512GB NVMe SSD, Windows 11 Pro',
      date: '2024-01-15',
      status: 'Operational'
    },
    {
      code: 'AST-LAB1-005',
      name: 'Desktop Workstation 05',
      category: 'Desktop Computer',
      brand: 'Dell',
      model: 'OptiPlex 7090 Tower',
      serial: 'DL-7090-005E',
      lab: 'Computer Lab 101',
      ws: 'WS-05',
      specs: 'Intel Core i7-11700, 16GB DDR4 RAM, 512GB NVMe SSD, Windows 11 Pro',
      date: '2024-01-15',
      status: 'Operational'
    },
    {
      code: 'AST-LAB1-PRN',
      name: 'Network Laser Printer 01',
      category: 'Printer',
      brand: 'HP',
      model: 'LaserJet Enterprise M507x',
      serial: 'HP-LJM507-9921',
      lab: 'Computer Lab 101',
      ws: 'Front Desk',
      specs: 'Gigabit Ethernet, Duplex Printing, 45 ppm, 1200x1200dpi',
      date: '2023-08-20',
      status: 'Under Maintenance'
    },
    {
      code: 'AST-LAB2-001',
      name: 'Networking Workstation 01',
      category: 'Desktop Computer',
      brand: 'Lenovo',
      model: 'ThinkCentre M90t Gen 3',
      serial: 'LN-TC90-1011',
      lab: 'Networking Lab 102',
      ws: 'NET-01',
      specs: 'Intel Core i9-12900, 32GB RAM, Dual Gigabit NICs, Ubuntu Linux 22.04 LTS',
      date: '2024-03-10',
      status: 'Operational'
    },
    {
      code: 'AST-LAB2-002',
      name: 'Networking Workstation 02',
      category: 'Desktop Computer',
      brand: 'Lenovo',
      model: 'ThinkCentre M90t Gen 3',
      serial: 'LN-TC90-1012',
      lab: 'Networking Lab 102',
      ws: 'NET-02',
      specs: 'Intel Core i9-12900, 32GB RAM, Dual Gigabit NICs, Ubuntu Linux 22.04 LTS',
      date: '2024-03-10',
      status: 'Operational'
    },
    {
      code: 'AST-LAB2-SW1',
      name: 'Cisco 24-Port Managed Switch',
      category: 'Network Equipment',
      brand: 'Cisco',
      model: 'Catalyst 2960-X Series',
      serial: 'CS-CAT2960-4491',
      lab: 'Networking Lab 102',
      ws: 'Rack A1',
      specs: '24x 10/100/1000 PoE+ Ports, 4x 1G SFP uplinks, Layer 2/3 Enterprise',
      date: '2023-05-12',
      status: 'Under Maintenance'
    },
    {
      code: 'AST-LAB3-001',
      name: 'Graphics Workstation 01',
      category: 'Workstation',
      brand: 'HP',
      model: 'Z2 G9 Tower Workstation',
      serial: 'HP-Z2G9-7701',
      lab: 'Multimedia Lab 201',
      ws: 'GFX-01',
      specs: 'Intel Core i7-13700K, 64GB DDR5, NVIDIA RTX A4000 16GB, 2TB PCIe Gen4 SSD',
      date: '2024-06-01',
      status: 'Operational'
    },
    {
      code: 'AST-LAB3-002',
      name: 'Graphics Workstation 02',
      category: 'Workstation',
      brand: 'HP',
      model: 'Z2 G9 Tower Workstation',
      serial: 'HP-Z2G9-7702',
      lab: 'Multimedia Lab 201',
      ws: 'GFX-02',
      specs: 'Intel Core i7-13700K, 64GB DDR5, NVIDIA RTX A4000 16GB, 2TB PCIe Gen4 SSD',
      date: '2024-06-01',
      status: 'Out of Service'
    },
    {
      code: 'AST-LAB3-MON1',
      name: 'Color-Accurate ProArt Monitor 01',
      category: 'Monitor',
      brand: 'ASUS',
      model: 'ProArt Display PA278CV',
      serial: 'AS-PA278-8831',
      lab: 'Multimedia Lab 201',
      ws: 'GFX-01',
      specs: '27-inch 1440p IPS, 100% sRGB, Calman Verified, USB-C 65W PD',
      date: '2024-06-01',
      status: 'Operational'
    },
    {
      code: 'AST-LAB3-MON2',
      name: 'Color-Accurate ProArt Monitor 02',
      category: 'Monitor',
      brand: 'ASUS',
      model: 'ProArt Display PA278CV',
      serial: 'AS-PA278-8832',
      lab: 'Multimedia Lab 201',
      ws: 'GFX-02',
      specs: '27-inch 1440p IPS, 100% sRGB, Calman Verified, USB-C 65W PD',
      date: '2024-06-01',
      status: 'Under Maintenance'
    },
    {
      code: 'AST-LAB1-DISP',
      name: 'Interactive Smart Board Display',
      category: 'Display / AV',
      brand: 'ViewSonic',
      model: 'ViewBoard IFP6550-3',
      serial: 'VS-IFP65-2023',
      lab: 'Computer Lab 101',
      ws: 'Instructor Podium',
      specs: '65" 4K UHD Ultra Fine Touch, 20-point multi-touch, Android 9.0 Embedded',
      date: '2023-09-15',
      status: 'Operational'
    },
    {
      code: 'AST-SRV-001',
      name: 'Lab Domain Controller Server',
      category: 'Server',
      brand: 'Dell',
      model: 'PowerEdge R650xs Rack Server',
      serial: 'DL-R650-9941',
      lab: 'Server Room',
      ws: 'Rack Central-01',
      specs: '2x Intel Xeon Silver 4314, 128GB ECC RAM, 4x 1.92TB SAS SSD RAID 10',
      date: '2023-01-10',
      status: 'Operational'
    },
    {
      code: 'AST-SRV-UPS',
      name: 'APC Smart-UPS 3000VA',
      category: 'Power / UPS',
      brand: 'APC',
      model: 'Smart-UPS X 3000VA Rackmount',
      serial: 'APC-SU3000-5512',
      lab: 'Server Room',
      ws: 'Rack Central-02',
      specs: '2700 Watts / 3000 VA, Pure Sine Wave, Extended Run Option',
      date: '2022-11-05',
      status: 'Operational'
    },
    {
      code: 'AST-LAB1-OLD',
      name: 'Legacy Desktop Unit 99',
      category: 'Desktop Computer',
      brand: 'HP',
      model: 'Compaq 6200 Pro Microtower',
      serial: 'HP-CP62-0099',
      lab: 'Computer Lab 101',
      ws: 'Storage Bay',
      specs: 'Intel Core i3-2100, 4GB DDR3, 500GB HDD, Windows 7 (Decommissioned)',
      date: '2017-04-10',
      status: 'Retired'
    },
    {
      code: 'AST-LAB2-003',
      name: 'Networking Workstation 03',
      category: 'Desktop Computer',
      brand: 'Lenovo',
      model: 'ThinkCentre M90t Gen 3',
      serial: 'LN-TC90-1013',
      lab: 'Networking Lab 102',
      ws: 'NET-03',
      specs: 'Intel Core i9-12900, 32GB RAM, Dual Gigabit NICs, Ubuntu Linux 22.04 LTS',
      date: '2024-03-10',
      status: 'Out of Service'
    }
  ];

  const assetIdMap = new Map<string, number>();

  for (const a of sampleAssets) {
    const res = await run(
      `INSERT INTO assets (asset_code, equipment_name, category, brand, model, serial_number, laboratory_room, workstation_number, specifications, acquisition_date, status, created_by_user_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now', '-20 days'), datetime('now'))`,
      [a.code, a.name, a.category, a.brand, a.model, a.serial, a.lab, a.ws, a.specs, a.date, a.status, adminId]
    );
    assetIdMap.set(a.code, res.lastInsertRowid);
  }

  // 3. Maintenance Records (10 realistic records)
  const sampleRecords = [
    {
      recordNum: 'MNT-2026-001',
      assetCode: 'AST-LAB1-001',
      reporterId: adminId,
      techId,
      title: 'Intermittent BSOD on startup (Memory Fault)',
      desc: 'System displays MEMORY_MANAGEMENT stop code during morning boot sequence in Lab 101.',
      priority: 'Medium',
      status: 'Completed',
      diagnosis: 'Faulty DDR4 8GB memory module in slot 2 confirmed via MemTest86 diagnostic suite.',
      actions: 'Replaced defective DIMM with spare OEM Crucial 8GB DDR4 module. Ran 4-pass memory stability stress test with 0 errors.',
      notes: 'Hardware operational test passed. Workstation returned to service.',
      reportedAt: "datetime('now', '-14 days')",
      startedAt: "datetime('now', '-13 days')",
      completedAt: "datetime('now', '-12 days')"
    },
    {
      recordNum: 'MNT-2026-002',
      assetCode: 'AST-LAB1-PRN',
      reporterId: adminId,
      techId,
      title: 'Repeated paper jam in Tray 2 & loud roller grinding noise',
      desc: 'Instructor reported high-frequency paper jams when printing exam batches. Pickup rollers appear glazed.',
      priority: 'High',
      status: 'In Progress',
      diagnosis: 'Feed and separation rollers worn down past operational tolerance. Dust buildup in optical sensors.',
      actions: 'Cleaned internal transport path. Waiting on replacement roller kit HP RM2-5678.',
      notes: 'Temporary bypass tray 1 configured for essential faculty jobs.',
      reportedAt: "datetime('now', '-3 days')",
      startedAt: "datetime('now', '-2 days')",
      completedAt: null
    },
    {
      recordNum: 'MNT-2026-003',
      assetCode: 'AST-LAB3-002',
      reporterId: adminId,
      techId: null,
      title: 'GPU fan failure and severe thermal throttling during 3D rendering',
      desc: 'Workstation abruptly shuts down under Blender GPU rendering workload. High pitched rattling noise from case.',
      priority: 'High',
      status: 'Reported',
      diagnosis: null,
      actions: null,
      notes: null,
      reportedAt: "datetime('now', '-1 days')",
      startedAt: null,
      completedAt: null
    },
    {
      recordNum: 'MNT-2026-004',
      assetCode: 'AST-LAB3-MON2',
      reporterId: techId,
      techId,
      title: 'Intermittent screen flicker and color banding via DisplayPort',
      desc: 'Display randomly goes blank for 2 seconds every few minutes. HDMI cable works but caps at 60Hz.',
      priority: 'Medium',
      status: 'In Progress',
      diagnosis: 'Damaged DP 1.4 port pin housing and bent connector pin on monitor side.',
      actions: 'Disassembled rear I/O shield, realigned port housing, replaced cable with certified VESA DP cable.',
      notes: 'Currently undergoing 4-hour burn-in test at native 1440p 75Hz.',
      reportedAt: "datetime('now', '-4 days')",
      startedAt: "datetime('now', '-3 days')",
      completedAt: null
    },
    {
      recordNum: 'MNT-2026-005',
      assetCode: 'AST-LAB1-002',
      reporterId: adminId,
      techId,
      title: 'Scheduled semi-annual dust cleaning & CPU thermal paste repaste',
      desc: 'Preventative maintenance cycle for Lab 101 workstation batch.',
      priority: 'Low',
      status: 'Completed',
      diagnosis: 'Moderate heatsink dust accumulation; thermal compound had hardened.',
      actions: 'Compressed air cleaning of heatsink fins, chassis intake, and PSU. Applied Arctic MX-4 compound.',
      notes: 'Idle temperature dropped from 48°C to 34°C. Full load stabilized at 68°C.',
      reportedAt: "datetime('now', '-18 days')",
      startedAt: "datetime('now', '-18 days')",
      completedAt: "datetime('now', '-17 days')"
    },
    {
      recordNum: 'MNT-2026-006',
      assetCode: 'AST-LAB1-003',
      reporterId: techId,
      techId,
      title: 'SMART failure warning on primary OS NVMe drive',
      desc: 'CrystalDiskInfo alert: Available spare degraded below 10%, reallocated sectors detected.',
      priority: 'High',
      status: 'In Progress',
      diagnosis: 'Drive wear level critical. Flash NAND block degradation.',
      actions: 'Created disk image backup to department NAS. Installed replacement Samsung 980 Pro 500GB SSD.',
      notes: 'Currently restoring system image and verifying BitLocker encryption keys.',
      reportedAt: "datetime('now', '-2 days')",
      startedAt: "datetime('now', '-1 days')",
      completedAt: null
    },
    {
      recordNum: 'MNT-2026-007',
      assetCode: 'AST-LAB2-SW1',
      reporterId: adminId,
      techId,
      title: 'Port 12 and 14 PoE negotiation failure and link drop',
      desc: 'Access points connected to switch ports 12 and 14 power cycle intermittently.',
      priority: 'Medium',
      status: 'In Progress',
      diagnosis: 'PoE power budget threshold exceeded on ASIC controller module.',
      actions: 'Rebalanced PoE priority queues on Cisco IOS, adjusted LLDP power negotiation limits.',
      notes: 'Monitoring port status logs for 48 hours before closing.',
      reportedAt: "datetime('now', '-2 days')",
      startedAt: "datetime('now', '-1 days')",
      completedAt: null
    },
    {
      recordNum: 'MNT-2026-008',
      assetCode: 'AST-LAB2-003',
      reporterId: techId,
      techId: null,
      title: 'Power supply failure — No LED power indicator, zero fan spin',
      desc: 'Workstation will not power on. Paperclip PSU test fails to spin up fan.',
      priority: 'High',
      status: 'Reported',
      diagnosis: null,
      actions: null,
      notes: null,
      reportedAt: "datetime('now', '-6 hours')",
      startedAt: null,
      completedAt: null
    },
    {
      recordNum: 'MNT-2026-009',
      assetCode: 'AST-SRV-UPS',
      reporterId: adminId,
      techId,
      title: 'Battery replacement warning alarm triggered',
      desc: 'Front panel red LED illuminated; battery self-test failed with error code bAt-FL.',
      priority: 'High',
      status: 'Completed',
      diagnosis: 'Internal lead-acid battery cartridge RBC140 reached end of 3-year service life.',
      actions: 'Hot-swapped fresh APC replacement battery pack while server load remained online without interruption.',
      notes: 'Initiated manual calibration test. Battery health reported at 100% capacity.',
      reportedAt: "datetime('now', '-22 days')",
      startedAt: "datetime('now', '-22 days')",
      completedAt: "datetime('now', '-21 days')"
    },
    {
      recordNum: 'MNT-2026-010',
      assetCode: 'AST-LAB1-004',
      reporterId: techId,
      techId,
      title: 'Headphone jack audio static reported by student',
      desc: 'Audio crackles when 3.5mm plug is rotated.',
      priority: 'Low',
      status: 'Cancelled',
      diagnosis: 'Issue was determined to be a damaged third-party student headset cable, not the computer audio port.',
      actions: 'Tested workstation audio jack with reference Sony studio headphones; pristine signal with 0 distortion.',
      notes: 'Ticket cancelled as invalid equipment fault. Hardware verified functional.',
      reportedAt: "datetime('now', '-8 days')",
      startedAt: "datetime('now', '-8 days')",
      completedAt: null
    }
  ];

  for (const m of sampleRecords) {
    const assetId = assetIdMap.get(m.assetCode);
    if (!assetId) continue;

    const res = await run(
      `INSERT INTO maintenance_records (
        record_number, asset_id, reported_by_user_id, assigned_technician_id,
        issue_title, issue_description, priority, maintenance_status,
        diagnosis, actions_taken, resolution_notes,
        reported_at, started_at, completed_at, updated_at
      ) VALUES (
        ?, ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, ?,
        ${m.reportedAt}, ${m.startedAt ? m.startedAt : 'NULL'}, ${m.completedAt ? m.completedAt : 'NULL'}, datetime('now')
      )`,
      [
        m.recordNum, assetId, m.reporterId, m.techId,
        m.title, m.desc, m.priority, m.status,
        m.diagnosis, m.actions, m.notes
      ]
    );

    await logAuditEvent({
      actorUserId: m.reporterId,
      action: 'MAINTENANCE_RECORD_CREATED',
      module: 'MAINTENANCE',
      entityType: 'maintenance_records',
      entityId: res.lastInsertRowid,
      newValues: { recordNumber: m.recordNum, assetCode: m.assetCode, issueTitle: m.title, status: m.status }
    });
  }

  return { seeded: true, message: 'Sample dataset successfully seeded with 1 Admin, 2 Technicians, 18 Assets, and 10 Maintenance records.' };
}

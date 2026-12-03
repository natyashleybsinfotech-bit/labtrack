const BASE = 'http://localhost:3000/api';

async function testScenario() {
  console.log('=== STARTING LABTRACK END-TO-END VERIFICATION ===\n');

  // Step 1: Initialize Database & Seed
  console.log('[Step 1] Initializing persistent database and demo seed...');
  const seedRes = await fetch(`${BASE}/system/seed`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ force: false })
  });
  const seedData = await seedRes.json();
  console.log('Seed result:', seedData);

  // Step 2: Login as Administrator
  console.log('\n[Step 2] Logging in as Administrator (admin)...');
  const adminLoginRes = await fetch(`${BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: 'admin', password: 'admin123' })
  });
  const adminLogin = await adminLoginRes.json();
  if (!adminLogin.token) {
    throw new Error('Admin login failed: ' + JSON.stringify(adminLogin));
  }
  const adminToken = adminLogin.token;
  console.log(`Admin authenticated successfully: ${adminLogin.user.fullName} (${adminLogin.user.role})`);

  // Step 3: Register a new Computer Lab Asset
  console.log('\n[Step 3] Registering a new laboratory asset as Admin...');
  const newAssetCode = `AST-TEST-${Date.now().toString().slice(-4)}`;
  const assetRes = await fetch(`${BASE}/assets`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-session-token': adminToken
    },
    body: JSON.stringify({
      assetCode: newAssetCode,
      equipmentName: 'Test Laboratory Workstation Alpha',
      category: 'Desktop Computer',
      brand: 'Lenovo',
      model: 'ThinkCentre M70q Tiny',
      serialNumber: `SN-TEST-${Date.now().toString().slice(-6)}`,
      laboratoryRoom: 'Computer Lab 101',
      workstationNumber: 'WS-TEST-99',
      specifications: 'Intel Core i5-12500T, 16GB RAM, 512GB SSD, Windows 11 Enterprise',
      acquisitionDate: '2026-10-15',
      status: 'Operational'
    })
  });
  const assetData = await assetRes.json();
  if (!assetData.asset) {
    throw new Error('Asset registration failed: ' + JSON.stringify(assetData));
  }
  const createdAssetId = assetData.asset.id;
  console.log(`Asset registered successfully: ID ${createdAssetId}, Code: ${assetData.asset.asset_code}, Status: ${assetData.asset.status}`);

  // Test: Duplicate asset code rejection
  console.log('\n[Edge Case Test] Testing duplicate asset code validation...');
  const dupRes = await fetch(`${BASE}/assets`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-session-token': adminToken
    },
    body: JSON.stringify({
      assetCode: newAssetCode,
      equipmentName: 'Duplicate Asset',
      category: 'Desktop Computer',
      laboratoryRoom: 'Computer Lab 101'
    })
  });
  const dupData = await dupRes.json();
  console.log(`Duplicate rejection verified: Status ${dupRes.status}, Error: "${dupData.error}"`);
  if (dupRes.status !== 400) throw new Error('Duplicate check failed to reject!');

  const duplicateImportRes = await fetch(`${BASE}/assets/import`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-session-token': adminToken
    },
    body: JSON.stringify({
      assets: [{
        assetCode: newAssetCode,
        equipmentName: 'Duplicate CSV Asset',
        category: 'Desktop Computer',
        laboratoryRoom: 'Computer Lab 101',
        status: 'Operational'
      }]
    })
  });
  if (duplicateImportRes.status !== 400) throw new Error('CSV import failed to reject a duplicate asset code.');

  // Step 4: Create a Technician account
  console.log('\n[Step 4] Creating a new Technician account...');
  const techUsername = `tech.test_${Date.now().toString().slice(-4)}`;
  const techEmail = `${techUsername}@labtrack.edu`;
  const techPass = 'TechTest@2026Pass!';
  const createTechRes = await fetch(`${BASE}/users`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-session-token': adminToken
    },
    body: JSON.stringify({
      fullName: 'Marcus Vance',
      username: techUsername,
      email: techEmail,
      role: 'Technician'
    })
  });
  const techUserData = await createTechRes.json();
  if (!techUserData.user) {
    throw new Error('Technician creation failed: ' + JSON.stringify(techUserData));
  }
  const createdTechId = techUserData.user.id;
  console.log(`Technician account created: ID ${createdTechId}, ${techUserData.user.fullName} (@${techUserData.user.username})`);

  // Step 5: Login as the new Technician
  console.log('\n[Step 5] Authenticating as newly created Technician...');
  const techLoginRes = await fetch(`${BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: techUsername, password: 'default123' })
  });
  const techLogin = await techLoginRes.json();
  const techToken = techLogin.token;
  console.log(`Technician authenticated: ${techLogin.user.fullName} (${techLogin.user.role})`);

  // Newly created accounts must change their default password before using the system
  const passwordChangeRes = await fetch(`${BASE}/auth/change-password`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'x-session-token': techToken
    },
    body: JSON.stringify({ currentPassword: 'default123', newPassword: techPass })
  });
  if (!passwordChangeRes.ok) {
    throw new Error('Technician password change failed: ' + JSON.stringify(await passwordChangeRes.json()));
  }

  // Step 6: Verify Technician CANNOT access Admin-only functions
  console.log('\n[Step 6] Security Check: Verifying Technician cannot access Admin-only endpoints...');
  const adminOnlyEndpoints = [
    { name: 'GET /users', url: `${BASE}/users`, method: 'GET' },
    { name: 'GET /backup', url: `${BASE}/backup`, method: 'GET' },
    { name: 'GET /audit-logs', url: `${BASE}/audit-logs`, method: 'GET' },
    { name: 'POST /assets', url: `${BASE}/assets`, method: 'POST', body: { assetCode: 'FAIL', equipmentName: 'X', category: 'Y', laboratoryRoom: 'Z' } }
  ];

  for (const ep of adminOnlyEndpoints) {
    const res = await fetch(ep.url, {
      method: ep.method,
      headers: {
        'Content-Type': 'application/json',
        'x-session-token': techToken
      },
      body: ep.body ? JSON.stringify(ep.body) : undefined
    });
    const data = await res.json();
    console.log(`- ${ep.name} returned HTTP ${res.status}: "${data.error}"`);
    if (res.status !== 403) {
      throw new Error(`Security breach! Technician accessed ${ep.name} with HTTP ${res.status}`);
    }
  }

  // Step 7: Create a Maintenance Report for the registered computer
  console.log('\n[Step 7] Creating maintenance ticket for the registered asset as Technician...');
  const dueDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const maintRes = await fetch(`${BASE}/maintenance`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-session-token': techToken
    },
    body: JSON.stringify({
      assetId: createdAssetId,
      issueTitle: 'Display output artifacts and GPU intermittent freeze',
      issueDescription: 'Screen exhibits pink horizontal lines under load in Lab 101. Student report verified.',
      priority: 'High',
      dueDate,
      assignedTechnicianId: createdTechId
    })
  });
  const maintData = await maintRes.json();
  if (!maintData.record) {
    throw new Error('Maintenance creation failed: ' + JSON.stringify(maintData));
  }
  if (maintData.record.due_date?.slice(0, 10) !== dueDate) {
    throw new Error(`Maintenance due date was not saved. Expected ${dueDate}, got ${maintData.record.due_date}`);
  }
  const maintRecordId = maintData.record.id;
  const recordNum = maintData.record.record_number;
  console.log(`Maintenance ticket created: ${recordNum} (ID: ${maintRecordId}), Status: ${maintData.record.maintenance_status}`);

  // Step 8: Confirm asset condition changed to 'Under Maintenance'
  console.log('\n[Step 8] Verifying asset status auto-transitioned to "Under Maintenance"...');
  const verifyAssetRes1 = await fetch(`${BASE}/assets/${createdAssetId}`, {
    headers: { 'x-session-token': techToken }
  });
  const verifyAsset1 = await verifyAssetRes1.json();
  console.log(`Asset condition after ticket creation: "${verifyAsset1.asset.status}"`);
  if (verifyAsset1.asset.status !== 'Under Maintenance') {
    throw new Error(`Business rule violation! Expected "Under Maintenance", got "${verifyAsset1.asset.status}"`);
  }

  // Step 9: Start maintenance and save repair notes
  console.log('\n[Step 9] Starting maintenance and recording diagnostic inspection notes...');
  const startRes = await fetch(`${BASE}/maintenance/${maintRecordId}/start`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'x-session-token': techToken
    },
    body: JSON.stringify({
      diagnosis: 'Inspection revealed thermal paste degradation and loose PCIe riser card connection.',
      notes: 'Cleaned contacts with isopropyl alcohol. Preparing Arctic MX-4 thermal paste application.'
    })
  });
  console.log('Start maintenance result:', await startRes.json());

  // Save Progress
  console.log('Saving progress update...');
  const progressRes = await fetch(`${BASE}/maintenance/${maintRecordId}/progress`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'x-session-token': techToken
    },
    body: JSON.stringify({
      diagnosis: 'Confirmed loose PCIe connector caused VRAM clock degradation.',
      actionsTaken: 'Reseated PCIe card, fastened bracket screw, repasted GPU heatsink.',
      resolutionNotes: 'Ran FurMark GPU stress benchmark for 30 minutes. Temperatures stabilized at 62°C with 0 artifacts.'
    })
  });
  console.log('Progress update result:', await progressRes.json());

  // Step 10: Complete the maintenance record
  console.log('\n[Step 10] Completing maintenance repair...');
  const incompleteCompletionRes = await fetch(`${BASE}/maintenance/${maintRecordId}/complete`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'x-session-token': techToken
    },
    body: JSON.stringify({
      diagnosis: '',
      actionsTaken: 'Test action',
      resolutionNotes: 'Test resolution'
    })
  });
  if (incompleteCompletionRes.status !== 400) {
    throw new Error('Repair completion must reject missing diagnosis.');
  }

  const completeRes = await fetch(`${BASE}/maintenance/${maintRecordId}/complete`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'x-session-token': techToken
    },
    body: JSON.stringify({
      diagnosis: 'Confirmed loose PCIe connector caused VRAM clock degradation.',
      actionsTaken: 'Reseated PCIe card, fastened bracket screw, repasted GPU heatsink.',
      resolutionNotes: 'Ran FurMark GPU stress benchmark for 30 minutes. Temperatures stabilized at 62°C with 0 artifacts.'
    })
  });
  const completeData = await completeRes.json();
  console.log('Completion result:', completeData);

  // Step 11: Confirm repair is added to asset maintenance history
  console.log('\n[Step 11] Checking asset maintenance history list...');
  const histRes = await fetch(`${BASE}/assets/${createdAssetId}/maintenance`, {
    headers: { 'x-session-token': techToken }
  });
  const histData = await histRes.json();
  console.log(`Maintenance history entries for asset: ${histData.records.length}`);
  const foundRec = histData.records.find((r: any) => r.id === maintRecordId);
  if (!foundRec || foundRec.maintenance_status !== 'Completed') {
    throw new Error('Completed ticket not found in asset history!');
  }

  // Step 12: Confirm asset returns to 'Operational'
  console.log('\n[Step 12] Verifying asset status auto-recalculated to "Operational"...');
  const verifyAssetRes2 = await fetch(`${BASE}/assets/${createdAssetId}`, {
    headers: { 'x-session-token': techToken }
  });
  const verifyAsset2 = await verifyAssetRes2.json();
  console.log(`Asset condition after completion: "${verifyAsset2.asset.status}"`);
  if (verifyAsset2.asset.status !== 'Operational') {
    throw new Error(`Business rule violation! Expected "Operational", got "${verifyAsset2.asset.status}"`);
  }

  // Step 13 & 14: Login as Administrator and Review Audit Logs
  console.log('\n[Step 13 & 14] Reviewing audit logs as Administrator...');
  const auditRes = await fetch(`${BASE}/audit-logs?limit=10`, {
    headers: { 'x-session-token': adminToken }
  });
  const auditData = await auditRes.json();
  console.log(`Retrieved ${auditData.logs.length} recent audit logs.`);
  console.log('Sample audit log entries:');
  for (const log of auditData.logs.slice(0, 4)) {
    console.log(`- [${log.module}] ${log.action} by ${log.actor_name || 'System'} at ${log.created_at}`);
  }

  // Step 15: Create an actual timestamped database backup
  console.log('\n[Step 15] Creating database backup SQL dump...');
  const backupRes = await fetch(`${BASE}/backup/create`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-session-token': adminToken
    }
  });
  const backupData = await backupRes.json();
  if (!backupData.backup) {
    throw new Error('Backup failed: ' + JSON.stringify(backupData));
  }
  const backupId = backupData.backup.id;
  console.log(`Backup generated: ${backupData.backup.filename}, Size: ${(backupData.backup.file_size / 1024).toFixed(2)} KB, SHA-256: ${backupData.backup.checksum.slice(0, 16)}...`);

  // Step 16 & 17: Run isolated restoration test in isolated sandbox database
  console.log('\n[Step 16 & 17] Running isolated sandbox restoration test...');
  const restoreRes = await fetch(`${BASE}/backup/${backupId}/test-restore`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-session-token': adminToken
    }
  });
  const restoreData = await restoreRes.json();
  console.log('Restore test result:', restoreData);
  if (restoreData.resultStatus !== 'Passed') {
    throw new Error('Isolated restore test did not pass: ' + JSON.stringify(restoreData));
  }

  console.log('\n=== ALL 17 SYSTEM ADMINISTRATION SCENARIOS AND EDGE CASES PASSED WITH 100% SUCCESS ===\n');
}

testScenario().catch((err) => {
  console.error('\n❌ Test scenario failed:', err);
  process.exit(1);
});

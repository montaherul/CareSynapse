import { createHash } from 'node:crypto';

const FIXTURE_NAMESPACE = '8a6548f8-4656-4d5e-a859-9a3e08b99731';
const FIXTURE_TIMESTAMP = '2026-12-24T00:00:00.000Z';
const DAILY_DEMAND_SEED = 20261224;
const DAILY_DEMAND_DAYS = 90;

function fixtureId(name) {
  const namespace = Buffer.from(FIXTURE_NAMESPACE.replace(/-/g, ''), 'hex');
  const hash = createHash('sha1')
    .update(namespace)
    .update(name, 'utf8')
    .digest();
  const bytes = Buffer.from(hash.subarray(0, 16));
  bytes[6] = (bytes[6] & 0x0f) | 0x50;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

const facilityRows = [
  [
    fixtureId('facility:central-river'),
    'Central River Medical College Hospital (SIMULATED)',
    'govt_medical',
    true,
    'Demo Zone 1, Dhaka Division, Bangladesh (SIMULATED)',
    '+880-000-1000001',
    '+880-000-2000001',
    23.8103,
    90.4125,
    FIXTURE_TIMESTAMP
  ],
  [
    fixtureId('facility:meghna-district'),
    'Meghna District Hospital (SIMULATED)',
    'district',
    false,
    'Demo Zone 2, Dhaka Division, Bangladesh (SIMULATED)',
    '+880-000-1000002',
    '+880-000-2000002',
    23.6238,
    90.5014,
    FIXTURE_TIMESTAMP
  ],
  [
    fixtureId('facility:sonargaon-upazila'),
    'Sonargaon Upazila Health Complex (SIMULATED)',
    'upazila',
    false,
    'Demo Zone 3, Dhaka Division, Bangladesh (SIMULATED)',
    '+880-000-1000003',
    '+880-000-2000003',
    23.6500,
    90.6000,
    FIXTURE_TIMESTAMP
  ],
  [
    fixtureId('facility:greenfield-clinic'),
    'Greenfield Community Clinic (SIMULATED)',
    'private_clinic',
    false,
    'Demo Zone 4, Dhaka Division, Bangladesh (SIMULATED)',
    '+880-000-1000004',
    '+880-000-2000004',
    23.7800,
    90.4500,
    FIXTURE_TIMESTAMP
  ]
];

const facilityIds = {
  central: facilityRows[0][0],
  district: facilityRows[1][0],
  upazila: facilityRows[2][0],
  clinic: facilityRows[3][0]
};

const patientIds = {
  rahima: fixtureId('patient:rahima-primary'),
  rahimaDuplicate: fixtureId('patient:rahima-duplicate')
};

const userIds = {
  admin: fixtureId('user:admin'),
  doctor: fixtureId('user:doctor'),
  driver: fixtureId('user:driver'),
  patient: fixtureId('user:patient')
};

const seedPasswordHash = '$2b$10$kuebfQmj6ksXnoAAnFwBM.Bb7sDKeaOQ6/KRMQtaPNacFK0ADiYGC';

const patientRows = [
  [
    patientIds.rahima,
    'Rahima Akter (SIMULATED)',
    '1992-05-18',
    'female',
    '+880-17XX-XXX-4321',
    '19XXXXXXXXXX7312',
    'O+',
    facilityIds.upazila,
    92.00,
    FIXTURE_TIMESTAMP
  ],
  [
    patientIds.rahimaDuplicate,
    'Rahima Akter (SIMULATED)',
    '1992-05-18',
    'female',
    '+880-17XX-XXX-4321',
    '19XXXXXXXXXX7312',
    'O+',
    facilityIds.district,
    84.00,
    FIXTURE_TIMESTAMP
  ]
];

const userRows = [
  [
    userIds.admin,
    'Simulated Administrator',
    'admin@caresynapse.invalid',
    seedPasswordHash,
    'admin',
    null,
    null,
    true,
    false,
    FIXTURE_TIMESTAMP
  ],
  [
    userIds.doctor,
    'Dr. Samira Noor (SIMULATED)',
    'doctor@caresynapse.invalid',
    seedPasswordHash,
    'doctor',
    facilityIds.central,
    null,
    true,
    false,
    FIXTURE_TIMESTAMP
  ],
  [
    userIds.driver,
    'Kamal Hossain (SIMULATED)',
    'driver@caresynapse.invalid',
    seedPasswordHash,
    'driver',
    facilityIds.upazila,
    null,
    true,
    true,
    FIXTURE_TIMESTAMP
  ],
  [
    userIds.patient,
    'Rahima Akter (SIMULATED)',
    'patient@caresynapse.invalid',
    seedPasswordHash,
    'patient',
    null,
    patientIds.rahima,
    true,
    false,
    FIXTURE_TIMESTAMP
  ]
];

const linkRows = [
  [
    fixtureId('patient-link:rahima'),
    patientIds.rahima,
    patientIds.rahimaDuplicate,
    98.50,
    JSON.stringify([
      'SIMULATED: matching full name',
      'SIMULATED: matching date of birth',
      'SIMULATED: matching masked phone and NID suffixes'
    ]),
    'confirmed',
    userIds.doctor,
    FIXTURE_TIMESTAMP
  ]
];

const shareRows = [
  [
    fixtureId('record-share:rahima-doctor'),
    patientIds.rahima,
    userIds.doctor,
    'CS-SIM-RAHIMA-2026',
    'active',
    '2027-01-23T00:00:00.000Z',
    FIXTURE_TIMESTAMP
  ]
];

const auditRows = [
  [
    fixtureId('audit:rahima-seed-share'),
    userIds.patient,
    'patient',
    'share',
    'patient',
    patientIds.rahima,
    JSON.stringify({ simulated: true, source: 'seed', consent: 'demo fixture' }),
    FIXTURE_TIMESTAMP
  ]
];

const resourceRows = [
  [fixtureId('resource:central-bed'), facilityIds.central, 'bed', 'general', 40, 6, 3, 1, FIXTURE_TIMESTAMP],
  [fixtureId('resource:central-icu'), facilityIds.central, 'icu', 'general', 8, 1, 1, 1, FIXTURE_TIMESTAMP],
  [fixtureId('resource:central-oxygen'), facilityIds.central, 'oxygen', 'general', 20, 5, 2, 1, FIXTURE_TIMESTAMP],
  [fixtureId('resource:central-hdu'), facilityIds.central, 'hdu', 'general', 6, 1, 0, 1, FIXTURE_TIMESTAMP],
  [fixtureId('resource:district-bed'), facilityIds.district, 'bed', 'general', 25, 4, 2, 1, FIXTURE_TIMESTAMP],
  [fixtureId('resource:district-icu'), facilityIds.district, 'icu', 'general', 4, 0, 1, 1, FIXTURE_TIMESTAMP],
  [fixtureId('resource:district-oxygen'), facilityIds.district, 'oxygen', 'general', 12, 3, 1, 1, FIXTURE_TIMESTAMP],
  [fixtureId('resource:upazila-bed'), facilityIds.upazila, 'bed', 'general', 12, 3, 1, 1, FIXTURE_TIMESTAMP],
  [fixtureId('resource:upazila-oxygen'), facilityIds.upazila, 'oxygen', 'general', 6, 2, 0, 1, FIXTURE_TIMESTAMP],
  [fixtureId('resource:clinic-bed'), facilityIds.clinic, 'bed', 'general', 6, 1, 0, 1, FIXTURE_TIMESTAMP],
  [fixtureId('resource:clinic-oxygen'), facilityIds.clinic, 'oxygen', 'general', 4, 1, 0, 1, FIXTURE_TIMESTAMP]
];

const scheduleRows = [
  [fixtureId('schedule:doctor-central-mon'), userIds.doctor, facilityIds.central, 1, '09:00:00', '17:00:00', false],
  [fixtureId('schedule:doctor-central-wed'), userIds.doctor, facilityIds.central, 3, '09:00:00', '17:00:00', true],
  [fixtureId('schedule:doctor-central-fri'), userIds.doctor, facilityIds.central, 5, '09:00:00', '13:00:00', false],
  [fixtureId('schedule:doctor-district-tue'), userIds.doctor, facilityIds.district, 2, '09:00:00', '17:00:00', false]
];

function makeRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

const demandProfiles = [
  { facilityId: facilityIds.central, minPatients: 74, patientSpan: 47, bedRate: 0.16 },
  { facilityId: facilityIds.district, minPatients: 48, patientSpan: 31, bedRate: 0.19 },
  { facilityId: facilityIds.upazila, minPatients: 29, patientSpan: 24, bedRate: 0.15 },
  { facilityId: facilityIds.clinic, minPatients: 18, patientSpan: 19, bedRate: 0.12 }
];

function makeDailyDemandRows() {
  const random = makeRandom(DAILY_DEMAND_SEED);
  const rows = [];
  const endDate = new Date('2026-12-24T00:00:00.000Z');

  for (let dayOffset = DAILY_DEMAND_DAYS - 1; dayOffset >= 0; dayOffset -= 1) {
    const date = new Date(endDate);
    date.setUTCDate(date.getUTCDate() - dayOffset);
    const demandDate = date.toISOString().slice(0, 10);

    for (const profile of demandProfiles) {
      const patientCount = profile.minPatients + Math.floor(random() * profile.patientSpan);
      const bedDemand = Math.max(0, Math.round(patientCount * profile.bedRate) + Math.floor(random() * 5) - 2);
      rows.push([
        fixtureId(`daily-demand:${profile.facilityId}:${demandDate}`),
        profile.facilityId,
        demandDate,
        patientCount,
        bedDemand,
        true
      ]);
    }
  }
  return rows;
}

const demandRows = makeDailyDemandRows();

function buildInsert(table, columns, rows, ownershipPredicate) {
  const values = [];
  const groups = rows.map((row, rowIndex) => {
    const placeholders = row.map((value, columnIndex) => {
      values.push(value);
      return `$${rowIndex * columns.length + columnIndex + 1}`;
    });
    return `(${placeholders.join(', ')})`;
  });
  const updates = columns
    .filter((column) => column !== 'id')
    .map((column) => `${column} = EXCLUDED.${column}`)
    .join(', ');

  return {
    text: `INSERT INTO ${table} (${columns.join(', ')}) VALUES ${groups.join(', ')}
           ON CONFLICT (id) DO UPDATE SET ${updates}
           WHERE ${ownershipPredicate}
           RETURNING id`,
    values,
    expectedRows: rows.length
  };
}

async function applyFixtures(client) {
  const statements = [
    buildInsert(
      'facilities',
      ['id', 'name', 'type', 'is_hub', 'address', 'phone', 'ambulance_phone', 'latitude', 'longitude', 'created_at'],
      facilityRows,
      'facilities.name = EXCLUDED.name'
    ),
    buildInsert(
      'patients',
      ['id', 'full_name', 'date_of_birth', 'gender', 'phone_masked', 'nid_masked', 'blood_group', 'source_facility_id', 'completeness_score', 'created_at'],
      patientRows,
      'patients.full_name = EXCLUDED.full_name AND patients.source_facility_id = EXCLUDED.source_facility_id'
    ),
    buildInsert(
      'users',
      ['id', 'name', 'email', 'password_hash', 'role', 'facility_id', 'patient_id', 'is_verified', 'is_online', 'created_at'],
      userRows,
      'users.email = EXCLUDED.email AND users.role = EXCLUDED.role'
    ),
    buildInsert(
      'facility_resources',
      ['id', 'facility_id', 'resource_type', 'specialty', 'total', 'available', 'upcoming_free', 'version', 'updated_at'],
      resourceRows,
      'facility_resources.facility_id = EXCLUDED.facility_id AND facility_resources.resource_type = EXCLUDED.resource_type AND facility_resources.specialty = EXCLUDED.specialty'
    ),
    buildInsert(
      'doctor_schedules',
      ['id', 'doctor_id', 'facility_id', 'day_of_week', 'start_time', 'end_time', 'is_on_call'],
      scheduleRows,
      'doctor_schedules.doctor_id = EXCLUDED.doctor_id AND doctor_schedules.facility_id = EXCLUDED.facility_id AND doctor_schedules.day_of_week = EXCLUDED.day_of_week AND doctor_schedules.start_time = EXCLUDED.start_time'
    ),
    buildInsert(
      'patient_links',
      ['id', 'patient_a_id', 'patient_b_id', 'match_score', 'match_reasons', 'status', 'confirmed_by', 'created_at'],
      linkRows,
      'patient_links.patient_a_id = EXCLUDED.patient_a_id AND patient_links.patient_b_id = EXCLUDED.patient_b_id'
    ),
    buildInsert(
      'record_shares',
      ['id', 'patient_id', 'doctor_id', 'share_code', 'status', 'expires_at', 'created_at'],
      shareRows,
      'record_shares.patient_id = EXCLUDED.patient_id AND record_shares.doctor_id = EXCLUDED.doctor_id AND record_shares.share_code = EXCLUDED.share_code'
    ),
    buildInsert(
      'audit_logs',
      ['id', 'actor_id', 'actor_role', 'action', 'entity_type', 'entity_id', 'details', 'created_at'],
      auditRows,
      'audit_logs.actor_id = EXCLUDED.actor_id AND audit_logs.action = EXCLUDED.action AND audit_logs.entity_id = EXCLUDED.entity_id'
    ),
    buildInsert(
      'daily_demand',
      ['id', 'facility_id', 'demand_date', 'patient_count', 'bed_demand', 'is_simulated'],
      demandRows,
      'daily_demand.facility_id = EXCLUDED.facility_id AND daily_demand.demand_date = EXCLUDED.demand_date AND daily_demand.is_simulated'
    )
  ];

  for (const statement of statements) {
    const result = await client.query(statement.text, statement.values);
    if (result.rowCount !== statement.expectedRows) {
      throw new Error('A deterministic demo fixture ID is already owned by a different record.');
    }
  }
}

async function inTransaction(pool, operation) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await operation(client);
    await client.query('COMMIT');
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch {
      // Preserve the original transaction error.
    }
    throw error;
  } finally {
    client.release();
  }
}

export async function seedDemoFixture(pool) {
  await inTransaction(pool, applyFixtures);
}

export async function resetDemoFixture(pool) {
  await inTransaction(pool, applyFixtures);
}

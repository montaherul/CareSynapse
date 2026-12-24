import { getPool } from '../config/db.js';

export async function insertAmbulanceRequest({
  patientId,
  referralId = null,
  pickupText = null,
  destinationFacilityId = null,
  etaMinutes = null
} = {}) {
  const result = await getPool().query(
    `INSERT INTO ambulance_requests
       (patient_id, referral_id, pickup_text, destination_facility_id, eta_minutes)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [patientId, referralId, pickupText, destinationFacilityId, etaMinutes]
  );
  return result.rows[0];
}

export async function getAmbulanceRequestById(id) {
  const result = await getPool().query(
    'SELECT * FROM ambulance_requests WHERE id = $1',
    [id]
  );
  return result.rows[0] ?? null;
}

export async function listAmbulanceRequests({ status, driverId, patientId } = {}) {
  const conditions = [];
  const values = [];

  if (status) {
    values.push(status);
    conditions.push(`status = $${values.length}`);
  }
  if (driverId) {
    values.push(driverId);
    conditions.push(`driver_id = $${values.length}`);
  }
  if (patientId) {
    values.push(patientId);
    conditions.push(`patient_id = $${values.length}`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const result = await getPool().query(
    `SELECT * FROM ambulance_requests ${whereClause} ORDER BY created_at DESC LIMIT 100`,
    values
  );
  return result.rows;
}

export async function assignDriver(requestId, driverId) {
  const result = await getPool().query(
    `UPDATE ambulance_requests
        SET driver_id = $2, status = 'accepted', updated_at = now()
      WHERE id = $1 AND status = 'requested'
      RETURNING *`,
    [requestId, driverId]
  );
  return result.rows[0] ?? null;
}

export async function updateAmbulanceStatus(requestId, status, driverId = null) {
  const result = await getPool().query(
    `UPDATE ambulance_requests
        SET status = $2, updated_at = now()
      WHERE id = $1 AND ($3::uuid IS NULL OR driver_id = $3::uuid)
      RETURNING *`,
    [requestId, status, driverId ?? null]
  );
  return result.rows[0] ?? null;
}

export async function getDriverById(driverId) {
  const result = await getPool().query(
    'SELECT id, name, role, is_online, facility_id FROM users WHERE id = $1',
    [driverId]
  );
  return result.rows[0] ?? null;
}

export async function setDriverOnline(userId, online) {
  const result = await getPool().query(
    `UPDATE users
        SET is_online = $2
      WHERE id = $1 AND role = 'driver'
      RETURNING id, name, role, is_online`,
    [userId, online]
  );
  return result.rows[0] ?? null;
}

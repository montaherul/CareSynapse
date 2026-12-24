import { getPool } from '../config/db.js';

export async function listFacilities() {
  const result = await getPool().query(
    `SELECT id, name, type, is_hub, address, phone, ambulance_phone,
            latitude, longitude, created_at
       FROM facilities
      ORDER BY name, id`
  );
  return result.rows;
}

export async function getFacilityById(id) {
  const result = await getPool().query(
    `SELECT id, name, type, is_hub, address, phone, ambulance_phone,
            latitude, longitude, created_at
       FROM facilities
      WHERE id = $1`,
    [id]
  );
  return result.rows[0] ?? null;
}

export async function listResourcesByFacility(facilityId) {
  const result = await getPool().query(
    `SELECT id, facility_id, resource_type, specialty, total, available,
            upcoming_free, version, updated_at
       FROM facility_resources
      WHERE facility_id = $1
      ORDER BY resource_type, specialty, id`,
    [facilityId]
  );
  return result.rows;
}

export async function listAllResources() {
  const result = await getPool().query(
    `SELECT id, facility_id, resource_type, specialty, total, available,
            upcoming_free, version, updated_at
       FROM facility_resources
      ORDER BY facility_id, resource_type, specialty, id`
  );
  return result.rows;
}

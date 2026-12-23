import { getPool } from '../config/db.js';

const encounterColumns = `id, patient_id, facility_id, doctor_id, encounter_type,
                          visited_at, created_at`;

export async function listEncountersByPatientId(patientId) {
  const result = await getPool().query(
    `SELECT ${encounterColumns}
       FROM encounters
      WHERE patient_id = $1
      ORDER BY visited_at DESC, id`,
    [patientId]
  );
  return result.rows;
}

export async function addEncounter({
  patientId,
  facilityId = null,
  doctorId = null,
  encounterType = 'visit',
  visitedAt = null
}) {
  const result = await getPool().query(
    `INSERT INTO encounters (patient_id, facility_id, doctor_id, encounter_type, visited_at)
     VALUES ($1, $2, $3, $4, COALESCE($5, now()))
     RETURNING ${encounterColumns}`,
    [patientId, facilityId, doctorId, encounterType, visitedAt]
  );
  return result.rows[0];
}

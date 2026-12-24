import { getPool } from '../config/db.js';

export async function patientExists(patientId) {
  const result = await getPool().query('SELECT id FROM patients WHERE id = $1', [patientId]);
  return result.rows.length > 0;
}

export async function insertVitalsAndAssessment({ vitals, patientId, recordedBy, score }) {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const insertedVitals = await client.query(
      `INSERT INTO vitals
         (patient_id, facility_id, recorded_by, respiratory_rate, spo2, on_oxygen,
          systolic_bp, pulse, consciousness, temperature_c, measured_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, COALESCE($11::timestamptz, now()))
       RETURNING id, patient_id, facility_id, recorded_by, respiratory_rate, spo2,
                 on_oxygen, systolic_bp, pulse, consciousness, temperature_c, measured_at`,
      [
        patientId,
        vitals.facility_id,
        recordedBy,
        vitals.respiratory_rate,
        vitals.spo2,
        vitals.on_oxygen,
        vitals.systolic_bp,
        vitals.pulse,
        vitals.consciousness,
        vitals.temperature_c,
        vitals.measured_at
      ]
    );
    const vitalRecord = insertedVitals.rows[0];
    const insertedAssessment = await client.query(
      `INSERT INTO triage_assessments
         (patient_id, vitals_id, news2_score, band, score_breakdown)
       VALUES ($1, $2, $3, $4, $5::jsonb)
       RETURNING id, patient_id, vitals_id, news2_score, band, score_breakdown,
                 override_band, override_reason, overridden_by, queue_token, arrived_at, created_at`,
      [
        patientId,
        vitalRecord.id,
        score.news2Score,
        score.band,
        JSON.stringify(score.breakdown)
      ]
    );
    await client.query('COMMIT');
    return { vitals: vitalRecord, assessment: insertedAssessment.rows[0] };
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

export async function listVitalsByPatientId(patientId) {
  const result = await getPool().query(
    `SELECT id, patient_id, facility_id, recorded_by, respiratory_rate, spo2,
            on_oxygen, systolic_bp, pulse, consciousness, temperature_c, measured_at
       FROM vitals
      WHERE patient_id = $1
      ORDER BY measured_at DESC, id DESC`,
    [patientId]
  );
  return result.rows;
}

export async function listAssessmentsByPatientId(patientId) {
  const result = await getPool().query(
    `SELECT a.id, a.patient_id, a.vitals_id, a.news2_score, a.band, a.score_breakdown,
            a.override_band, a.override_reason, a.overridden_by, a.queue_token,
            a.arrived_at, a.created_at
       FROM triage_assessments a
      WHERE a.patient_id = $1
      ORDER BY a.created_at DESC, a.id DESC`,
    [patientId]
  );
  return result.rows;
}

export async function setAssessmentOverride({ patientId, assessmentId, band, reason, actorId }) {
  const result = await getPool().query(
    `UPDATE triage_assessments
        SET override_band = $3, override_reason = $4, overridden_by = $5
      WHERE patient_id = $1 AND id = $2
      RETURNING id, patient_id, vitals_id, news2_score, band, score_breakdown,
                override_band, override_reason, overridden_by, queue_token, arrived_at, created_at`,
    [patientId, assessmentId, band, reason, actorId]
  );
  return result.rows[0] ?? null;
}

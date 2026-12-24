import { getPool } from '../config/db.js';

export async function findBedResource(facilityId, resourceType = 'bed', specialty = null) {
  const result = await getPool().query(
    `SELECT id, facility_id, resource_type, specialty, total, available, upcoming_free, version, updated_at
       FROM facility_resources
      WHERE facility_id = $1 AND resource_type = $2
      ORDER BY (available > 0) DESC,
               CASE WHEN specialty = $3 THEN 0 WHEN specialty IS NULL THEN 1 ELSE 2 END
      LIMIT 1`,
    [facilityId, resourceType, specialty ?? null]
  );
  return result.rows[0] ?? null;
}

export async function countQueueLength(facilityId) {
  const result = await getPool().query(
    `SELECT count(*)::int AS queue_length
       FROM triage_assessments t
       JOIN vitals v ON v.id = t.vitals_id
      WHERE v.facility_id = $1 AND t.band IN ('high', 'medium', 'low_medium')`,
    [facilityId]
  );
  return Number(result.rows[0]?.queue_length ?? 0);
}

export async function listDailyDemandSeries(facilityId, days = 90) {
  const limit = Number.isInteger(days) && days > 0 ? days : 90;
  const result = await getPool().query(
    `SELECT patient_count
       FROM daily_demand
      WHERE facility_id = $1
      ORDER BY demand_date DESC
      LIMIT $2`,
    [facilityId, limit]
  );
  return result.rows.map((row) => Number(row.patient_count)).reverse();
}

function toJsonParam(value) {
  if (value == null) return JSON.stringify({});
  return typeof value === 'string' ? value : JSON.stringify(value);
}

export async function insertReferral(input = {}) {
  const patientId = input.patientId ?? input.patient_id ?? null;
  const fromFacilityId = input.fromFacilityId ?? input.from_facility_id ?? null;
  const toFacilityId = input.toFacilityId ?? input.to_facility_id ?? null;
  const resourceId = input.resourceId ?? input.resource_id ?? null;
  const specialtyNeeded = input.specialtyNeeded ?? input.specialty_needed ?? null;
  const rankScore = input.rankScore ?? input.rank_score ?? null;
  const scoreBreakdown = input.scoreBreakdown ?? input.score_breakdown ?? {};
  const requestedBy = input.requestedBy ?? input.requested_by ?? null;

  const result = await getPool().query(
    `INSERT INTO referrals (
       patient_id, from_facility_id, to_facility_id, resource_id,
       specialty_needed, rank_score, score_breakdown, requested_by
     ) VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8)
     RETURNING *`,
    [
      patientId,
      fromFacilityId,
      toFacilityId,
      resourceId,
      specialtyNeeded,
      rankScore,
      toJsonParam(scoreBreakdown),
      requestedBy
    ]
  );
  return result.rows[0];
}

export async function getReferralById(id) {
  const result = await getPool().query('SELECT * FROM referrals WHERE id = $1', [id]);
  return result.rows[0] ?? null;
}

export async function listReferrals(filters = {}) {
  const status = filters.status ?? null;
  const toFacilityId = filters.toFacilityId ?? filters.to_facility_id ?? null;
  const fromFacilityId = filters.fromFacilityId ?? filters.from_facility_id ?? null;
  const patientId = filters.patientId ?? filters.patient_id ?? null;

  const conditions = [];
  const params = [];

  if (status) {
    params.push(status);
    conditions.push(`status = $${params.length}`);
  }
  if (toFacilityId) {
    params.push(toFacilityId);
    conditions.push(`to_facility_id = $${params.length}`);
  }
  if (fromFacilityId) {
    params.push(fromFacilityId);
    conditions.push(`from_facility_id = $${params.length}`);
  }
  if (patientId) {
    params.push(patientId);
    conditions.push(`patient_id = $${params.length}`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const result = await getPool().query(
    `SELECT * FROM referrals ${where} ORDER BY created_at DESC LIMIT 100`,
    params
  );
  return result.rows;
}

export async function declineReferral(id, doctorId, reason = null) {
  const result = await getPool().query(
    `UPDATE referrals
        SET status = 'declined', decline_reason = $2, decided_by = $3, updated_at = now()
      WHERE id = $1 AND status = 'requested'
      RETURNING *`,
    [id, reason ?? null, doctorId ?? null]
  );
  return result.rows[0] ?? null;
}

export async function acceptReferralWithBedHold({
  referralId,
  doctorId,
  resourceId,
  expectedVersion,
  holdMinutes = 15
} = {}) {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');

    const resourceResult = await client.query(
      `UPDATE facility_resources
          SET available = available - 1, version = version + 1, updated_at = now()
        WHERE id = $1 AND available > 0 AND version = $2
        RETURNING *`,
      [resourceId ?? null, expectedVersion ?? null]
    );
    if (resourceResult.rowCount === 0) {
      await client.query('ROLLBACK');
      return { ok: false, reason: 'version_or_availability_conflict' };
    }

    const referralResult = await client.query(
      `UPDATE referrals
          SET status = 'held', resource_id = $1, decided_by = $2,
              hold_expires_at = now() + make_interval(mins => $3),
              updated_at = now()
        WHERE id = $4 AND status = 'requested'
        RETURNING *`,
      [resourceId ?? null, doctorId ?? null, holdMinutes, referralId]
    );
    if (referralResult.rowCount === 0) {
      await client.query('ROLLBACK');
      return { ok: false, reason: 'referral_not_requested' };
    }

    await client.query('COMMIT');
    return { ok: true, referral: referralResult.rows[0], resource: resourceResult.rows[0] };
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch {
      // Client may already be released/broken; preserve original error.
    }
    throw error;
  } finally {
    client.release();
  }
}

export async function releaseExpiredHolds() {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');

    const expiredResult = await client.query(
      `SELECT id, resource_id
         FROM referrals
        WHERE status = 'held' AND hold_expires_at < now()
        ORDER BY hold_expires_at
        FOR UPDATE`
    );

    const expiredIds = [];
    for (const row of expiredResult.rows) {
      if (row.resource_id) {
        await client.query(
          `UPDATE facility_resources
              SET available = available + 1, version = version + 1, updated_at = now()
            WHERE id = $1`,
          [row.resource_id]
        );
      }
      await client.query(
        `UPDATE referrals SET status = 'expired', updated_at = now() WHERE id = $1`,
        [row.id]
      );
      expiredIds.push(row.id);
    }

    await client.query('COMMIT');
    return expiredIds;
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch {
      // Preserve original error.
    }
    throw error;
  } finally {
    client.release();
  }
}

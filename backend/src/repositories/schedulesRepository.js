import { getPool } from '../config/db.js';

export async function listSchedulesByDoctor(doctorId) {
  const result = await getPool().query(
    `SELECT id, doctor_id, facility_id, day_of_week, start_time, end_time, is_on_call
       FROM doctor_schedules
      WHERE doctor_id = $1
      ORDER BY day_of_week, start_time, id`,
    [doctorId]
  );
  return result.rows;
}

export async function listSchedulesForFacility(facilityId) {
  const result = await getPool().query(
    `SELECT id, doctor_id, facility_id, day_of_week, start_time, end_time, is_on_call
       FROM doctor_schedules
      WHERE facility_id = $1
      ORDER BY day_of_week, start_time, id`,
    [facilityId]
  );
  return result.rows;
}

export async function findScheduleConflicts({ doctorId, dayOfWeek, startTime, endTime }) {
  const result = await getPool().query(
    `SELECT id, doctor_id, facility_id, day_of_week, start_time, end_time, is_on_call
       FROM doctor_schedules
      WHERE doctor_id = $1
        AND day_of_week = $2
        AND start_time < $4::time
        AND end_time > $3::time
      ORDER BY start_time, id`,
    [doctorId, dayOfWeek, startTime, endTime]
  );
  return result.rows;
}

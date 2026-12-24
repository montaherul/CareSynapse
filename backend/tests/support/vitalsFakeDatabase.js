import { randomUUID } from 'node:crypto';

let patients = [];
let users = [];
let vitals = [];
let assessments = [];
let auditLogs = [];
let failAssessmentInsert = false;
let transactionSnapshot = null;

export function resetVitalsFakeDatabase(fixtures = {}) {
  patients = (fixtures.patients ?? []).map((row) => ({ ...row }));
  users = (fixtures.users ?? []).map((row) => ({ ...row }));
  vitals = [];
  assessments = [];
  auditLogs = [];
  failAssessmentInsert = false;
  transactionSnapshot = null;
}

export function failNextAssessmentInsert() {
  failAssessmentInsert = true;
}

export function getVitalsFakeState() {
  return {
    vitals: vitals.map((row) => ({ ...row })),
    assessments: assessments.map((row) => ({ ...row })),
    auditLogs: auditLogs.map((row) => ({ ...row }))
  };
}

export class Pool {
  on() {}

  async connect() {
    return {
      query: (sql, values) => this.query(sql, values),
      release() {}
    };
  }

  async query(sql, values = []) {
    const statement = sql.replace(/\s+/g, ' ').trim().toLowerCase();

    if (statement === 'begin') {
      transactionSnapshot = {
        vitals: vitals.map((row) => ({ ...row })),
        assessments: assessments.map((row) => ({ ...row }))
      };
      return { rows: [], rowCount: 0 };
    }
    if (statement === 'commit') {
      transactionSnapshot = null;
      return { rows: [], rowCount: 0 };
    }
    if (statement === 'rollback') {
      if (transactionSnapshot) {
        vitals = transactionSnapshot.vitals;
        assessments = transactionSnapshot.assessments;
      }
      transactionSnapshot = null;
      return { rows: [], rowCount: 0 };
    }
    if (statement.startsWith('select id from patients where id = $1')) {
      const patient = patients.find((row) => row.id === values[0]);
      return { rows: patient ? [{ id: patient.id }] : [], rowCount: patient ? 1 : 0 };
    }
    if (
      statement.includes('from users') &&
      statement.includes('where patient_id = $1') &&
      statement.includes("role = 'patient'")
    ) {
      const user = users.find((row) => row.role === 'patient' && row.patient_id === values[0]);
      return { rows: user ? [{ id: user.id }] : [], rowCount: user ? 1 : 0 };
    }
    if (statement.includes('join patients p on p.id = u.patient_id')) {
      const user = users.find((row) => row.id === values[0]);
      const patient = user && patients.find((row) => row.id === user.patient_id);
      return { rows: patient ? [{ id: patient.id }] : [], rowCount: patient ? 1 : 0 };
    }
    if (statement.startsWith('insert into vitals')) {
      const [
        patientId, facilityId, recordedBy, respiratoryRate, spo2, onOxygen,
        systolicBp, pulse, consciousness, temperature, measuredAt
      ] = values;
      const row = {
        id: randomUUID(),
        patient_id: patientId,
        facility_id: facilityId,
        recorded_by: recordedBy,
        respiratory_rate: respiratoryRate,
        spo2,
        on_oxygen: onOxygen,
        systolic_bp: systolicBp,
        pulse,
        consciousness,
        temperature_c: temperature,
        measured_at: measuredAt ?? new Date().toISOString()
      };
      vitals.push(row);
      return { rows: [{ ...row }], rowCount: 1 };
    }
    if (statement.startsWith('insert into triage_assessments')) {
      if (failAssessmentInsert) {
        failAssessmentInsert = false;
        throw new Error('Simulated assessment insert failure.');
      }
      const [patientId, vitalsId, score, band, breakdown] = values;
      const row = {
        id: randomUUID(),
        patient_id: patientId,
        vitals_id: vitalsId,
        news2_score: score,
        band,
        score_breakdown: typeof breakdown === 'string' ? JSON.parse(breakdown) : breakdown,
        override_band: null,
        override_reason: null,
        overridden_by: null,
        queue_token: null,
        arrived_at: new Date().toISOString(),
        created_at: new Date().toISOString()
      };
      assessments.push(row);
      return { rows: [{ ...row }], rowCount: 1 };
    }
    if (statement.startsWith('select id, patient_id, facility_id, recorded_by')) {
      const rows = vitals.filter((row) => row.patient_id === values[0]).map((row) => ({ ...row }));
      return { rows: rows.reverse(), rowCount: rows.length };
    }
    if (statement.startsWith('select a.id, a.patient_id, a.vitals_id')) {
      const rows = assessments.filter((row) => row.patient_id === values[0]).map((row) => ({ ...row }));
      return { rows: rows.reverse(), rowCount: rows.length };
    }
    if (statement.startsWith('update triage_assessments')) {
      const [patientId, assessmentId, band, reason, actorId] = values;
      const row = assessments.find((assessment) =>
        assessment.patient_id === patientId && assessment.id === assessmentId
      );
      if (!row) return { rows: [], rowCount: 0 };
      Object.assign(row, { override_band: band, override_reason: reason, overridden_by: actorId });
      return { rows: [{ ...row }], rowCount: 1 };
    }
    if (statement.startsWith('insert into audit_logs')) {
      const [actorId, actorRole, action, entityType, entityId, details] = values;
      auditLogs.push({
        actor_id: actorId,
        actor_role: actorRole,
        action,
        entity_type: entityType,
        entity_id: entityId,
        details: typeof details === 'string' ? JSON.parse(details) : details
      });
      return { rows: [], rowCount: 1 };
    }

    throw new Error(`Unexpected vitals test SQL: ${statement}`);
  }
}

export default { Pool };

import { randomUUID } from 'node:crypto';

let users = [];
let patients = [];
let auditLogs = [];
let encounters = [];

export function resetFakeDatabase(fixtures = {}) {
  users = fixtures.users ?? [];
  patients = fixtures.patients ?? [];
  auditLogs = [];
  encounters = [];
}

export function getAuditLogs() {
  return auditLogs.map((entry) => ({ ...entry }));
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
    const statement = sql.replace(/\s+/g, ' ').trim();
    const normalized = statement.toLowerCase();

    if (normalized.includes(' from users ') && normalized.includes('lower(email) = $1')) {
      const user = users.find((candidate) => candidate.email.toLowerCase() === values[0]);
      return { rows: user ? [{ ...user }] : [], rowCount: user ? 1 : 0 };
    }

    if (normalized.includes(' from users ') && normalized.includes('where id = $1')) {
      const user = users.find((candidate) => candidate.id === values[0]);
      const row = user && normalized.includes('select id, role')
        ? { id: user.id, role: user.role }
        : user;
      return { rows: user ? [{ ...row }] : [], rowCount: user ? 1 : 0 };
    }

    if (normalized.includes('join patients p on p.id = u.patient_id')) {
      const user = users.find((candidate) => candidate.id === values[0]);
      const patient = user && patients.find((candidate) => candidate.id === user.patient_id);
      return { rows: patient ? [{ ...patient }] : [], rowCount: patient ? 1 : 0 };
    }

    if (normalized.includes(' from encounters ') && normalized.includes('where patient_id = $1')) {
      const rows = encounters
        .filter((encounter) => encounter.patient_id === values[0])
        .map((encounter) => ({ ...encounter }));
      return { rows, rowCount: rows.length };
    }

    if (normalized.startsWith('insert into encounters')) {
      const [patientId, facilityId, doctorId, encounterType, visitedAt] = values;
      const encounter = {
        id: randomUUID(),
        patient_id: patientId,
        facility_id: facilityId,
        doctor_id: doctorId,
        encounter_type: encounterType,
        visited_at: visitedAt ?? new Date().toISOString(),
        created_at: new Date().toISOString()
      };
      encounters.push(encounter);
      return { rows: [{ ...encounter }], rowCount: 1 };
    }

    if (
      normalized.startsWith('insert into audit_logs') &&
      !normalized.includes('on conflict (id) do update set')
    ) {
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

    if (normalized.startsWith('insert into record_shares')) {
      const [patientId, doctorId, shareCode] = values;
      const share = {
        id: randomUUID(),
        patient_id: patientId,
        doctor_id: doctorId,
        share_code: shareCode,
        status: 'active',
        expires_at: null,
        created_at: new Date().toISOString()
      };
      return { rows: [share], rowCount: 1 };
    }

    if (
      normalized.startsWith('insert into ') &&
      normalized.includes('on conflict (id) do update set') &&
      normalized.includes('returning id')
    ) {
      const match = statement.match(/^INSERT INTO \w+ \(([^)]+)\)/i);
      if (!match) return { rows: [], rowCount: 0 };
      const columnCount = match[1].split(',').length;
      if (columnCount === 0 || values.length % columnCount !== 0) {
        return { rows: [], rowCount: 0 };
      }

      const rowCount = values.length / columnCount;
      const rows = Array.from({ length: rowCount }, (_, index) => ({
        id: values[index * columnCount]
      }));
      return { rows, rowCount };
    }

    return { rows: [], rowCount: 0 };
  }

  async end() {}
}

export default { Pool };

let users = [];
let patients = [];
let patientLinks = [];
let auditLogs = [];

export function resetAdminFakeDatabase(fixtures = {}) {
  users = (fixtures.users ?? []).map((row) => ({ ...row }));
  patients = (fixtures.patients ?? []).map((row) => ({ ...row }));
  patientLinks = (fixtures.patientLinks ?? []).map((row) => ({ ...row }));
  auditLogs = [];
}

export function getAdminAuditLogs() {
  return auditLogs.map((row) => ({ ...row, details: { ...row.details } }));
}

export class Pool {
  on() {}

  async connect() {
    return { query: (sql, values) => this.query(sql, values), release() {} };
  }

  async query(sql, values = []) {
    const statement = sql.replace(/\s+/g, ' ').trim();
    const normalized = statement.toLowerCase();

    if (normalized.includes('from users') && normalized.includes('lower(email) = $1')) {
      const user = users.find((row) => row.email.toLowerCase() === values[0]);
      return { rows: user ? [{ ...user }] : [], rowCount: user ? 1 : 0 };
    }

    if (normalized.startsWith('insert into audit_logs')) {
      const [actorId, actorRole, action, entityType, entityId, details] = values;
      auditLogs.push({
        actor_id: actorId ?? null,
        actor_role: actorRole ?? null,
        action,
        entity_type: entityType ?? null,
        entity_id: entityId ?? null,
        details: typeof details === 'string' ? JSON.parse(details) : details,
        created_at: new Date().toISOString()
      });
      return { rows: [], rowCount: 1 };
    }

    if (normalized.includes('from audit_logs')) {
      const conditions = [...normalized.matchAll(/(entity_type|action|actor_id) = \$(\d+)/g)];
      let rows = auditLogs.filter((row) => conditions.every(([, field, index]) =>
        row[field] === values[Number(index) - 1]
      ));
      rows = rows
        .sort((left, right) => right.created_at.localeCompare(left.created_at))
        .slice(Number(values[values.length - 1]), Number(values[values.length - 1]) + Number(values[values.length - 2]));
      return { rows: rows.map((row) => ({ ...row, details: { ...row.details } })), rowCount: rows.length };
    }

    if (normalized.includes('from patient_links') && normalized.includes('where l.id = $1')) {
      const row = patientLinks.find((link) => link.id === values[0]);
      if (!row) return { rows: [], rowCount: 0 };
      const patientA = patients.find((patient) => patient.id === row.patient_a_id);
      const patientB = patients.find((patient) => patient.id === row.patient_b_id);
      return {
        rows: [{
          ...row,
          patient_a_name: patientA?.full_name,
          patient_b_name: patientB?.full_name
        }],
        rowCount: 1
      };
    }

    if (normalized.includes('from patient_links l')) {
      const filter = normalized.match(/l\.status = \$(\d+)/);
      const status = filter ? values[Number(filter[1]) - 1] : null;
      const limit = Number(values[values.length - 2]);
      const offset = Number(values[values.length - 1]);
      const rows = patientLinks
        .filter((row) => !status || row.status === status)
        .sort((left, right) =>
          Number(right.match_score) - Number(left.match_score) ||
          right.created_at.localeCompare(left.created_at) ||
          right.id.localeCompare(left.id)
        )
        .slice(offset, offset + limit)
        .map((row) => {
          const patientA = patients.find((patient) => patient.id === row.patient_a_id);
          const patientB = patients.find((patient) => patient.id === row.patient_b_id);
          return {
            ...row,
            patient_a_name: patientA?.full_name,
            patient_b_name: patientB?.full_name
          };
        });
      return { rows, rowCount: rows.length };
    }

    if (normalized.startsWith('update patient_links')) {
      const [id, status, confirmedBy] = values;
      const row = patientLinks.find((link) => link.id === id && link.status === 'pending');
      if (!row) return { rows: [], rowCount: 0 };
      row.status = status;
      row.confirmed_by = confirmedBy ?? null;
      return { rows: [{ ...row }], rowCount: 1 };
    }

    if (normalized.startsWith('select')) {
      return { rows: [], rowCount: 0 };
    }

    throw new Error(`Unexpected admin test SQL: ${statement}`);
  }

  async end() {}
}

export default { Pool };

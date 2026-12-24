import { randomUUID } from 'node:crypto';

let users = [];
let patients = [];
let auditLogs = [];
let encounters = [];
let shares = [];
let allergies = [];
let medications = [];
let facilities = [];
let resources = [];
let schedules = [];
let referrals = [];
let ambulanceRequests = [];
let dailyDemand = [];

export function resetFakeDatabase(fixtures = {}) {
  users = fixtures.users ?? [];
  patients = fixtures.patients ?? [];
  auditLogs = [];
  encounters = [];
  shares = (fixtures.shares ?? []).map((row) => ({ ...row }));
  allergies = (fixtures.allergies ?? []).map((row) => ({ ...row }));
  medications = (fixtures.medications ?? []).map((row) => ({ ...row }));
  facilities = (fixtures.facilities ?? []).map((row) => ({ ...row }));
  resources = (fixtures.resources ?? []).map((row) => ({ ...row }));
  schedules = (fixtures.schedules ?? []).map((row) => ({ ...row }));
  referrals = (fixtures.referrals ?? []).map((row) => ({ ...row }));
  ambulanceRequests = (fixtures.ambulanceRequests ?? []).map((row) => ({ ...row }));
  dailyDemand = (fixtures.dailyDemand ?? []).map((row) => ({ ...row }));
}

const FILTER_FIELDS = new Set(['status', 'to_facility_id', 'from_facility_id', 'patient_id', 'driver_id']);

function applyDynamicFilters(rows, normalized, values) {
  const whereStart = normalized.indexOf(' where ');
  if (whereStart === -1) return rows;
  const whereEnd = normalized.indexOf(' order by', whereStart);
  const where = normalized.slice(whereStart, whereEnd === -1 ? undefined : whereEnd);
  let result = rows;
  for (const match of where.matchAll(/([a-z_]+) = \$(\d+)/g)) {
    const [, field, index] = match;
    if (!FILTER_FIELDS.has(field)) continue;
    const expected = values[Number(index) - 1];
    result = result.filter((row) => row[field] === expected);
  }
  return result;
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

    if (
      normalized.includes(' from users ') &&
      normalized.includes('where patient_id = $1') &&
      normalized.includes("role = 'patient'")
    ) {
      const user = users.find((candidate) =>
        candidate.role === 'patient' && candidate.patient_id === values[0]
      );
      return { rows: user ? [{ id: user.id }] : [], rowCount: user ? 1 : 0 };
    }

    if (normalized.startsWith('insert into patients (full_name')) {
      const patient = {
        id: randomUUID(),
        full_name: values[0],
        date_of_birth: null,
        gender: null,
        phone_masked: null,
        nid_masked: null,
        blood_group: null,
        source_facility_id: null,
        completeness_score: Number(values[1] ?? 0),
        created_at: new Date().toISOString()
      };
      patients.push(patient);
      return { rows: [{ id: patient.id }], rowCount: 1 };
    }

    if (
      normalized.startsWith('insert into users (') &&
      normalized.includes('values ($1, $2, $3, $4, $5, true) returning id, name, email, role')
    ) {
      const [name, email, passwordHash, role, patientId] = values;
      if (users.some((candidate) => candidate.email === email)) {
        const error = new Error('duplicate key value violates unique constraint');
        error.code = '23505';
        throw error;
      }
      const user = {
        id: randomUUID(),
        name,
        email,
        password_hash: passwordHash,
        role,
        patient_id: patientId,
        is_verified: true,
        is_online: false,
        created_at: new Date().toISOString()
      };
      users.push(user);
      return {
        rows: [{ id: user.id, name: user.name, email: user.email, role: user.role }],
        rowCount: 1
      };
    }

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

    if (normalized.includes(' from patients ') && normalized.includes('where id = $1')) {
      const patient = patients.find((candidate) => candidate.id === values[0]);
      return { rows: patient ? [{ ...patient }] : [], rowCount: patient ? 1 : 0 };
    }

    if (normalized.includes(' from allergies ') && normalized.includes('where patient_id = $1')) {
      const rows = allergies.filter((row) => row.patient_id === values[0]).map((row) => ({ ...row }));
      return { rows, rowCount: rows.length };
    }

    if (normalized.includes(' from medications ') && normalized.includes('where patient_id = $1')) {
      const rows = medications.filter((row) => row.patient_id === values[0]).map((row) => ({ ...row }));
      return { rows, rowCount: rows.length };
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
      shares.push(share);
      return { rows: [share], rowCount: 1 };
    }

    if (normalized.includes(' from record_shares ') && normalized.includes('where patient_id = $1')) {
      const [patientId, doctorId, shareCode] = values;
      const share = shares.find((candidate) =>
        candidate.patient_id === patientId &&
        candidate.doctor_id === doctorId &&
        candidate.share_code === shareCode &&
        candidate.status === 'active' &&
        (!candidate.expires_at || new Date(candidate.expires_at) > new Date())
      );
      return { rows: share ? [{ ...share }] : [], rowCount: share ? 1 : 0 };
    }

    if (normalized.startsWith('update record_shares')) {
      const [patientId, doctorId] = values;
      const revoked = shares.filter((candidate) =>
        candidate.patient_id === patientId &&
        candidate.doctor_id === doctorId &&
        candidate.status === 'active'
      );
      for (const share of revoked) share.status = 'revoked';
      return { rows: revoked.map((share) => ({ ...share })), rowCount: revoked.length };
    }

    if (normalized.includes('from facilities')) {
      if (normalized.includes('where id = $1')) {
        const facility = facilities.find((f) => f.id === values[0]);
        return { rows: facility ? [{ ...facility }] : [], rowCount: facility ? 1 : 0 };
      }
      const rows = facilities.map((f) => ({ ...f }));
      return { rows, rowCount: rows.length };
    }

    if (normalized.includes('from triage_assessments')) {
      return { rows: [{ queue_length: 0 }], rowCount: 1 };
    }

    if (normalized.includes('from daily_demand')) {
      const rows = dailyDemand
        .filter((row) => row.facility_id === values[0])
        .sort((a, b) => String(b.demand_date).localeCompare(String(a.demand_date)))
        .slice(0, Number(values[1] ?? 90))
        .map((row) => ({ patient_count: row.patient_count }));
      return { rows, rowCount: rows.length };
    }

    if (normalized.includes('from doctor_schedules')) {
      let rows = schedules;
      if (normalized.includes('start_time <')) {
        const [doctorId, dayOfWeek, startTime, endTime] = values;
        rows = schedules.filter(
          (s) => s.doctor_id === doctorId && s.day_of_week === dayOfWeek && s.start_time < endTime && s.end_time > startTime,
        );
      } else if (normalized.includes('where doctor_id = $1')) {
        rows = schedules.filter((s) => s.doctor_id === values[0]);
      } else if (normalized.includes('where facility_id = $1')) {
        rows = schedules.filter((s) => s.facility_id === values[0]);
      }
      const copies = rows.map((s) => ({ ...s }));
      return { rows: copies, rowCount: copies.length };
    }

    if (normalized.startsWith('update facility_resources')) {
      const [resourceId, version] = values;
      const resource = resources.find((r) => r.id === resourceId);
      if (!resource) return { rows: [], rowCount: 0 };
      if (normalized.includes('available = available - 1')) {
        if (!(resource.available > 0 && Number(resource.version) === Number(version))) {
          return { rows: [], rowCount: 0 };
        }
        resource.available -= 1;
        resource.version += 1;
        resource.updated_at = new Date().toISOString();
        return { rows: [{ ...resource }], rowCount: 1 };
      }
      if (normalized.includes('available = available + 1')) {
        resource.available += 1;
        resource.version += 1;
        resource.updated_at = new Date().toISOString();
        return { rows: [{ ...resource }], rowCount: 1 };
      }
      return { rows: [], rowCount: 0 };
    }

    if (normalized.includes('from facility_resources')) {
      let rows = resources;
      if (normalized.includes('order by (available > 0)')) {
        const [facilityId, resourceType, specialty] = values;
        rows = resources
          .filter((r) => r.facility_id === facilityId && r.resource_type === resourceType)
          .sort((a, b) => {
            const availRank = (r) => (r.available > 0 ? 0 : 1);
            const specRank = (r) => (r.specialty === specialty ? 0 : r.specialty == null ? 1 : 2);
            return availRank(a) - availRank(b) || specRank(a) - specRank(b);
          })
          .slice(0, 1);
      } else if (normalized.includes('where facility_id = $1')) {
        rows = resources.filter((r) => r.facility_id === values[0]);
      }
      const copies = rows.map((r) => ({ ...r }));
      return { rows: copies, rowCount: copies.length };
    }

    if (normalized.startsWith('update referrals')) {
      if (normalized.includes("status = 'declined'")) {
        const [id, reason, doctorId] = values;
        const referral = referrals.find((r) => r.id === id);
        if (!referral || referral.status !== 'requested') return { rows: [], rowCount: 0 };
        referral.status = 'declined';
        referral.decline_reason = reason ?? null;
        referral.decided_by = doctorId ?? null;
        referral.updated_at = new Date().toISOString();
        return { rows: [{ ...referral }], rowCount: 1 };
      }
      if (normalized.includes("status = 'held'")) {
        const [resourceId, doctorId, holdMinutes, referralId] = values;
        const referral = referrals.find((r) => r.id === referralId);
        if (!referral || referral.status !== 'requested') return { rows: [], rowCount: 0 };
        referral.status = 'held';
        referral.resource_id = resourceId ?? null;
        referral.decided_by = doctorId ?? null;
        referral.hold_expires_at = new Date(Date.now() + Number(holdMinutes) * 60000).toISOString();
        referral.updated_at = new Date().toISOString();
        return { rows: [{ ...referral }], rowCount: 1 };
      }
      if (normalized.includes("status = 'expired'")) {
        const referral = referrals.find((r) => r.id === values[0]);
        if (!referral) return { rows: [], rowCount: 0 };
        referral.status = 'expired';
        referral.updated_at = new Date().toISOString();
        return { rows: [{ ...referral }], rowCount: 1 };
      }
      return { rows: [], rowCount: 0 };
    }

    if (normalized.startsWith('insert into referrals')) {
      const [patientId, fromFacilityId, toFacilityId, resourceId, specialtyNeeded, rankScore, breakdown, requestedBy] = values;
      const referral = {
        id: randomUUID(),
        patient_id: patientId,
        from_facility_id: fromFacilityId ?? null,
        to_facility_id: toFacilityId,
        resource_id: resourceId ?? null,
        specialty_needed: specialtyNeeded ?? null,
        rank_score: rankScore ?? null,
        score_breakdown: typeof breakdown === 'string' ? JSON.parse(breakdown) : breakdown,
        status: 'requested',
        decline_reason: null,
        hold_expires_at: null,
        requested_by: requestedBy ?? null,
        decided_by: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      referrals.push(referral);
      return { rows: [{ ...referral }], rowCount: 1 };
    }

    if (normalized.includes('from referrals')) {
      if (normalized.includes('for update')) {
        const now = Date.now();
        const rows = referrals
          .filter((r) => r.status === 'held' && r.hold_expires_at && new Date(r.hold_expires_at).getTime() < now)
          .map((r) => ({ id: r.id, resource_id: r.resource_id }));
        return { rows, rowCount: rows.length };
      }
      if (normalized.includes('where id = $1') && !normalized.includes('order by created_at')) {
        const referral = referrals.find((r) => r.id === values[0]);
        return { rows: referral ? [{ ...referral }] : [], rowCount: referral ? 1 : 0 };
      }
      const rows = applyDynamicFilters(referrals, normalized, values).map((r) => ({ ...r }));
      return { rows, rowCount: rows.length };
    }

    if (normalized.startsWith('update users') && normalized.includes('is_online')) {
      const [userId, online] = values;
      const user = users.find((u) => u.id === userId && u.role === 'driver');
      if (!user) return { rows: [], rowCount: 0 };
      user.is_online = online;
      return { rows: [{ id: user.id, name: user.name, role: user.role, is_online: user.is_online }], rowCount: 1 };
    }

    if (normalized.startsWith('update ambulance_requests')) {
      if (normalized.includes("status = 'accepted'")) {
        const [id, driverId] = values;
        const request = ambulanceRequests.find((r) => r.id === id);
        if (!request || request.status !== 'requested') return { rows: [], rowCount: 0 };
        request.driver_id = driverId;
        request.status = 'accepted';
        request.updated_at = new Date().toISOString();
        return { rows: [{ ...request }], rowCount: 1 };
      }
      const [id, status, driverId] = values;
      const request = ambulanceRequests.find((r) => r.id === id);
      if (!request || (driverId !== null && driverId !== undefined && request.driver_id !== driverId)) {
        return { rows: [], rowCount: 0 };
      }
      request.status = status;
      request.updated_at = new Date().toISOString();
      return { rows: [{ ...request }], rowCount: 1 };
    }

    if (normalized.startsWith('insert into ambulance_requests')) {
      const [patientId, referralId, pickupText, destinationFacilityId, etaMinutes] = values;
      const request = {
        id: randomUUID(),
        patient_id: patientId,
        referral_id: referralId ?? null,
        driver_id: null,
        pickup_text: pickupText ?? null,
        destination_facility_id: destinationFacilityId ?? null,
        eta_minutes: etaMinutes ?? null,
        status: 'requested',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      ambulanceRequests.push(request);
      return { rows: [{ ...request }], rowCount: 1 };
    }

    if (normalized.includes('from ambulance_requests')) {
      if (normalized.includes('where id = $1') && !normalized.includes('order by created_at')) {
        const request = ambulanceRequests.find((r) => r.id === values[0]);
        return { rows: request ? [{ ...request }] : [], rowCount: request ? 1 : 0 };
      }
      const rows = applyDynamicFilters(ambulanceRequests, normalized, values).map((r) => ({ ...r }));
      return { rows, rowCount: rows.length };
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

-- CareSynapse — PostgreSQL schema (Supabase)
-- Simulated hackathon network: 4 facilities, seeded role accounts.
-- Apply once, then run the seed. Demo reset upserts deterministic fixture rows only.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------- Facilities ----------
CREATE TABLE facilities (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT NOT NULL,
  type          TEXT NOT NULL CHECK (type IN ('govt_medical','district','upazila','private_clinic')),
  is_hub        BOOLEAN NOT NULL DEFAULT FALSE,
  address       TEXT,
  phone         TEXT,
  ambulance_phone TEXT,
  latitude      NUMERIC(9,6),
  longitude     NUMERIC(9,6),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- Users (seeded role accounts) ----------
CREATE TABLE users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL CHECK (role IN ('patient','doctor','driver','admin')),
  facility_id   UUID REFERENCES facilities(id),
  patient_id    UUID,               -- set when role = 'patient'
  is_verified   BOOLEAN NOT NULL DEFAULT TRUE,
  is_online     BOOLEAN NOT NULL DEFAULT FALSE,  -- drivers
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- Patients: one row per source record, linked not erased ----------
CREATE TABLE patients (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name       TEXT NOT NULL,
  date_of_birth   DATE,
  gender          TEXT CHECK (gender IN ('female','male','other')),
  phone_masked    TEXT,
  nid_masked      TEXT,
  blood_group     TEXT,
  source_facility_id UUID REFERENCES facilities(id),
  completeness_score NUMERIC(5,2) NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE users
  ADD CONSTRAINT fk_users_patient
  FOREIGN KEY (patient_id) REFERENCES patients(id);

-- Human-confirmed links between source records of the same person.
CREATE TABLE patient_links (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_a_id    UUID NOT NULL REFERENCES patients(id),
  patient_b_id    UUID NOT NULL REFERENCES patients(id),
  match_score     NUMERIC(5,2) NOT NULL,
  match_reasons   JSONB NOT NULL DEFAULT '[]',
  status          TEXT NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending','confirmed','rejected','unlinked')),
  confirmed_by    UUID REFERENCES users(id),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (patient_a_id, patient_b_id),
  CHECK (patient_a_id <> patient_b_id)
);

-- Consent sharing: patient grants a doctor access by toggle/code/QR.
CREATE TABLE record_shares (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id    UUID NOT NULL REFERENCES patients(id),
  doctor_id     UUID NOT NULL REFERENCES users(id),
  share_code    TEXT UNIQUE,
  status        TEXT NOT NULL DEFAULT 'active'
                CHECK (status IN ('active','revoked','expired')),
  expires_at    TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- Clinical records ----------
CREATE TABLE encounters (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id    UUID NOT NULL REFERENCES patients(id),
  facility_id   UUID REFERENCES facilities(id),
  doctor_id     UUID REFERENCES users(id),
  encounter_type TEXT NOT NULL DEFAULT 'visit',
  diagnosis     TEXT,
  notes         TEXT,
  visited_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE conditions (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id    UUID NOT NULL REFERENCES patients(id),
  encounter_id  UUID REFERENCES encounters(id),
  name          TEXT NOT NULL,
  status        TEXT NOT NULL DEFAULT 'active',
  recorded_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE medications (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id    UUID NOT NULL REFERENCES patients(id),
  encounter_id  UUID REFERENCES encounters(id),
  name          TEXT NOT NULL,
  dose          TEXT,
  frequency     TEXT,
  is_current    BOOLEAN NOT NULL DEFAULT TRUE,
  recorded_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE allergies (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id    UUID NOT NULL REFERENCES patients(id),
  substance     TEXT NOT NULL,
  reaction      TEXT,
  source_facility_id UUID REFERENCES facilities(id),
  recorded_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE lab_results (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id    UUID NOT NULL REFERENCES patients(id),
  encounter_id  UUID REFERENCES encounters(id),
  test_name     TEXT NOT NULL,
  result_value  TEXT,
  unit          TEXT,
  tested_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- Vitals & NEWS2 triage ----------
CREATE TABLE vitals (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id          UUID NOT NULL REFERENCES patients(id),
  facility_id         UUID REFERENCES facilities(id),
  recorded_by         UUID REFERENCES users(id),   -- nurse/triage staff
  respiratory_rate    INT,
  spo2                INT,
  on_oxygen           BOOLEAN NOT NULL DEFAULT FALSE,
  systolic_bp         INT,
  pulse               INT,
  consciousness       TEXT CHECK (consciousness IN ('alert','confusion','voice','pain','unresponsive')),
  temperature_c       NUMERIC(4,1),
  measured_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE triage_assessments (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id      UUID NOT NULL REFERENCES patients(id),
  vitals_id       UUID NOT NULL REFERENCES vitals(id),
  news2_score     INT,                -- NULL when vitals incomplete
  band            TEXT CHECK (band IN ('low','low_medium','medium','high','incomplete')),
  score_breakdown JSONB NOT NULL DEFAULT '{}',
  override_band   TEXT CHECK (override_band IN ('low','low_medium','medium','high')),
  override_reason TEXT,
  overridden_by   UUID REFERENCES users(id),
  queue_token     TEXT,
  arrived_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- Facility resources & doctor schedule ----------
CREATE TABLE facility_resources (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  facility_id       UUID NOT NULL REFERENCES facilities(id),
  resource_type     TEXT NOT NULL CHECK (resource_type IN ('bed','icu','oxygen','hdu')),
  specialty         TEXT,
  total             INT NOT NULL DEFAULT 0,
  available         INT NOT NULL DEFAULT 0,
  upcoming_free     INT NOT NULL DEFAULT 0,  -- expected discharges
  version           INT NOT NULL DEFAULT 1,  -- optimistic lock for bed hold
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (facility_id, resource_type, specialty)
);

CREATE TABLE doctor_schedules (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id     UUID NOT NULL REFERENCES users(id),
  facility_id   UUID NOT NULL REFERENCES facilities(id),
  day_of_week   INT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  start_time    TIME NOT NULL,
  end_time      TIME NOT NULL,
  is_on_call    BOOLEAN NOT NULL DEFAULT FALSE
);

-- ---------- Referrals & bed hold ----------
CREATE TABLE referrals (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id        UUID NOT NULL REFERENCES patients(id),
  from_facility_id  UUID REFERENCES facilities(id),
  to_facility_id    UUID NOT NULL REFERENCES facilities(id),
  resource_id       UUID REFERENCES facility_resources(id),
  specialty_needed  TEXT,
  rank_score        NUMERIC(6,2),
  score_breakdown   JSONB NOT NULL DEFAULT '{}',
  status            TEXT NOT NULL DEFAULT 'requested'
                    CHECK (status IN ('requested','accepted','declined','held','arrived','completed','expired','cancelled')),
  decline_reason    TEXT,
  hold_expires_at   TIMESTAMPTZ,
  requested_by      UUID REFERENCES users(id),
  decided_by        UUID REFERENCES users(id),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Atomic bed hold (run inside one transaction):
--   UPDATE facility_resources
--      SET available = available - 1, version = version + 1
--    WHERE id = $1 AND available > 0 AND version = $2;
-- Zero rows updated = another referral took the last bed -> return 409.

-- ---------- Ambulance ----------
CREATE TABLE ambulance_requests (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id      UUID NOT NULL REFERENCES patients(id),
  referral_id     UUID REFERENCES referrals(id),
  driver_id       UUID REFERENCES users(id),
  pickup_text     TEXT,
  destination_facility_id UUID REFERENCES facilities(id),
  eta_minutes     INT,               -- simulated
  status          TEXT NOT NULL DEFAULT 'requested'
                  CHECK (status IN ('requested','accepted','on_the_way','picked_up','reached','cancelled')),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- Demand history for forecast ----------
CREATE TABLE daily_demand (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  facility_id   UUID NOT NULL REFERENCES facilities(id),
  demand_date   DATE NOT NULL,
  patient_count INT NOT NULL,
  bed_demand    INT NOT NULL DEFAULT 0,
  is_simulated  BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (facility_id, demand_date)
);

-- ---------- Audit ----------
CREATE TABLE audit_logs (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id      UUID REFERENCES users(id),
  actor_role    TEXT,
  action        TEXT NOT NULL,       -- view_record, link, override, referral, bed_hold, share, denied...
  entity_type   TEXT,
  entity_id     UUID,
  details       JSONB NOT NULL DEFAULT '{}',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------- Indexes ----------
CREATE INDEX idx_patients_name        ON patients (lower(full_name));
CREATE INDEX idx_links_status         ON patient_links (status);
CREATE INDEX idx_encounters_patient   ON encounters (patient_id, visited_at DESC);
CREATE INDEX idx_vitals_patient       ON vitals (patient_id, measured_at DESC);
CREATE INDEX idx_triage_queue         ON triage_assessments (band, arrived_at);
CREATE INDEX idx_resources_facility   ON facility_resources (facility_id);
CREATE INDEX idx_referrals_status     ON referrals (status, created_at DESC);
CREATE INDEX idx_ambulance_status     ON ambulance_requests (status);
CREATE INDEX idx_demand_facility_date ON daily_demand (facility_id, demand_date);
CREATE INDEX idx_audit_entity         ON audit_logs (entity_type, entity_id, created_at DESC);

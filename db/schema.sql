CREATE TABLE IF NOT EXISTS users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name          text NOT NULL,
  email         text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  role          text NOT NULL CHECK (role IN ('patient', 'reception', 'doctor'))
);

CREATE TABLE IF NOT EXISTS doctors (
  id         text PRIMARY KEY,
  name       text NOT NULL,
  speciality text NOT NULL,
  weekdays   smallint[] NOT NULL, -- 1 = Monday ... 7 = Sunday
  opens      time NOT NULL,
  closes     time NOT NULL
);
-- Links a doctor's login to their schedule. Empty for patients and reception.
ALTER TABLE users ADD COLUMN IF NOT EXISTS doctor_id text UNIQUE REFERENCES doctors(id);

CREATE TABLE IF NOT EXISTS appointments (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES users(id),
  doctor_id  text NOT NULL REFERENCES doctors(id),
  start_at   timestamptz NOT NULL,
  status     text NOT NULL DEFAULT 'BOOKED' CHECK (status IN ('BOOKED', 'CANCELLED')),
  reason     text,
  version    int NOT NULL DEFAULT 1 -- increases on every change, so an old proposal cannot be applied
);

-- The final guard against double booking: two BOOKED rows can never share a doctor and time.
CREATE UNIQUE INDEX IF NOT EXISTS one_booking_per_doctor_slot
  ON appointments (doctor_id, start_at) WHERE status = 'BOOKED';
-- A patient cannot be in two places at once.
CREATE UNIQUE INDEX IF NOT EXISTS one_booking_per_patient_slot
  ON appointments (patient_id, start_at) WHERE status = 'BOOKED';

-- A change the assistant has suggested. Nothing in appointments changes until it is confirmed.
CREATE TABLE IF NOT EXISTS proposals (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id       uuid NOT NULL REFERENCES users(id),
  action           text NOT NULL CHECK (action IN ('book', 'reschedule', 'cancel')),
  doctor_id        text NOT NULL REFERENCES doctors(id),
  appointment_id   uuid REFERENCES appointments(id),
  expected_version int,
  old_start        timestamptz,
  new_start        timestamptz,
  reason           text,
  language         text NOT NULL,
  status           text NOT NULL DEFAULT 'PENDING',
  expires_at       timestamptz NOT NULL DEFAULT now() + interval '10 minutes'
);
CREATE UNIQUE INDEX IF NOT EXISTS one_pending_proposal_per_patient
  ON proposals (patient_id) WHERE status = 'PENDING';

CREATE TABLE IF NOT EXISTS change_log (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  appointment_id uuid NOT NULL REFERENCES appointments(id),
  action         text NOT NULL CHECK (action IN ('BOOKED', 'RESCHEDULED', 'CANCELLED')),
  old_start      timestamptz,
  new_start      timestamptz,
  by_user        uuid NOT NULL REFERENCES users(id),
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS conversations (
  patient_id uuid PRIMARY KEY REFERENCES users(id),
  state      jsonb NOT NULL
);

CREATE TABLE IF NOT EXISTS messages (
  seq        bigserial,
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES users(id),
  content    jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

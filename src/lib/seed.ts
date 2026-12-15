import bcrypt from "bcryptjs";
import { db, withTransaction } from "./db";
import { dateTime } from "./clinic";

const PASSWORD = "Demo123!";
const USERS = [
  ["Reception", "reception@shifacare.example", "reception"],
  ["Bilal Hassan", "bilal@shifacare.example", "patient"],
  ["Usama Tariq", "usama@shifacare.example", "patient"],
  ["Rabia Anwar", "rabia@shifacare.example", "patient"],
  ["Hira Siddiqui", "hira@shifacare.example", "patient"],
  ["Dr. Nadia Rehman", "nadia@shifacare.example", "doctor", "nadia"],
  ["Dr. Kashif Mir", "kashif@shifacare.example", "doctor", "kashif"],
  ["Dr. Amna Farooq", "amna@shifacare.example", "doctor", "amna"],
];
const DOCTORS = [
  ["nadia", "Dr. Nadia Rehman", "General Physician", [1, 2, 3, 4, 5], "10:00", "13:00"],
  ["kashif", "Dr. Kashif Mir", "Dentist", [1, 3, 5], "15:00", "18:00"],
  ["amna", "Dr. Amna Farooq", "Paediatrician (children)", [2, 4], "11:00", "14:00"],
];
const APPOINTMENTS = [
  ["bilal@shifacare.example", "nadia", dateTime("2026-12-17", "11:00"), null],
  ["usama@shifacare.example", "kashif", dateTime("2026-12-16", "16:00"), null],
  ["rabia@shifacare.example", "amna", dateTime("2026-12-17", "11:00"), "For her child"],
];

/** Accounts and doctors. Safe to run again. */
export async function seedAccounts(): Promise<void> {
  for (const doctor of DOCTORS) {
    await db().query(
      `INSERT INTO doctors (id, name, speciality, weekdays, opens, closes) VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (id) DO UPDATE SET name = $2, speciality = $3, weekdays = $4, opens = $5, closes = $6`,
      doctor,
    );
  }
  const hash = await bcrypt.hash(PASSWORD, 10);
  for (const [name, email, role, doctorId = null] of USERS) {
    await db().query(
      `INSERT INTO users (name, email, role, password_hash, doctor_id) VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (email) DO UPDATE SET name = $1, role = $3, password_hash = $4, doctor_id = $5`,
      [name, email, role, hash, doctorId],
    );
  }
}

/** Deletes all appointments and chats, then restores exactly the three seeded appointments. */
export async function resetDemo(): Promise<void> {
  await withTransaction(async (client) => {
    await client.query("TRUNCATE change_log, proposals, appointments, messages, conversations");
    for (const appointment of APPOINTMENTS) {
      await client.query(
        "INSERT INTO appointments (patient_id, doctor_id, start_at, reason) SELECT id, $2, $3, $4 FROM users WHERE email = $1",
        appointment,
      );
    }
  });
}

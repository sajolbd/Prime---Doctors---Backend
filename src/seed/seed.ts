import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import 'dotenv/config';
import { connectDatabase } from '../db/connect.js';
import { Speciality } from '../models/speciality.js';
import { Symptom } from '../models/symptom.js';
import { Doctor } from '../models/doctor.js';
import { Staff } from '../models/staff.js';
import { Commission } from '../models/commission.js';
import { User } from '../models/user.js';
import { Appointment } from '../models/appointment.js';
import { SiteContent } from '../models/site-content.js';
import { addDaysISO, todayISO } from '../lib/slots.js';

interface SeedDoctor {
  id: string;
  name_en: string;
  name_bn: string;
  photo?: string;
  bmdcNo: string;
  degrees: string[];
  specialityId: string;
  fee: number;
  mode: 'physical' | 'online' | 'both';
  division: string;
  district: string;
  area: string;
  schedule: { day: string; start: string; end: string; capacity?: number }[];
  experienceYears: number;
  gender: 'male' | 'female';
  languages: string[];
  bio_en: string;
  bio_bn: string;
}

interface SeedSpeciality {
  id: string;
  name_en: string;
  name_bn: string;
  description_en: string;
  description_bn: string;
  icon: string;
}

interface SeedSymptom {
  id: string;
  keywords_en: string[];
  keywords_bn: string[];
  specialityId: string;
  emergency?: boolean;
  popular?: boolean;
}

const here = path.dirname(fileURLToPath(import.meta.url));
const data = JSON.parse(readFileSync(path.join(here, 'seed-data.json'), 'utf8')) as {
  doctors: SeedDoctor[];
  specialities: SeedSpeciality[];
  symptoms: SeedSymptom[];
  staff: { id: string; name: string; role: 'admin' | 'staff'; phone: string; active: boolean }[];
  commissions: Record<string, number>;
};

const STAFF_LOGINS: Record<string, { username: string; password: string }> = {
  'st-01': { username: 'admin', password: 'admin123' },
  'st-02': { username: 'staff', password: 'staff123' },
  'st-03': { username: 'kamal', password: 'staff123' },
  'st-04': { username: 'sadia', password: 'staff123' },
};

async function seed(): Promise<void> {
  await connectDatabase();

  // Idempotent: wipe and re-create reference data. Appointments, users and
  // chat sessions are preserved so demo bookings survive a re-seed.
  await Promise.all([
    Speciality.deleteMany({}),
    Symptom.deleteMany({}),
    Doctor.deleteMany({}),
    Commission.deleteMany({}),
  ]);

  const specialityBySlug = new Map<string, mongoose.Types.ObjectId>();
  for (const s of data.specialities) {
    const { id, ...rest } = s;
    const created = await Speciality.create(rest);
    specialityBySlug.set(id, created._id);
  }
  console.log(`specialities: ${specialityBySlug.size}`);

  const doctorByCode = new Map<string, mongoose.Types.ObjectId>();
  for (const d of data.doctors) {
    const specialityId = specialityBySlug.get(d.specialityId);
    if (!specialityId) throw new Error(`Unknown speciality ${d.specialityId} for ${d.id}`);
    const { id, specialityId: _slug, ...rest } = d;
    const created = await Doctor.create({ ...rest, code: id, specialityId });
    doctorByCode.set(id, created._id);
  }
  console.log(`doctors: ${doctorByCode.size}`);

  for (const s of data.symptoms) {
    const specialityId = specialityBySlug.get(s.specialityId);
    if (!specialityId) throw new Error(`Unknown speciality ${s.specialityId} for symptom ${s.id}`);
    const { id: _id, specialityId: _slug, ...rest } = s;
    await Symptom.create({ ...rest, specialityId });
  }
  console.log(`symptoms: ${data.symptoms.length}`);

  for (const member of data.staff) {
    const login = STAFF_LOGINS[member.id] ?? { username: member.id, password: 'staff123' };
    const passwordHash = await bcrypt.hash(login.password, 10);
    await Staff.updateOne(
      { username: login.username },
      { $set: { name: member.name, role: member.role, phone: member.phone, active: member.active, passwordHash } },
      { upsert: true },
    );
  }
  console.log(`staff: ${data.staff.length}`);

  for (const [code, percent] of Object.entries(data.commissions)) {
    if (!doctorByCode.has(code)) continue;
    await Commission.updateOne({ doctorCode: code }, { $set: { percent } }, { upsert: true });
  }
  console.log(`commissions: ${Object.keys(data.commissions).length}`);

  // Demo patient account + a few appointments so the dashboard has data.
  const demoPhone = '01712345678';
  const demoUser = await User.findOneAndUpdate(
    { phone: demoPhone },
    { $set: { name: 'Demo User', passwordHash: await bcrypt.hash('demo123', 10) } },
    { upsert: true, new: true },
  );
  const existingDemo = await Appointment.countDocuments({ patientAccountPhone: demoPhone });
  if (existingDemo === 0) {
    const samples: { doctorCode: string; dayOffset: number; slot: string; serial: number; problem: string; status: 'confirmed' | 'completed' | 'pending' }[] = [
      { doctorCode: 'd-01', dayOffset: 1, slot: '17:00-21:00', serial: 3, problem: 'Chest discomfort while walking', status: 'confirmed' },
      { doctorCode: 'd-03', dayOffset: -4, slot: '17:00-20:00', serial: 5, problem: 'Itching on both arms', status: 'completed' },
      { doctorCode: 'd-17', dayOffset: 3, slot: '17:00-20:00', serial: 2, problem: 'Fever for 3 days', status: 'pending' },
    ];
    for (const s of samples) {
      const doctorId = doctorByCode.get(s.doctorCode);
      if (!doctorId) continue;
      await Appointment.create({
        doctorId,
        patientAccountPhone: demoUser.phone,
        date: addDaysISO(todayISO(), s.dayOffset),
        slot: s.slot,
        serial: s.serial,
        patientName: 'Demo User',
        phone: demoPhone,
        age: 34,
        gender: 'male',
        problem: s.problem,
        mode: 'physical',
        status: s.status,
      });
    }
    console.log('sample appointments: 3');
  }

  // Default CMS content — empty values mean "use the translation defaults".
  const cmsDefaults: { key: string; values: Record<string, string> }[] = [
    { key: 'banner', values: { enabled: 'true', text_en: '', text_bn: '' } },
  ];
  for (const item of cmsDefaults) {
    await SiteContent.updateOne({ key: item.key }, { $setOnInsert: item }, { upsert: true });
  }

  await mongoose.disconnect();
  console.log('Seed complete.');
}

void seed().catch((error) => {
  console.error('Seed failed:', error);
  process.exit(1);
});

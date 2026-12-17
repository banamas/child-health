import "server-only";
import { randomInt } from "node:crypto";
import { db } from "./db";
import { entryInput, toDbFields, type EntryInput } from "./entries";
import { addDays, atLocal, dayKey } from "./time";

// Демо для показа: SMS не уходит, код виден на экране, кнопка «Демо-вход»
// создаёт каждому посетителю свою семью с примером болезни.
export const isDemo = () => process.env.DEMO_MODE === "1";

// Номера демо-пользователей: +7 700 0XX XX XX. Реальные номера сюда не попадают.
export const DEMO_PREFIX = "+77000";
const demoPhone = () => `${DEMO_PREFIX}${String(randomInt(0, 1_000_000)).padStart(6, "0")}`;
const DEMO_TTL_MS = 2 * 24 * 60 * 60_000;

// Запись дневника в формате ввода приложения, «d» — сколько дней назад.
type Plan = { d: number; at: string; end?: string; e: EntryInput };

const AISHA: Plan[] = [
  // Позавчера: насморк, вечером поднялась температура.
  { d: 2, at: "07:40", e: { type: "FOOD", items: ["Грудь"], amount: "all" } },
  { d: 2, at: "10:15", e: { type: "SYMPTOM", list: ["runny"], note: "Прозрачные сопли" } },
  { d: 2, at: "12:30", end: "14:10", e: { type: "SLEEP" } },
  { d: 2, at: "13:00", e: { type: "DIAPER", kind: "wet" } },
  { d: 2, at: "15:00", e: { type: "FOOD", items: ["Каша", "Пюре"], amount: "some" } },
  { d: 2, at: "18:20", e: { type: "TEMP", tempTenths: 376 } },
  { d: 2, at: "21:40", e: { type: "TEMP", tempTenths: 384, note: "Горячий лоб, капризничает" } },
  { d: 2, at: "21:45", e: { type: "MED", medName: "Парацетамол", medDose: "120 мг" } },
  { d: 2, at: "22:30", end: "06:50", e: { type: "SLEEP", note: "Просыпалась 3 раза" } },
  { d: 2, at: "23:00", e: { type: "TEMP", tempTenths: 373 } },
  // Вчера: температура держится, кашель, плохой аппетит.
  { d: 1, at: "07:10", e: { type: "TEMP", tempTenths: 381 } },
  { d: 1, at: "07:30", e: { type: "FOOD", items: ["Грудь"], amount: "some" } },
  { d: 1, at: "08:00", e: { type: "DIAPER", kind: "wet" } },
  { d: 1, at: "09:30", e: { type: "SYMPTOM", list: ["cough", "runny", "appetite"] } },
  { d: 1, at: "11:20", e: { type: "STOOL", kind: "mushy" } },
  { d: 1, at: "12:40", e: { type: "TEMP", tempTenths: 389 } },
  { d: 1, at: "12:45", e: { type: "MED", medName: "Ибупрофен", medDose: "100 мг" } },
  { d: 1, at: "13:10", end: "15:05", e: { type: "SLEEP" } },
  { d: 1, at: "15:30", e: { type: "TEMP", tempTenths: 376 } },
  { d: 1, at: "16:00", e: { type: "FOOD", items: ["Суп"], amount: "none", note: "Отказалась, попила воды" } },
  { d: 1, at: "17:15", e: { type: "DIAPER", kind: "wet" } },
  { d: 1, at: "20:50", e: { type: "TEMP", tempTenths: 386 } },
  { d: 1, at: "20:55", e: { type: "MED", medName: "Парацетамол", medDose: "120 мг" } },
  { d: 1, at: "22:00", end: "07:00", e: { type: "SLEEP", note: "Кашляла ночью" } },
  { d: 1, at: "23:40", e: { type: "OTHER", note: "Тёрла правое ухо" } },
  // Сегодня.
  { d: 0, at: "07:05", e: { type: "TEMP", tempTenths: 380 } },
  { d: 0, at: "07:20", e: { type: "FOOD", items: ["Грудь"], amount: "all" } },
  { d: 0, at: "08:10", e: { type: "DIAPER", kind: "both" } },
  { d: 0, at: "09:00", e: { type: "SYMPTOM", list: ["cough", "ear"], note: "Кашель влажный" } },
  { d: 0, at: "10:30", e: { type: "TEMP", tempTenths: 387 } },
  { d: 0, at: "10:35", e: { type: "MED", medName: "Ибупрофен", medDose: "100 мг" } },
  { d: 0, at: "11:00", end: "12:40", e: { type: "SLEEP" } },
  { d: 0, at: "13:00", e: { type: "TEMP", tempTenths: 375 } },
  { d: 0, at: "13:20", e: { type: "FOOD", items: ["Каша"], amount: "some" } },
];

const ALIKHAN: Plan[] = [
  { d: 1, at: "08:00", e: { type: "FOOD", items: ["Каша"], amount: "all" } },
  { d: 1, at: "13:00", end: "15:00", e: { type: "SLEEP" } },
  { d: 1, at: "18:00", e: { type: "STOOL", kind: "normal" } },
  { d: 0, at: "08:10", e: { type: "FOOD", items: ["Каша", "Фрукты"], amount: "all" } },
  { d: 0, at: "12:50", e: { type: "OTHER", note: "Сделали прививку, место укола не красное" } },
];

// История сдвигается так, чтобы последняя запись была ~20 минут назад,
// в какое бы время суток ни открыли демо.
const LAST = { d: 0, at: "13:20" };

function entriesOf(plan: Plan[], childId: string, authorIds: string[], now: Date) {
  const today = dayKey(now);
  const step = 5 * 60_000;
  const shift = Math.floor((now.getTime() - 20 * 60_000 - atLocal(today, LAST.at)!.getTime()) / step) * step;
  return plan.flatMap((p, i) => {
    const day = addDays(today, -p.d);
    const at = new Date(atLocal(day, p.at)!.getTime() + shift);
    let endAt = p.end ? new Date(atLocal(day, p.end)!.getTime() + shift) : null;
    if (endAt && endAt <= at) endAt = new Date(endAt.getTime() + 24 * 60 * 60_000);
    if (at > now) return [];
    if (endAt && endAt > now) endAt = null; // ещё спит
    return [{ ...toDbFields(entryInput.parse(p.e)), childId, authorId: authorIds[i % 3 === 2 ? 1 : 0], at, endAt }];
  });
}

const birthAgo = (now: Date, months: number) => {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - months, Math.min(now.getUTCDate(), 28) - 3));
  return d;
};

async function cleanup(now: Date) {
  const cutoff = new Date(now.getTime() - DEMO_TTL_MS);
  const old = await db.user.findMany({ where: { phone: { startsWith: DEMO_PREFIX }, createdAt: { lt: cutoff } }, select: { id: true } });
  if (old.length === 0) return;
  const ids = old.map((u) => u.id);
  await db.child.deleteMany({ where: { members: { some: { userId: { in: ids } } } } });
  await db.user.deleteMany({ where: { id: { in: ids } } });
  await db.clinic.deleteMany({ where: { createdAt: { lt: cutoff }, members: { every: { phone: { startsWith: DEMO_PREFIX } } } } });
}

// Создаёт семью: мама (вход), папа, Айша (болеет 3-й день), Алихан; клинику, где мама — администратор.
export async function createDemoFamily(now = new Date()): Promise<{ userId: string; childId: string }> {
  await cleanup(now).catch((e) => console.error("demo cleanup failed", e));
  const [mom, dad] = await Promise.all([
    db.user.create({ data: { phone: demoPhone(), name: "Айгерим", consentAt: now } }),
    db.user.create({ data: { phone: demoPhone(), name: "Ерлан", consentAt: now } }),
  ]);
  const authors = [mom.id, dad.id];
  const today = dayKey(now);
  const date = (k: string) => new Date(k + "T00:00:00Z");
  const aishaBirth = birthAgo(now, 14);
  const aisha = await db.child.create({
    data: {
      name: "Айша",
      birthDate: aishaBirth,
      allergies: "Амоксициллин (сыпь)",
      bloodType: "II (A) Rh+",
      birthWeightG: 3350,
      birthHeightCm: 51,
      members: { create: authors.map((userId) => ({ userId })) },
      measurements: {
        create: [
          { date: date(addDays(today, -95)), weightG: 8600, heightCm: 71.5 },
          { date: date(addDays(today, -33)), weightG: 9400, heightCm: 75 },
        ],
      },
      vaccinations: {
        create: [
          ["БЦЖ", 0], ["Гепатит B", 0], ["АКДС", 60], ["Пневмококк", 60], ["АКДС", 120], ["Пневмококк", 120], ["Корь, краснуха, паротит (ККП)", 365],
        ].map(([name, days]) => ({ name: String(name), date: new Date(aishaBirth.getTime() + Number(days) * 86_400_000) })),
      },
      questions: {
        create: [
          { authorId: mom.id, text: "Можно ли чередовать парацетамол и ибупрофен?" },
          { authorId: dad.id, text: "Тёрла ухо — нужно ли смотреть уши?" },
        ],
      },
    },
  });
  const alikhan = await db.child.create({
    data: {
      name: "Алихан",
      birthDate: birthAgo(now, 31),
      bloodType: "II (A) Rh+",
      birthWeightG: 3600,
      birthHeightCm: 53,
      members: { create: authors.map((userId) => ({ userId })) },
      measurements: { create: [{ date: date(addDays(today, -20)), weightG: 13800, heightCm: 92 }] },
    },
  });
  await db.entry.createMany({
    data: [...entriesOf(AISHA, aisha.id, authors, now), ...entriesOf(ALIKHAN, alikhan.id, authors, now)],
  });

  // Клиника с врачами и отчётами за месяц, чтобы кабинет не был пустым.
  const clinic = await db.clinic.create({
    data: {
      name: "Детская поликлиника №3",
      city: "Алматы",
      members: {
        create: [
          { phone: mom.phone, name: "Айгерим Сапарова", specialty: "Заведующая", role: "ADMIN" },
          { phone: demoPhone(), name: "Бекова Динара Маратовна", specialty: "Педиатр" },
          { phone: demoPhone(), name: "Ким Ольга Викторовна", specialty: "Педиатр" },
          { phone: demoPhone(), name: "Нурланов Арман Серикович", specialty: "ЛОР" },
        ],
      },
    },
    include: { members: { where: { role: "DOCTOR" }, orderBy: { name: "asc" } } },
  });
  const monthStart = atLocal(`${today.slice(0, 7)}-01`, "09:00")!;
  const span = Math.max(1, now.getTime() - monthStart.getTime());
  const opened = [5, 3, 1].flatMap((n, i) => Array.from({ length: n }, (_, j) => ({ doctor: clinic.members[i], k: j })));
  await db.doctorAccess.createMany({
    data: opened.map(({ doctor, k }, idx) => {
      const at = new Date(monthStart.getTime() + Math.floor((span * (idx + 1)) / (opened.length + 2)));
      return {
        childId: k % 2 ? alikhan.id : aisha.id,
        createdById: mom.id,
        tokenHash: `demo-${aisha.id}-${idx}`,
        codeHash: `demo-${aisha.id}-${idx}`,
        createdAt: at,
        expiresAt: new Date(at.getTime() + 3 * 60 * 60_000),
        revokedAt: new Date(at.getTime() + 60 * 60_000),
        firstViewedAt: at,
        lastViewedAt: at,
        viewCount: 1,
        openedById: doctor.id,
      };
    }),
  });
  return { userId: mom.id, childId: aisha.id };
}

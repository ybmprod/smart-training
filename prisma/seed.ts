import bcrypt from "bcryptjs";
import { computeCanonicalLogHash } from "../src/domain/logbook/WeeklyLogRules";
import {
  ApplicationChannel,
  ApplicationStatus,
  CountdownState,
  HexcoLevel,
  IntakeStatus,
  PlacementRecordStatus,
  PlacementStatus,
  PrismaClient,
  QuotaStatus,
  RelocationScope,
  StudyMode,
  UserRole,
  WeeklyLogState,
  WorkStatus,
} from "../src/generated/prisma";

const prisma = new PrismaClient();

function addDays(base: Date, days: number): Date {
  const next = new Date(base);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

function resolveSeedPassword(): string {
  const configured = process.env.SEED_DEFAULT_PASSWORD?.trim();
  if (configured && configured.length >= 10) return configured;
  if (process.env.NODE_ENV === "production") {
    throw new Error("SEED_DEFAULT_PASSWORD must be set (min 10 chars) in production.");
  }
  return "PilotLedger#2026";
}

const TERMS_VERSION = process.env.CURRENT_TERMS_VERSION ?? "2026-12-31.1";

const PROGRAMS = [
  {
    hexcoCode: "HXC-NC-ICT",
    title: "Information Systems & Networks",
    level: HexcoLevel.NC,
    ojetDurationMonths: 6,
    modules: [
      "Structured Cabling & LAN Setup",
      "Hardware Diagnostics & Preventative Service",
      "Linux & Windows Server Administration",
      "Database Backup & Query Maintenance",
      "Helpdesk Ticketing & User Support",
      "Cyber Hygiene & Access Controls",
    ],
  },
  {
    hexcoCode: "HXC-ND-ELEC",
    title: "Electrical Power Engineering",
    level: HexcoLevel.ND,
    ojetDurationMonths: 12,
    modules: [
      "Three-Phase Distribution & Switchgear",
      "Motor Control & Contactor Panels",
      "Transformer Testing & Oil Sampling",
      "Earthing, Bonding & Protection Relays",
      "Solar Hybrid Inverters & Battery Banks",
      "Fault Tracing & Safety Lockout",
    ],
  },
  {
    hexcoCode: "HXC-HND-MECH",
    title: "Mechanical Plant Maintenance",
    level: HexcoLevel.HND,
    ojetDurationMonths: 12,
    modules: [
      "Pump & Compressor Overhaul",
      "CNC Turning & Precision Metrology",
      "Hydraulic Circuit Diagnostics",
      "Preventative Lubrication Schedules",
      "Welding Fabrication & NDT Checks",
      "Conveyor Alignment & Vibration Analysis",
    ],
  },
] as const;

const HOSTS = [
  {
    key: "indaba",
    canonicalName: "Indaba Ledger Systems",
    branchCity: "Bulawayo",
    province: "Bulawayo",
    verified: true,
    cohortHostBadge: true,
    avgResponseBusinessDays: 3.5,
    programCode: "HXC-NC-ICT",
    intakeKey: "cohortPush",
    totalSeats: 3,
    confirmedSeats: 2,
    supervisorName: "Gareth Holloway",
    supervisorEmail: "gareth.holloway@example.test",
    lastConfirmedDaysAgo: 4,
    status: QuotaStatus.OPEN,
  },
  {
    key: "qhawe",
    canonicalName: "Qhawe Foundry & Switchgear",
    branchCity: "Bulawayo",
    province: "Bulawayo",
    verified: true,
    cohortHostBadge: true,
    avgResponseBusinessDays: 4.2,
    programCode: "HXC-ND-ELEC",
    intakeKey: "priorityQueue",
    totalSeats: 3,
    confirmedSeats: 2,
    supervisorName: "Nkosikhona Mpofu",
    supervisorEmail: "nkosikhona.mpofu@example.test",
    lastConfirmedDaysAgo: 6,
    status: QuotaStatus.OPEN,
  },
  {
    key: "bruma",
    canonicalName: "Bruma Plant Engineering",
    branchCity: "Bulawayo",
    province: "Bulawayo",
    verified: true,
    cohortHostBadge: false,
    avgResponseBusinessDays: 5.8,
    programCode: "HXC-HND-MECH",
    intakeKey: "openSearch",
    totalSeats: 2,
    confirmedSeats: 0,
    supervisorName: "Mateo Salgado",
    supervisorEmail: "mateo.salgado@example.test",
    lastConfirmedDaysAgo: 3,
    status: QuotaStatus.OPEN,
  },
  {
    key: "alderbrook",
    canonicalName: "Alderbrook Supply Depot",
    branchCity: "Gweru",
    province: "Midlands",
    verified: true,
    cohortHostBadge: false,
    avgResponseBusinessDays: 6.1,
    programCode: "HXC-NC-ICT",
    intakeKey: "directClearing",
    totalSeats: 2,
    confirmedSeats: 0,
    supervisorName: "Imogen Halstead",
    supervisorEmail: "imogen.halstead@example.test",
    lastConfirmedDaysAgo: 2,
    status: QuotaStatus.OPEN,
  },
  {
    key: "mirador",
    canonicalName: "Mirador Power Works",
    branchCity: "Kwekwe",
    province: "Midlands",
    verified: true,
    cohortHostBadge: false,
    avgResponseBusinessDays: 2.9,
    programCode: "HXC-ND-ELEC",
    intakeKey: "directClearing",
    totalSeats: 3,
    confirmedSeats: 1,
    supervisorName: "Tomas Navarrete",
    supervisorEmail: "tomas.navarrete@example.test",
    lastConfirmedDaysAgo: 5,
    status: QuotaStatus.OPEN,
  },
  {
    key: "kora",
    canonicalName: "Kora Fieldworks Workshop",
    branchCity: "Bulawayo",
    province: "Bulawayo",
    verified: true,
    cohortHostBadge: false,
    avgResponseBusinessDays: 6.9,
    programCode: "HXC-HND-MECH",
    intakeKey: "priorityQueue",
    totalSeats: 2,
    confirmedSeats: 1,
    supervisorName: "Bramwell Keene",
    supervisorEmail: "bramwell.keene@example.test",
    lastConfirmedDaysAgo: 7,
    status: QuotaStatus.OPEN,
  },
  {
    key: "sorrel",
    canonicalName: "Sorrel Guild Fabrication",
    branchCity: "Bulawayo",
    province: "Bulawayo",
    verified: true,
    cohortHostBadge: false,
    avgResponseBusinessDays: 11.4,
    programCode: "HXC-HND-MECH",
    intakeKey: "cohortPush",
    totalSeats: 2,
    confirmedSeats: 0,
    supervisorName: "Maren Alder",
    supervisorEmail: "maren.alder@example.test",
    // Intentionally stale (>21 days) to exercise stale-quota exclusion
    lastConfirmedDaysAgo: 29,
    status: QuotaStatus.OPEN,
  },
  {
    key: "vela",
    canonicalName: "Vela Municipal Workshop",
    branchCity: "Bulawayo",
    province: "Bulawayo",
    verified: true,
    cohortHostBadge: false,
    avgResponseBusinessDays: 4.0,
    programCode: "HXC-ND-ELEC",
    intakeKey: "openSearch",
    totalSeats: 2,
    confirmedSeats: 0,
    supervisorName: "Valentina Herrera",
    supervisorEmail: "valentina.herrera@example.test",
    lastConfirmedDaysAgo: 1,
    status: QuotaStatus.OPEN,
  },
] as const;

type SeedTrainee = {
  regNumber: string;
  fullName: string;
  email: string;
  programCode: "HXC-NC-ICT" | "HXC-ND-ELEC" | "HXC-HND-MECH";
  intakeKey: "openSearch" | "cohortPush" | "priorityQueue" | "directClearing";
  studyMode: StudyMode;
  preferredCity: string;
  province: string;
  relocationScope: RelocationScope;
  placementStatus: PlacementStatus;
  countdownState: CountdownState;
  examFeeCleared: boolean;
};

const TRAINEES: SeedTrainee[] = [
  // Open Search tier (75 days before start)
  { regNumber: "BTP/27/ICT/001", fullName: "Nolwazi Ndlovu", email: "nolwazi.ndlovu@example.test", programCode: "HXC-NC-ICT", intakeKey: "openSearch", studyMode: StudyMode.FULL_TIME, preferredCity: "Bulawayo", province: "Bulawayo", relocationScope: RelocationScope.PROVINCE, placementStatus: PlacementStatus.UNPLACED, countdownState: CountdownState.RUNNING, examFeeCleared: false },
  { regNumber: "BTP/27/ICT/002", fullName: "Camilo Mendoza", email: "camilo.mendoza@example.test", programCode: "HXC-NC-ICT", intakeKey: "openSearch", studyMode: StudyMode.FULL_TIME, preferredCity: "Bulawayo", province: "Bulawayo", relocationScope: RelocationScope.ANYWHERE, placementStatus: PlacementStatus.UNPLACED, countdownState: CountdownState.RUNNING, examFeeCleared: false },
  { regNumber: "BTP/27/ELC/003", fullName: "Sibusisiwe Sibanda", email: "sibusisiwe.sibanda@example.test", programCode: "HXC-ND-ELEC", intakeKey: "openSearch", studyMode: StudyMode.FULL_TIME, preferredCity: "Bulawayo", province: "Bulawayo", relocationScope: RelocationScope.SAME_CITY, placementStatus: PlacementStatus.UNPLACED, countdownState: CountdownState.RUNNING, examFeeCleared: false },
  { regNumber: "BTP/27/ELC/004", fullName: "Rowan Tattershall", email: "rowan.tattershall@example.test", programCode: "HXC-ND-ELEC", intakeKey: "openSearch", studyMode: StudyMode.PART_TIME, preferredCity: "Gweru", province: "Midlands", relocationScope: RelocationScope.PROVINCE, placementStatus: PlacementStatus.UNPLACED, countdownState: CountdownState.RUNNING, examFeeCleared: false },
  { regNumber: "BTP/27/MCH/005", fullName: "Bhekizizwe Khumalo", email: "bhekizizwe.khumalo@example.test", programCode: "HXC-HND-MECH", intakeKey: "openSearch", studyMode: StudyMode.FULL_TIME, preferredCity: "Bulawayo", province: "Bulawayo", relocationScope: RelocationScope.ANYWHERE, placementStatus: PlacementStatus.UNPLACED, countdownState: CountdownState.RUNNING, examFeeCleared: false },
  { regNumber: "BTP/27/MCH/006", fullName: "Paloma Cisneros", email: "paloma.cisneros@example.test", programCode: "HXC-HND-MECH", intakeKey: "openSearch", studyMode: StudyMode.BLOCK_RELEASE, preferredCity: "Kwekwe", province: "Midlands", relocationScope: RelocationScope.PROVINCE, placementStatus: PlacementStatus.UNPLACED, countdownState: CountdownState.RUNNING, examFeeCleared: false },

  // Cohort Push tier (45 days before start)
  { regNumber: "BTP/27/ICT/007", fullName: "Thokozani Dlodlo", email: "thokozani.dlodlo@example.test", programCode: "HXC-NC-ICT", intakeKey: "cohortPush", studyMode: StudyMode.FULL_TIME, preferredCity: "Bulawayo", province: "Bulawayo", relocationScope: RelocationScope.PROVINCE, placementStatus: PlacementStatus.PLACED, countdownState: CountdownState.STOPPED, examFeeCleared: true },
  { regNumber: "BTP/27/ICT/008", fullName: "Renata Escobedo", email: "renata.escobedo@example.test", programCode: "HXC-NC-ICT", intakeKey: "cohortPush", studyMode: StudyMode.FULL_TIME, preferredCity: "Bulawayo", province: "Bulawayo", relocationScope: RelocationScope.PROVINCE, placementStatus: PlacementStatus.PLACED, countdownState: CountdownState.STOPPED, examFeeCleared: false },
  { regNumber: "BTP/27/ICT/009", fullName: "Alden Fairbairn", email: "alden.fairbairn@example.test", programCode: "HXC-NC-ICT", intakeKey: "cohortPush", studyMode: StudyMode.FULL_TIME, preferredCity: "Bulawayo", province: "Bulawayo", relocationScope: RelocationScope.SAME_CITY, placementStatus: PlacementStatus.UNPLACED, countdownState: CountdownState.RUNNING, examFeeCleared: false },
  { regNumber: "BTP/27/ELC/010", fullName: "Qaphela Nkomo", email: "qaphela.nkomo@example.test", programCode: "HXC-ND-ELEC", intakeKey: "cohortPush", studyMode: StudyMode.FULL_TIME, preferredCity: "Bulawayo", province: "Bulawayo", relocationScope: RelocationScope.ANYWHERE, placementStatus: PlacementStatus.PENDING_VERIFICATION, countdownState: CountdownState.PAUSED, examFeeCleared: false },
  { regNumber: "BTP/27/ELC/011", fullName: "Ines Villalobos", email: "ines.villalobos@example.test", programCode: "HXC-ND-ELEC", intakeKey: "cohortPush", studyMode: StudyMode.PART_TIME, preferredCity: "Bulawayo", province: "Bulawayo", relocationScope: RelocationScope.PROVINCE, placementStatus: PlacementStatus.UNPLACED, countdownState: CountdownState.RUNNING, examFeeCleared: false },
  { regNumber: "BTP/27/MCH/012", fullName: "Cressida Penn", email: "cressida.penn@example.test", programCode: "HXC-HND-MECH", intakeKey: "cohortPush", studyMode: StudyMode.FULL_TIME, preferredCity: "Bulawayo", province: "Bulawayo", relocationScope: RelocationScope.PROVINCE, placementStatus: PlacementStatus.UNPLACED, countdownState: CountdownState.RUNNING, examFeeCleared: false },
  { regNumber: "BTP/27/MCH/013", fullName: "Dumisani Mlilo", email: "dumisani.mlilo@example.test", programCode: "HXC-HND-MECH", intakeKey: "cohortPush", studyMode: StudyMode.FULL_TIME, preferredCity: "Gweru", province: "Midlands", relocationScope: RelocationScope.ANYWHERE, placementStatus: PlacementStatus.UNPLACED, countdownState: CountdownState.RUNNING, examFeeCleared: false },

  // Priority Queue tier (22 days before start)
  { regNumber: "BTP/27/ELC/014", fullName: "Zinhle Malinga", email: "zinhle.malinga@example.test", programCode: "HXC-ND-ELEC", intakeKey: "priorityQueue", studyMode: StudyMode.FULL_TIME, preferredCity: "Bulawayo", province: "Bulawayo", relocationScope: RelocationScope.PROVINCE, placementStatus: PlacementStatus.PLACED, countdownState: CountdownState.STOPPED, examFeeCleared: true },
  { regNumber: "BTP/27/ELC/015", fullName: "Jago Whitaker", email: "jago.whitaker@example.test", programCode: "HXC-ND-ELEC", intakeKey: "priorityQueue", studyMode: StudyMode.FULL_TIME, preferredCity: "Bulawayo", province: "Bulawayo", relocationScope: RelocationScope.PROVINCE, placementStatus: PlacementStatus.PLACED, countdownState: CountdownState.STOPPED, examFeeCleared: false },
  { regNumber: "BTP/27/ELC/016", fullName: "Marisol Aguilera", email: "marisol.aguilera@example.test", programCode: "HXC-ND-ELEC", intakeKey: "priorityQueue", studyMode: StudyMode.FULL_TIME, preferredCity: "Bulawayo", province: "Bulawayo", relocationScope: RelocationScope.ANYWHERE, placementStatus: PlacementStatus.UNPLACED, countdownState: CountdownState.RUNNING, examFeeCleared: false },
  { regNumber: "BTP/27/MCH/017", fullName: "Vusumuzi Nkala", email: "vusumuzi.nkala@example.test", programCode: "HXC-HND-MECH", intakeKey: "priorityQueue", studyMode: StudyMode.FULL_TIME, preferredCity: "Bulawayo", province: "Bulawayo", relocationScope: RelocationScope.PROVINCE, placementStatus: PlacementStatus.SELF_PLACED, countdownState: CountdownState.STOPPED, examFeeCleared: false },
  { regNumber: "BTP/27/MCH/018", fullName: "Tamsin Brindle", email: "tamsin.brindle@example.test", programCode: "HXC-HND-MECH", intakeKey: "priorityQueue", studyMode: StudyMode.BLOCK_RELEASE, preferredCity: "Bulawayo", province: "Bulawayo", relocationScope: RelocationScope.SAME_CITY, placementStatus: PlacementStatus.UNPLACED, countdownState: CountdownState.RUNNING, examFeeCleared: false },
  { regNumber: "BTP/27/ICT/019", fullName: "Rafael Coronado", email: "rafael.coronado@example.test", programCode: "HXC-NC-ICT", intakeKey: "priorityQueue", studyMode: StudyMode.FULL_TIME, preferredCity: "Gweru", province: "Midlands", relocationScope: RelocationScope.PROVINCE, placementStatus: PlacementStatus.UNPLACED, countdownState: CountdownState.RUNNING, examFeeCleared: false },

  // Direct Clearing tier (9 days before start)
  { regNumber: "BTP/27/ICT/020", fullName: "Nompilo Ndebele", email: "nompilo.ndebele@example.test", programCode: "HXC-NC-ICT", intakeKey: "directClearing", studyMode: StudyMode.FULL_TIME, preferredCity: "Gweru", province: "Midlands", relocationScope: RelocationScope.ANYWHERE, placementStatus: PlacementStatus.UNPLACED, countdownState: CountdownState.RUNNING, examFeeCleared: false },
  { regNumber: "BTP/27/ELC/021", fullName: "Ewan Caldecott", email: "ewan.caldecott@example.test", programCode: "HXC-ND-ELEC", intakeKey: "directClearing", studyMode: StudyMode.FULL_TIME, preferredCity: "Kwekwe", province: "Midlands", relocationScope: RelocationScope.ANYWHERE, placementStatus: PlacementStatus.PLACED, countdownState: CountdownState.STOPPED, examFeeCleared: true },
  { regNumber: "BTP/27/ELC/022", fullName: "Lindiwe Tshuma", email: "lindiwe.tshuma@example.test", programCode: "HXC-ND-ELEC", intakeKey: "directClearing", studyMode: StudyMode.FULL_TIME, preferredCity: "Bulawayo", province: "Bulawayo", relocationScope: RelocationScope.ANYWHERE, placementStatus: PlacementStatus.PENDING_VERIFICATION, countdownState: CountdownState.PAUSED, examFeeCleared: false },
  { regNumber: "BTP/27/MCH/023", fullName: "Diego Alcaraz", email: "diego.alcaraz@example.test", programCode: "HXC-HND-MECH", intakeKey: "directClearing", studyMode: StudyMode.FULL_TIME, preferredCity: "Bulawayo", province: "Bulawayo", relocationScope: RelocationScope.ANYWHERE, placementStatus: PlacementStatus.UNPLACED, countdownState: CountdownState.RUNNING, examFeeCleared: false },
  { regNumber: "BTP/27/MCH/024", fullName: "Fidelis Mlotshwa", email: "fidelis.mlotshwa@example.test", programCode: "HXC-HND-MECH", intakeKey: "directClearing", studyMode: StudyMode.FULL_TIME, preferredCity: "Kwekwe", province: "Midlands", relocationScope: RelocationScope.ANYWHERE, placementStatus: PlacementStatus.UNPLACED, countdownState: CountdownState.RUNNING, examFeeCleared: false },
  { regNumber: "BTP/27/ICT/025", fullName: "Soraya Delgado", email: "soraya.delgado@example.test", programCode: "HXC-NC-ICT", intakeKey: "directClearing", studyMode: StudyMode.PART_TIME, preferredCity: "Bulawayo", province: "Bulawayo", relocationScope: RelocationScope.PROVINCE, placementStatus: PlacementStatus.UNPLACED, countdownState: CountdownState.RUNNING, examFeeCleared: false },
];

async function main() {
  const now = new Date();
  const passwordHash = await bcrypt.hash(resolveSeedPassword(), 12);

  // 1. Polytechnic
  const poly = await prisma.polytechnic.upsert({
    where: {
      name_city: {
        name: "Bulawayo Technical Polytechnic",
        city: "Bulawayo",
      },
    },
    update: { province: "Bulawayo" },
    create: {
      name: "Bulawayo Technical Polytechnic",
      city: "Bulawayo",
      province: "Bulawayo",
    },
  });

  // 2. Staggered intakes so all 4 countdown tiers are live
  const intakeDefs = [
    { key: "openSearch", label: "2027 Intake A (Open Search)", startDate: addDays(now, 75), status: IntakeStatus.OPEN },
    { key: "cohortPush", label: "2027 Intake B (Cohort Push)", startDate: addDays(now, 45), status: IntakeStatus.OPEN },
    { key: "priorityQueue", label: "2027 Intake C (Priority Queue)", startDate: addDays(now, 22), status: IntakeStatus.OPEN },
    { key: "directClearing", label: "2027 Intake D (Direct Clearing)", startDate: addDays(now, 9), status: IntakeStatus.OPEN },
  ] as const;

  const intakeMap = new Map<string, string>();
  for (const def of intakeDefs) {
    const row = await prisma.intake.upsert({
      where: { label: def.label },
      update: { startDate: def.startDate, status: def.status },
      create: { label: def.label, startDate: def.startDate, status: def.status },
    });
    intakeMap.set(def.key, row.id);
  }

  // 3. HEXCO Programs
  const programMap = new Map<string, string>();
  for (const prog of PROGRAMS) {
    const row = await prisma.program.upsert({
      where: { hexcoCode: prog.hexcoCode },
      update: {
        title: prog.title,
        level: prog.level,
        ojetDurationMonths: prog.ojetDurationMonths,
        modulesJson: prog.modules,
      },
      create: {
        hexcoCode: prog.hexcoCode,
        title: prog.title,
        level: prog.level,
        ojetDurationMonths: prog.ojetDurationMonths,
        modulesJson: prog.modules,
      },
    });
    programMap.set(prog.hexcoCode, row.id);
  }

  // 4. Staff accounts (seeded only, never self-registerable)
  await prisma.user.upsert({
    where: { email: "mandlakhe.nyoni@example.test" },
    update: { fullName: "Mandlakhe Nyoni", role: UserRole.BOARD_ADMIN },
    create: {
      email: "mandlakhe.nyoni@example.test",
      fullName: "Mandlakhe Nyoni",
      passwordHash,
      role: UserRole.BOARD_ADMIN,
      polytechnicId: null,
      termsAcceptedAt: now,
      termsVersion: TERMS_VERSION,
    },
  });

  const coordinator = await prisma.user.upsert({
    where: { email: "lucia.paredes@example.test" },
    update: { fullName: "Lucia Paredes", role: UserRole.COORDINATOR, polytechnicId: poly.id },
    create: {
      email: "lucia.paredes@example.test",
      fullName: "Lucia Paredes",
      passwordHash,
      role: UserRole.COORDINATOR,
      polytechnicId: poly.id,
      termsAcceptedAt: now,
      termsVersion: TERMS_VERSION,
    },
  });

  // 5. Hosts & Cohort Quotas
  const hostMap = new Map<string, string>();
  const quotaMap = new Map<string, string>();

  for (const host of HOSTS) {
    const hostRow = await prisma.hostOrg.upsert({
      where: {
        canonicalName_branchCity: {
          canonicalName: host.canonicalName,
          branchCity: host.branchCity,
        },
      },
      update: {
        province: host.province,
        verified: host.verified,
        cohortHostBadge: host.cohortHostBadge,
        avgResponseBusinessDays: host.avgResponseBusinessDays,
      },
      create: {
        canonicalName: host.canonicalName,
        branchCity: host.branchCity,
        province: host.province,
        verified: host.verified,
        cohortHostBadge: host.cohortHostBadge,
        avgResponseBusinessDays: host.avgResponseBusinessDays,
      },
    });
    hostMap.set(host.key, hostRow.id);

    const programId = programMap.get(host.programCode)!;
    const intakeId = intakeMap.get(host.intakeKey)!;
    const quotaRow = await prisma.cohortQuota.upsert({
      where: {
        hostOrgId_programId_intakeId: {
          hostOrgId: hostRow.id,
          programId,
          intakeId,
        },
      },
      update: {
        totalSeats: host.totalSeats,
        confirmedSeats: host.confirmedSeats,
        supervisorName: host.supervisorName,
        supervisorEmail: host.supervisorEmail,
        lastConfirmedAt: addDays(now, -host.lastConfirmedDaysAgo),
        status: host.status,
      },
      create: {
        hostOrgId: hostRow.id,
        programId,
        intakeId,
        totalSeats: host.totalSeats,
        confirmedSeats: host.confirmedSeats,
        supervisorName: host.supervisorName,
        supervisorEmail: host.supervisorEmail,
        lastConfirmedAt: addDays(now, -host.lastConfirmedDaysAgo),
        status: host.status,
      },
    });
    quotaMap.set(host.key, quotaRow.id);
  }

  // 6. Trainees (25)
  const traineeIdByReg = new Map<string, string>();
  for (const t of TRAINEES) {
    const user = await prisma.user.upsert({
      where: { email: t.email },
      update: { fullName: t.fullName, role: UserRole.TRAINEE, polytechnicId: poly.id },
      create: {
        email: t.email,
        fullName: t.fullName,
        passwordHash,
        role: UserRole.TRAINEE,
        polytechnicId: poly.id,
        termsAcceptedAt: now,
        termsVersion: TERMS_VERSION,
      },
    });

    await prisma.traineeProfile.upsert({
      where: { userId: user.id },
      update: {
        programId: programMap.get(t.programCode)!,
        intakeId: intakeMap.get(t.intakeKey)!,
        studyMode: t.studyMode,
        preferredCity: t.preferredCity,
        province: t.province,
        relocationScope: t.relocationScope,
        placementStatus: t.placementStatus,
        countdownState: t.countdownState,
        countdownPausedAt: t.countdownState === CountdownState.PAUSED ? addDays(now, -9) : null,
        examFeeCleared: t.examFeeCleared,
      },
      create: {
        userId: user.id,
        regNumber: t.regNumber,
        programId: programMap.get(t.programCode)!,
        intakeId: intakeMap.get(t.intakeKey)!,
        studyMode: t.studyMode,
        preferredCity: t.preferredCity,
        province: t.province,
        relocationScope: t.relocationScope,
        placementStatus: t.placementStatus,
        countdownState: t.countdownState,
        countdownPausedAt: t.countdownState === CountdownState.PAUSED ? addDays(now, -9) : null,
        examFeeCleared: t.examFeeCleared,
      },
    });
    traineeIdByReg.set(t.regNumber, user.id);
  }

  // 7. Sample multi-channel applications (idempotent check by count)
  const existingApps = await prisma.application.count();
  if (existingApps === 0) {
    await prisma.application.createMany({
      data: [
        {
          traineeId: traineeIdByReg.get("BTP/27/ICT/001")!,
          hostOrgId: hostMap.get("indaba")!,
          quotaId: quotaMap.get("indaba")!,
          channel: ApplicationChannel.IN_SYSTEM,
          orgNameRaw: "Indaba Ledger Systems",
          branchCityRaw: "Bulawayo",
          coverNote:
            "I am applying to join Indaba Ledger Systems for my National Certificate attachment in Information Systems and Networks. During practical labs at Bulawayo Technical Polytechnic I configured structured cabling runs, verified VLAN isolation across three lab switches, and documented routine server backup drills for our department inventory. Supporting your helpdesk ticketing workflow and preventative hardware service schedule directly matches my strongest modules. I am reliable with checklists, comfortable tracing Layer 2 faults methodically, and ready to contribute within a cohort of fellow trainees while learning real production escalation practices under your supervision.",
          status: ApplicationStatus.OPEN,
          submittedAt: addDays(now, -3),
          expiresAt: addDays(now, 11),
        },
        {
          traineeId: traineeIdByReg.get("BTP/27/ICT/001")!,
          channel: ApplicationChannel.EXTERNAL_PORTAL,
          orgNameRaw: "City of Bulawayo IT Section",
          branchCityRaw: "Bulawayo",
          externalRef: "BYO-ATT-2027-0481",
          status: ApplicationStatus.OPEN,
          submittedAt: addDays(now, -18),
          lastCheckedInAt: addDays(now, -18),
        },
        {
          traineeId: traineeIdByReg.get("BTP/27/ICT/001")!,
          channel: ApplicationChannel.PHYSICAL_DROPOFF,
          orgNameRaw: "Zimpost Regional Exchange",
          branchCityRaw: "Bulawayo",
          recipientName: "Tendai Moyo (Reception Stamp)",
          submittedDate: addDays(now, -5),
          status: ApplicationStatus.OPEN,
          submittedAt: addDays(now, -5),
        },
        {
          traineeId: traineeIdByReg.get("BTP/27/ELC/016")!,
          hostOrgId: hostMap.get("qhawe")!,
          quotaId: quotaMap.get("qhawe")!,
          channel: ApplicationChannel.IN_SYSTEM,
          orgNameRaw: "Qhawe Foundry & Switchgear",
          branchCityRaw: "Bulawayo",
          status: ApplicationStatus.INTERVIEW,
          submittedAt: addDays(now, -6),
          expiresAt: addDays(now, 8),
        },
        {
          traineeId: traineeIdByReg.get("BTP/27/MCH/012")!,
          hostOrgId: hostMap.get("bruma")!,
          quotaId: quotaMap.get("bruma")!,
          channel: ApplicationChannel.IN_SYSTEM,
          orgNameRaw: "Bruma Plant Engineering",
          branchCityRaw: "Bulawayo",
          status: ApplicationStatus.EXPIRED,
          submittedAt: addDays(now, -19),
          expiresAt: addDays(now, -5),
        },
      ],
    });
  }

  // 8. Seed confirmed & pending placements + weekly logs
  const placementDefs = [
    {
      reg: "BTP/27/ICT/007",
      hostKey: "indaba",
      quotaKey: "indaba",
      channel: ApplicationChannel.IN_SYSTEM,
      supervisorName: "Gareth Holloway",
      supervisorEmail: "gareth.holloway@example.test",
      status: PlacementRecordStatus.ACTIVE,
      startDaysAgo: 190,
      assessmentCount: 2,
      confirmed: true,
    },
    {
      reg: "BTP/27/ICT/008",
      hostKey: "indaba",
      quotaKey: "indaba",
      channel: ApplicationChannel.IN_SYSTEM,
      supervisorName: "Gareth Holloway",
      supervisorEmail: "gareth.holloway@example.test",
      status: PlacementRecordStatus.ACTIVE,
      startDaysAgo: 28,
      assessmentCount: 0,
      confirmed: true,
    },
    {
      reg: "BTP/27/ELC/014",
      hostKey: "qhawe",
      quotaKey: "qhawe",
      channel: ApplicationChannel.IN_SYSTEM,
      supervisorName: "Nkosikhona Mpofu",
      supervisorEmail: "nkosikhona.mpofu@example.test",
      status: PlacementRecordStatus.ACTIVE,
      startDaysAgo: 255,
      assessmentCount: 2,
      confirmed: true,
    },
    {
      reg: "BTP/27/ELC/015",
      hostKey: "qhawe",
      quotaKey: "qhawe",
      channel: ApplicationChannel.IN_SYSTEM,
      supervisorName: "Nkosikhona Mpofu",
      supervisorEmail: "nkosikhona.mpofu@example.test",
      status: PlacementRecordStatus.ACTIVE,
      startDaysAgo: 35,
      assessmentCount: 0,
      confirmed: true,
    },
    {
      reg: "BTP/27/MCH/017",
      hostKey: "kora",
      quotaKey: "kora",
      channel: ApplicationChannel.PHYSICAL_DROPOFF,
      supervisorName: "Bramwell Keene",
      supervisorEmail: "bramwell.keene@example.test",
      status: PlacementRecordStatus.ACTIVE,
      startDaysAgo: 21,
      assessmentCount: 0,
      confirmed: true,
    },
    {
      reg: "BTP/27/ELC/021",
      hostKey: "mirador",
      quotaKey: "mirador",
      channel: ApplicationChannel.IN_SYSTEM,
      supervisorName: "Tomas Navarrete",
      supervisorEmail: "tomas.navarrete@example.test",
      status: PlacementRecordStatus.ACTIVE,
      startDaysAgo: 14,
      assessmentCount: 0,
      confirmed: true,
    },
    // Overdue pending Week 1 verification (started 9 days ago -> >7 day pause!)
    {
      reg: "BTP/27/ELC/010",
      hostKey: "vela",
      quotaKey: "vela",
      channel: ApplicationChannel.EXTERNAL_PORTAL,
      supervisorName: "Valentina Herrera",
      supervisorEmail: "valentina.herrera@example.test",
      status: PlacementRecordStatus.PENDING_HOST_VERIFICATION,
      startDaysAgo: 9,
      assessmentCount: 0,
      confirmed: false,
    },
    {
      reg: "BTP/27/ELC/022",
      hostKey: "mirador",
      quotaKey: "mirador",
      channel: ApplicationChannel.PHYSICAL_DROPOFF,
      supervisorName: "Tomas Navarrete",
      supervisorEmail: "tomas.navarrete@example.test",
      status: PlacementRecordStatus.PENDING_HOST_VERIFICATION,
      startDaysAgo: 2,
      assessmentCount: 0,
      confirmed: false,
    },
  ] as const;

  const placementMap = new Map<string, string>();
  for (const p of placementDefs) {
    const traineeId = traineeIdByReg.get(p.reg)!;
    const row = await prisma.placement.upsert({
      where: { traineeId },
      update: {
        status: p.status,
        assessmentCount: p.assessmentCount,
      },
      create: {
        traineeId,
        hostOrgId: hostMap.get(p.hostKey)!,
        quotaId: quotaMap.get(p.quotaKey)!,
        sourceChannel: p.channel,
        supervisorName: p.supervisorName,
        supervisorEmail: p.supervisorEmail,
        zimdefIndemnityUrl: p.confirmed ? `seed://indemnity/${p.reg.replaceAll("/", "-")}.pdf` : null,
        zimdefIndemnityConfirmedAt: p.confirmed ? addDays(now, -p.startDaysAgo + 1) : null,
        startDate: addDays(now, -p.startDaysAgo),
        status: p.status,
        confirmedAt: p.confirmed ? addDays(now, -p.startDaysAgo + 1) : null,
        assessmentCount: p.assessmentCount,
      },
    });
    placementMap.set(p.reg, row.id);
  }

  // Sample weekly logs for Thokozani (eligible 6-month trainee) & Renata (Indaba cohort)
  const thokozaniPlacementId = placementMap.get("BTP/27/ICT/007")!;
  const renataPlacementId = placementMap.get("BTP/27/ICT/008")!;

  const sampleSummary =
    "Completed preventative maintenance across fourteen desktop workstations in the finance wing, replacing two failing power supply units and verifying thermal paste condition on processor heat sinks. Logged every fault ticket with serial numbers, updated patch baselines for Linux and Windows clients, and assisted senior technicians with structured Cat6 patch panel labelling inside the main server cabinet to eliminate intermittent port drops.";

  const log1Start = addDays(now, -190);
  const log1End = addDays(now, -186);
  const log1ModuleTags = ["Structured Cabling & LAN Setup", "Hardware Diagnostics & Preventative Service"];
  const log1Tools = "Cable tester, crimping tool, multimeter, ESD wrist strap";
  const log1Lesson = "Documenting patch port mappings before disconnecting cables prevents unplanned downtime.";
  // Must match the runtime approval hash (computeCanonicalLogHash) so the seeded
  // approved row passes tamper verification in the booklet.
  const log1ApprovedHash = computeCanonicalLogHash({
    placementId: thokozaniPlacementId,
    weekNumber: 1,
    startDateIso: log1Start.toISOString().slice(0, 10),
    endDateIso: log1End.toISOString().slice(0, 10),
    workStatus: WorkStatus.WORKED,
    daysAttended: 5,
    moduleTags: log1ModuleTags,
    summary: sampleSummary,
    toolsUsed: log1Tools,
    lessonLearned: log1Lesson,
    evidenceUrls: [],
  });

  await prisma.weeklyLog.upsert({
    where: { placementId_weekNumber: { placementId: thokozaniPlacementId, weekNumber: 1 } },
    update: {
      startDate: log1Start,
      endDate: log1End,
      workStatus: WorkStatus.WORKED,
      daysAttended: 5,
      moduleTagsJson: log1ModuleTags,
      summary: sampleSummary,
      toolsUsed: log1Tools,
      lessonLearned: log1Lesson,
      evidenceUrlsJson: [],
      state: WeeklyLogState.APPROVED,
      approvedHash: log1ApprovedHash,
      approvedByName: "Gareth Holloway",
      approvedByEmail: "gareth.holloway@example.test",
      approvedAt: addDays(now, -185),
      approvedIp: "127.0.0.1",
      approvedUserAgent: "SmartOJET-Seed/1.0",
    },
    create: {
      placementId: thokozaniPlacementId,
      weekNumber: 1,
      startDate: log1Start,
      endDate: log1End,
      workStatus: WorkStatus.WORKED,
      daysAttended: 5,
      moduleTagsJson: log1ModuleTags,
      summary: sampleSummary,
      toolsUsed: log1Tools,
      lessonLearned: log1Lesson,
      evidenceUrlsJson: [],
      state: WeeklyLogState.APPROVED,
      approvedHash: log1ApprovedHash,
      approvedByName: "Gareth Holloway",
      approvedByEmail: "gareth.holloway@example.test",
      approvedAt: addDays(now, -185),
      approvedIp: "127.0.0.1",
      approvedUserAgent: "SmartOJET-Seed/1.0",
    },
  });

  await prisma.weeklyLog.upsert({
    where: { placementId_weekNumber: { placementId: thokozaniPlacementId, weekNumber: 2 } },
    update: {},
    create: {
      placementId: thokozaniPlacementId,
      weekNumber: 2,
      startDate: addDays(now, -183),
      endDate: addDays(now, -179),
      workStatus: WorkStatus.WORKED,
      daysAttended: 5,
      moduleTagsJson: ["Database Backup & Query Maintenance", "Helpdesk Ticketing & User Support"],
      summary: sampleSummary,
      toolsUsed: "MySQL Workbench, terminal SSH client, backup drive enclosure",
      lessonLearned: "Verifying checksums after nightly dumps guarantees backups are actually restorable.",
      evidenceUrlsJson: [],
      state: WeeklyLogState.SUBMITTED,
    },
  });

  await prisma.weeklyLog.upsert({
    where: { placementId_weekNumber: { placementId: renataPlacementId, weekNumber: 4 } },
    update: {},
    create: {
      placementId: renataPlacementId,
      weekNumber: 4,
      startDate: addDays(now, -7),
      endDate: addDays(now, -3),
      workStatus: WorkStatus.WORKED,
      daysAttended: 4,
      moduleTagsJson: ["Cyber Hygiene & Access Controls", "Linux & Windows Server Administration"],
      summary: sampleSummary,
      toolsUsed: "SSH key manager, audit log viewer, patch checklist",
      lessonLearned: "Least-privilege role reviews caught two stale contractor accounts awaiting removal.",
      evidenceUrlsJson: [],
      state: WeeklyLogState.SUBMITTED,
    },
  });

  // 9. Initial audit log entry (idempotent)
  const existingAudits = await prisma.auditSnapshot.count();
  if (existingAudits === 0) {
    await prisma.auditSnapshot.create({
      data: {
        entityType: "SYSTEM",
        entityId: poly.id,
        action: "PILOT_SEED_INITIALIZED",
        payloadJson: {
          polytechnic: poly.name,
          programs: PROGRAMS.length,
          trainees: TRAINEES.length,
          hostQuotas: HOSTS.length,
        },
        actorLabel: coordinator.fullName,
        actorUserId: coordinator.id,
      },
    });
  }

  console.log(
    `Seed complete: 1 polytechnic, ${intakeDefs.length} intakes, ${PROGRAMS.length} programs, ${HOSTS.length} host quotas, ${TRAINEES.length} trainees.`
  );
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

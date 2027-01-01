// Pure intake CSV parsing and row validation (no I/O, no framework imports).

export type RosterStudyMode = "FULL_TIME" | "PART_TIME" | "BLOCK_RELEASE";
export type RosterRelocationScope = "SAME_CITY" | "PROVINCE" | "ANYWHERE";

export interface RosterProgramLookup {
  id: string;
  hexcoCode: string;
}

export interface RosterIntakeLookup {
  id: string;
  label: string;
  status: string;
}

export interface IntakeRosterRow {
  lineNumber: number;
  regNumber: string;
  fullName: string;
  email: string;
  programId: string;
  programCode: string;
  intakeId: string;
  intakeLabel: string;
  studyMode: RosterStudyMode;
  preferredCity: string;
  province: string;
  relocationScope: RosterRelocationScope;
}

export interface RosterRowError {
  line: number;
  field: string;
  message: string;
}

export interface RosterParseInput {
  csvText: string;
  programs: RosterProgramLookup[];
  intakes: RosterIntakeLookup[];
  existingEmails: Iterable<string>;
  existingRegNumbers: Iterable<string>;
}

export interface RosterParseResult {
  rows: IntakeRosterRow[];
  errors: RosterRowError[];
}

export const REQUIRED_ROSTER_COLUMNS = [
  "reg_number",
  "full_name",
  "email",
  "program_code",
  "study_mode",
  "preferred_city",
  "province",
  "relocation_scope",
  "intake_label",
] as const;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const STUDY_MODES: ReadonlySet<string> = new Set(["FULL_TIME", "PART_TIME", "BLOCK_RELEASE"]);
const RELOCATION_SCOPES: ReadonlySet<string> = new Set(["SAME_CITY", "PROVINCE", "ANYWHERE"]);
export const MAX_ROSTER_ROWS = 500;

interface CsvRecord {
  line: number;
  cells: string[];
}

export function parseCsvRecords(csvText: string): CsvRecord[] {
  const text = csvText.replace(/^\uFEFF/, "");
  const records: CsvRecord[] = [];
  let cells: string[] = [];
  let current = "";
  let inQuotes = false;
  let line = 1;
  let recordLine = 1;

  const pushRecord = () => {
    cells.push(current);
    const hasContent = cells.some((cell) => cell.trim().length > 0);
    if (hasContent) records.push({ line: recordLine, cells: cells.map((cell) => cell.trim()) });
    cells = [];
    current = "";
  };

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (inQuotes) {
      if (char === '"' && text[index + 1] === '"') {
        current += '"';
        index += 1;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        current += char;
        if (char === "\n") line += 1;
      }
      continue;
    }
    if (char === '"') {
      inQuotes = true;
    } else if (char === ",") {
      cells.push(current);
      current = "";
    } else if (char === "\n") {
      pushRecord();
      line += 1;
      recordLine = line;
    } else if (char !== "\r") {
      current += char;
    }
  }
  if (current.length > 0 || cells.length > 0) pushRecord();
  return records;
}

export function parseIntakeRosterCsv(input: RosterParseInput): RosterParseResult {
  const records = parseCsvRecords(input.csvText);
  if (records.length === 0) {
    return { rows: [], errors: [{ line: 1, field: "csv", message: "CSV file is empty." }] };
  }
  const headerCells = records[0].cells.map((cell) => cell.toLowerCase());
  const headerIndex = new Map(headerCells.map((name, index) => [name, index]));
  const missing = REQUIRED_ROSTER_COLUMNS.filter((column) => !headerIndex.has(column));
  if (missing.length > 0) {
    return {
      rows: [],
      errors: [{ line: 1, field: "header", message: `Missing required columns: ${missing.join(", ")}.` }],
    };
  }

  const programByCode = new Map(input.programs.map((program) => [program.hexcoCode.toUpperCase(), program]));
  const intakeByLabel = new Map(input.intakes.map((intake) => [intake.label.trim().toLowerCase(), intake]));
  const seenEmails = new Set<string>([...input.existingEmails].map((email) => email.toLowerCase()));
  const seenRegNumbers = new Set<string>([...input.existingRegNumbers].map((reg) => reg.toUpperCase()));
  const dataRecords = records.slice(1).filter((record) => record.cells.some((cell) => cell.length > 0));
  if (dataRecords.length > MAX_ROSTER_ROWS) {
    return {
      rows: [],
      errors: [{ line: 2, field: "csv", message: `Import at most ${MAX_ROSTER_ROWS} rows at a time.` }],
    };
  }

  const rows: IntakeRosterRow[] = [];
  const errors: RosterRowError[] = [];
  for (const record of dataRecords) {
    const value = (column: string) => record.cells[headerIndex.get(column) ?? -1] ?? "";
    const lineErrors: RosterRowError[] = [];
    const fail = (field: string, message: string) => lineErrors.push({ line: record.line, field, message });

    const regNumber = value("reg_number").toUpperCase();
    const fullName = value("full_name");
    const email = value("email").toLowerCase();
    const programCode = value("program_code").toUpperCase();
    const studyMode = value("study_mode").toUpperCase();
    const preferredCity = value("preferred_city");
    const province = value("province");
    const relocationScope = value("relocation_scope").toUpperCase();
    const intakeLabel = value("intake_label").toLowerCase();

    if (!regNumber) fail("reg_number", "Candidate No. is required.");
    else if (seenRegNumbers.has(regNumber)) fail("reg_number", "Duplicate Candidate No.");
    if (fullName.length < 2) fail("full_name", "Full name is required.");
    if (!EMAIL_PATTERN.test(email)) fail("email", "A valid email address is required.");
    else if (seenEmails.has(email)) fail("email", "Duplicate email address.");
    const program = programByCode.get(programCode);
    if (!program) fail("program_code", "Unknown programme code.");
    if (!STUDY_MODES.has(studyMode)) fail("study_mode", "Study mode must be FULL_TIME, PART_TIME, or BLOCK_RELEASE.");
    if (!preferredCity) fail("preferred_city", "Preferred city is required.");
    if (!province) fail("province", "Province is required.");
    if (!RELOCATION_SCOPES.has(relocationScope)) fail("relocation_scope", "Relocation scope must be SAME_CITY, PROVINCE, or ANYWHERE.");
    const intake = intakeByLabel.get(intakeLabel);
    if (!intake) fail("intake_label", "Unknown intake label.");
    else if (intake.status === "CLOSED") fail("intake_label", "Intake is closed for registration.");

    if (regNumber) seenRegNumbers.add(regNumber);
    if (email) seenEmails.add(email);
    if (lineErrors.length > 0) {
      errors.push(...lineErrors);
      continue;
    }
    rows.push({
      lineNumber: record.line,
      regNumber,
      fullName,
      email,
      programId: program!.id,
      programCode,
      intakeId: intake!.id,
      intakeLabel: intake!.label,
      studyMode: studyMode as RosterStudyMode,
      preferredCity,
      province,
      relocationScope: relocationScope as RosterRelocationScope,
    });
  }
  if (rows.length === 0 && errors.length === 0) {
    errors.push({ line: 2, field: "csv", message: "CSV contains no trainee rows." });
  }
  return { rows, errors };
}

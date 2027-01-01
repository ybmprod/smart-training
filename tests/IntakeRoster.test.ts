import { describe, expect, it } from "vitest";
import {
  MAX_ROSTER_ROWS,
  REQUIRED_ROSTER_COLUMNS,
  parseCsvRecords,
  parseIntakeRosterCsv,
  type RosterParseInput,
} from "@/domain/roster/IntakeRoster";

const HEADER = REQUIRED_ROSTER_COLUMNS.join(",");

function baseInput(csvText: string, overrides: Partial<RosterParseInput> = {}): RosterParseInput {
  return {
    csvText,
    programs: [
      { id: "program-eee", hexcoCode: "ND-EEE" },
      { id: "program-civil", hexcoCode: "NC-CIV" },
    ],
    intakes: [
      { id: "intake-1", label: "2027 Intake 1", status: "OPEN" },
      { id: "intake-closed", label: "2026 Intake 2", status: "CLOSED" },
    ],
    existingEmails: ["existing.trainee@example.test"],
    existingRegNumbers: ["HEX/2027/999"],
    ...overrides,
  };
}

function row(overrides: Partial<Record<keyof typeof rowBase, string>> = {}): string {
  const merged = { ...rowBase, ...overrides };
  return [
    merged.reg_number,
    merged.full_name,
    merged.email,
    merged.program_code,
    merged.study_mode,
    merged.preferred_city,
    merged.province,
    merged.relocation_scope,
    merged.intake_label,
  ].join(",");
}

const rowBase = {
  reg_number: "HEX/2027/001",
  full_name: "Nolwazi Ndlovu",
  email: "nolwazi.ndlovu@example.test",
  program_code: "ND-EEE",
  study_mode: "FULL_TIME",
  preferred_city: "Bulawayo",
  province: "Bulawayo",
  relocation_scope: "PROVINCE",
  intake_label: "2027 Intake 1",
};

describe("REQ-001 intake roster CSV parsing", () => {
  it("parses and normalises a valid row", () => {
    const csv = [
      HEADER.toUpperCase(),
      row({ reg_number: " hex/2027/001 ", full_name: "  Nolwazi Ndlovu  ", email: "Nolwazi.Ndlovu@Example.Test", study_mode: "full_time", program_code: "nd-eee", relocation_scope: "province", intake_label: "2027 Intake 1" }),
    ].join("\n");
    const result = parseIntakeRosterCsv(baseInput(csv));
    expect(result.errors).toEqual([]);
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0]).toMatchObject({
      lineNumber: 2,
      regNumber: "HEX/2027/001",
      fullName: "Nolwazi Ndlovu",
      email: "nolwazi.ndlovu@example.test",
      programId: "program-eee",
      programCode: "ND-EEE",
      intakeId: "intake-1",
      intakeLabel: "2027 Intake 1",
      studyMode: "FULL_TIME",
      preferredCity: "Bulawayo",
      province: "Bulawayo",
      relocationScope: "PROVINCE",
    });
  });

  it("accepts a UTF-8 BOM and arbitrary column order", () => {
    const csv = `\uFEFFintake_label,province,relocation_scope,preferred_city,study_mode,program_code,email,full_name,reg_number\n2027 Intake 1,Bulawayo,SAME_CITY,Bulawayo,PART_TIME,NC-CIV,matthew.salgado@example.test,Mateo Salgado,HEX/2027/002`;
    const result = parseIntakeRosterCsv(baseInput(csv));
    expect(result.errors).toEqual([]);
    expect(result.rows[0]).toMatchObject({
      regNumber: "HEX/2027/002",
      fullName: "Mateo Salgado",
      programCode: "NC-CIV",
      studyMode: "PART_TIME",
      relocationScope: "SAME_CITY",
    });
  });

  it("reports an empty CSV or missing header columns without importing", () => {
    expect(parseIntakeRosterCsv(baseInput("")).errors).toEqual([
      { line: 1, field: "csv", message: "CSV file is empty." },
    ]);
    const missing = parseIntakeRosterCsv(baseInput("reg_number,full_name,email\nHEX/2027/001,Nolwazi Ndlovu,nolwazi@example.test"));
    expect(missing.rows).toEqual([]);
    expect(missing.errors[0].field).toBe("header");
    expect(missing.errors[0].message).toContain("Missing required columns");
    expect(missing.errors[0].message).toContain("program_code");
  });

  it("reports header-only files as containing no trainee rows", () => {
    const result = parseIntakeRosterCsv(baseInput(`${HEADER}\n`));
    expect(result.rows).toEqual([]);
    expect(result.errors).toEqual([{ line: 2, field: "csv", message: "CSV contains no trainee rows." }]);
  });

  it("rejects duplicates against existing records and earlier CSV rows", () => {
    const csv = [
      HEADER,
      row({ reg_number: "HEX/2027/999", email: "fresh.one@example.test" }),
      row({ reg_number: "HEX/2027/002", email: "existing.trainee@example.test" }),
      row({ reg_number: "HEX/2027/003", email: "first.copy@example.test" }),
      row({ reg_number: "hex/2027/003", email: "FIRST.COPY@example.test" }),
    ].join("\n");
    const result = parseIntakeRosterCsv(baseInput(csv));
    // Line 4 is the first occurrence of HEX/2027/003 + first.copy@example.test, so it stays valid.
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0]).toMatchObject({
      lineNumber: 4,
      regNumber: "HEX/2027/003",
      email: "first.copy@example.test",
    });
    expect(result.errors).toEqual(
      expect.arrayContaining([
        { line: 2, field: "reg_number", message: "Duplicate Candidate No." },
        { line: 3, field: "email", message: "Duplicate email address." },
        { line: 5, field: "reg_number", message: "Duplicate Candidate No." },
        { line: 5, field: "email", message: "Duplicate email address." },
      ])
    );
    expect(result.errors).toHaveLength(4);
  });

  it("rejects unknown programmes, unknown or closed intakes, and invalid enums", () => {
    const csv = [
      HEADER,
      row({ program_code: "ND-UNKNOWN", intake_label: "Unknown Intake", study_mode: "REMOTE", relocation_scope: "GLOBAL" }),
      row({ reg_number: "HEX/2027/004", email: "closed@example.test", program_code: "NC-CIV", intake_label: "2026 Intake 2" }),
    ].join("\n");
    const result = parseIntakeRosterCsv(baseInput(csv));
    expect(result.rows).toEqual([]);
    const messages = result.errors.map((error) => `${error.line}:${error.field}:${error.message}`);
    expect(messages).toEqual(
      expect.arrayContaining([
        "2:program_code:Unknown programme code.",
        "2:intake_label:Unknown intake label.",
        "2:study_mode:Study mode must be FULL_TIME, PART_TIME, or BLOCK_RELEASE.",
        "2:relocation_scope:Relocation scope must be SAME_CITY, PROVINCE, or ANYWHERE.",
        "3:intake_label:Intake is closed for registration.",
      ])
    );
    // The invalid intake record is not added to the seen-email set for partial imports.
    expect(result.errors).toHaveLength(5);
  });

  it("validates required fields and email shape", () => {
    const csv = [HEADER, row({ reg_number: "", full_name: "A", email: "not-an-email", preferred_city: "", province: "" })].join("\n");
    const result = parseIntakeRosterCsv(baseInput(csv));
    expect(result.rows).toEqual([]);
    const fields = result.errors.map((error) => error.field).sort();
    expect(fields).toEqual(["email", "full_name", "preferred_city", "province", "reg_number"]);
  });

  it("keeps valid rows when other rows fail validation", () => {
    const csv = [
      HEADER,
      row(),
      row({ reg_number: "HEX/2027/005", email: "second.valid@example.test", program_code: "NC-CIV", intake_label: "2026 Intake 2" }),
    ].join("\n");
    const result = parseIntakeRosterCsv(baseInput(csv));
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0].regNumber).toBe("HEX/2027/001");
    expect(result.errors).toEqual([{ line: 3, field: "intake_label", message: "Intake is closed for registration." }]);
  });

  it("handles quoted cells with commas, escaped quotes, and newlines", () => {
    const csv = `${HEADER}\nHEX/2027/006,"Ndlovu, Nolwazi ""N""",quoted@example.test,ND-EEE,FULL_TIME,"Bulawayo","Bulawayo",SAME_CITY,2027 Intake 1`;
    const result = parseIntakeRosterCsv(baseInput(csv));
    expect(result.errors).toEqual([]);
    expect(result.rows[0].fullName).toBe('Ndlovu, Nolwazi "N"');
    expect(result.rows[0].preferredCity).toBe("Bulawayo");

    const records = parseCsvRecords('a,"line one\nline two",c\n\n,,\n"x,y",z');
    expect(records).toHaveLength(2);
    expect(records[0].cells).toEqual(["a", "line one\nline two", "c"]);
    expect(records[1].cells).toEqual(["x,y", "z"]);
  });

  it("caps imports at the documented maximum row count", () => {
    const lines = [HEADER];
    for (let index = 0; index <= MAX_ROSTER_ROWS; index += 1) {
      lines.push(
        row({
          reg_number: `HEX/2027/${String(index).padStart(4, "0")}`,
          email: `trainee.${index}@example.test`,
        })
      );
    }
    const result = parseIntakeRosterCsv(baseInput(lines.join("\n")));
    expect(result.rows).toEqual([]);
    expect(result.errors).toEqual([
      { line: 2, field: "csv", message: `Import at most ${MAX_ROSTER_ROWS} rows at a time.` },
    ]);
  });
});

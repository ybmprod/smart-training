import type { Metadata } from "next";
import { Upload } from "lucide-react";
import { requirePageUser } from "@/infrastructure/auth/PageGuards";
import { prisma } from "@/infrastructure/db/PrismaClient";
import { ImportRosterWorkspace } from "@/components/coordinator/ImportRosterWorkspace";

export const metadata: Metadata = { title: "Import Roster" };
export const dynamic = "force-dynamic";

export default async function CoordinatorImportPage() {
  await requirePageUser(["COORDINATOR"]);
  const [programs, intakes] = await Promise.all([
    prisma.program.findMany({ orderBy: { hexcoCode: "asc" }, select: { hexcoCode: true, title: true } }),
    prisma.intake.findMany({ orderBy: { startDate: "asc" }, select: { label: true, status: true } }),
  ]);

  return (
    <div className="oj-stack-xl">
      <header className="oj-page-header" style={{ marginBottom: 0 }}>
        <div>
          <span className="oj-eyebrow">Bulk Registration</span>
          <h1 className="oj-page-title" style={{ marginTop: 6 }}>
            Import Intake Roster
          </h1>
          <p className="oj-page-subtitle">
            Create trainee accounts from a CSV roster. Every row is validated for duplicates, known programme codes,
            open intake labels, study mode, and relocation scope before a single account is written.
          </p>
        </div>
        <span className="oj-badge oj-badge-neutral">
          <Upload size={13} aria-hidden="true" /> Transactional Import
        </span>
      </header>

      <ImportRosterWorkspace programs={programs} intakes={intakes} />
    </div>
  );
}

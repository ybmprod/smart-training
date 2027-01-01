import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { prisma } from "@/infrastructure/db/PrismaClient";
import { getSessionUser } from "@/infrastructure/auth/ServerSession";
import { hasCurrentConsent } from "@/infrastructure/auth/Guards";
import { homeForRole } from "@/infrastructure/auth/PageGuards";

export const metadata: Metadata = { title: "Create Trainee Account" };
export const dynamic = "force-dynamic";

export default async function RegisterPage() {
  const user = await getSessionUser();
  if (user) redirect(hasCurrentConsent(user) ? homeForRole(user.role) : "/consent");

  const [programmes, intakes] = await Promise.all([
    prisma.program.findMany({ orderBy: [{ level: "asc" }, { title: "asc" }] }),
    prisma.intake.findMany({
      where: { status: { in: ["OPEN", "IN_PROGRESS"] } },
      orderBy: { startDate: "asc" },
    }),
  ]);

  if (programmes.length === 0 || intakes.length === 0) {
    return (
      <div className="oj-auth-wrap">
        <div className="oj-auth-card">
          <div className="oj-auth-head">
            <span className="oj-eyebrow">Registration Unavailable</span>
            <h1 style={{ marginTop: 8 }}>No Open Intake Yet</h1>
            <p>Registration opens once a programme and intake are configured. Contact your OJET coordinator.</p>
          </div>
          <Link href="/" className="oj-btn oj-btn-secondary">Return Home</Link>
        </div>
      </div>
    );
  }

  return (
    <RegisterForm
      programmes={programmes.map((programme) => ({
        id: programme.id,
        title: programme.title,
        ojetDurationMonths: programme.ojetDurationMonths,
      }))}
      intakes={intakes.map((intake) => ({ id: intake.id, label: intake.label }))}
    />
  );
}

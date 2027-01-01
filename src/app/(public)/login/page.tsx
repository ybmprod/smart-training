import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/LoginForm";
import { getSessionUser } from "@/infrastructure/auth/ServerSession";
import { hasCurrentConsent } from "@/infrastructure/auth/Guards";
import { homeForRole } from "@/infrastructure/auth/PageGuards";
import { isLocalPilotMode } from "@/infrastructure/config/RuntimeConfig";

export const metadata: Metadata = { title: "Sign In" };
export const dynamic = "force-dynamic";

const PILOT_ACCOUNTS = [
  { role: "Coordinator", name: "Lucia Paredes", email: "lucia.paredes@example.test" },
  { role: "Board Admin", name: "Mandlakhe Nyoni", email: "mandlakhe.nyoni@example.test" },
  { role: "Trainee", name: "Nolwazi Ndlovu", email: "nolwazi.ndlovu@example.test" },
  { role: "Trainee", name: "Thokozani Dlodlo", email: "thokozani.dlodlo@example.test" },
  { role: "Trainee", name: "Renata Escobedo", email: "renata.escobedo@example.test" },
];

export default async function LoginPage() {
  const user = await getSessionUser();
  if (user) redirect(hasCurrentConsent(user) ? homeForRole(user.role) : "/consent");
  return <LoginForm pilotAccounts={isLocalPilotMode() ? PILOT_ACCOUNTS : []} />;
}

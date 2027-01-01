import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ConsentForm } from "@/components/auth/ConsentForm";
import { requirePageUser } from "@/infrastructure/auth/PageGuards";
import { hasCurrentConsent } from "@/infrastructure/auth/Guards";
import { getCurrentTermsVersion } from "@/infrastructure/config/RuntimeConfig";

export const metadata: Metadata = { title: "Legal Consent" };
export const dynamic = "force-dynamic";

export default async function ConsentPage() {
  const user = await requirePageUser(undefined, { skipConsent: true });
  if (hasCurrentConsent(user)) redirect("/");
  return <ConsentForm termsVersion={getCurrentTermsVersion()} fullName={user.fullName} />;
}

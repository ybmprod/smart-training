import type { ReactNode } from "react";
import { PortalShell } from "@/components/PortalShell";
import { requirePageUser } from "@/infrastructure/auth/PageGuards";

export const dynamic = "force-dynamic";

export default async function CoordinatorLayout({ children }: { children: ReactNode }) {
  const user = await requirePageUser(["COORDINATOR"]);
  return (
    <PortalShell user={{ fullName: user.fullName, email: user.email, role: user.role }}>
      {children}
    </PortalShell>
  );
}

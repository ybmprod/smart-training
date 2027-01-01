import type { ReactNode } from "react";
import { PortalShell } from "@/components/PortalShell";
import { requirePageUser } from "@/infrastructure/auth/PageGuards";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await requirePageUser(["BOARD_ADMIN"]);
  return (
    <PortalShell user={{ fullName: user.fullName, email: user.email, role: user.role }}>
      {children}
    </PortalShell>
  );
}

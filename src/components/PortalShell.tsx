"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import {
  BookOpenCheck,
  Briefcase,
  ClipboardCheck,
  FilePlus2,
  FileSpreadsheet,
  LayoutDashboard,
  Printer,
  ShieldCheck,
  Upload,
  type LucideIcon,
} from "lucide-react";
import { OfflineBanner } from "./OfflineBanner";
import { ThemeToggle } from "./ThemeToggle";
import { LogoutButton } from "./LogoutButton";
import { BrandMark } from "./BrandMark";
import { initials } from "./Format";

type Role = "TRAINEE" | "COORDINATOR" | "BOARD_ADMIN";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

const BASE_BY_ROLE: Record<Role, string> = {
  TRAINEE: "/trainee",
  COORDINATOR: "/coordinator",
  BOARD_ADMIN: "/admin",
};

const ROLE_TITLE: Record<Role, string> = {
  TRAINEE: "Trainee Portal",
  COORDINATOR: "Coordinator Ledger",
  BOARD_ADMIN: "Board Admin",
};

const NAV_BY_ROLE: Record<Role, NavItem[]> = {
  TRAINEE: [
    { href: "/trainee", label: "Home", icon: LayoutDashboard },
    { href: "/trainee/applications", label: "Applications", icon: FilePlus2 },
    { href: "/trainee/placement", label: "Placement", icon: Briefcase },
    { href: "/trainee/logbook", label: "Logbook", icon: BookOpenCheck },
    { href: "/trainee/booklet", label: "Booklet", icon: Printer },
  ],
  COORDINATOR: [
    { href: "/coordinator", label: "Overview", icon: LayoutDashboard },
    { href: "/coordinator/logs", label: "Weekly Logs", icon: ClipboardCheck },
    { href: "/coordinator/import", label: "Import Roster", icon: Upload },
    { href: "/coordinator/zimdef", label: "ZIMDEF Roster", icon: FileSpreadsheet },
  ],
  BOARD_ADMIN: [{ href: "/admin", label: "Overview", icon: ShieldCheck }],
};

export function PortalShell({
  user,
  children,
}: {
  user: { fullName: string; email: string; role: Role };
  children: ReactNode;
}) {
  const pathname = usePathname();
  const base = BASE_BY_ROLE[user.role];
  const items = NAV_BY_ROLE[user.role];
  const isActive = (href: string) =>
    pathname === href || (href !== base && pathname.startsWith(`${href}/`));

  return (
    <div className="oj-shell">
      <OfflineBanner />
      <aside className="oj-sidebar oj-no-print" aria-label="Primary Navigation">
        <div className="oj-sidebar-head">
          <Link href={base} className="oj-brand">
            <BrandMark size={42} />
            <span>
              Smart OJET
              <span className="oj-brand-sub">Placement Ledger</span>
            </span>
          </Link>
          <span className="oj-sidebar-role">{ROLE_TITLE[user.role]}</span>
        </div>
        <nav className="oj-sidebar-nav">
          <span className="oj-nav-section-label">Workspace</span>
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`oj-nav-link${isActive(item.href) ? " oj-nav-link-active" : ""}`}
                aria-current={isActive(item.href) ? "page" : undefined}
              >
                <Icon size={18} aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="oj-sidebar-foot">
          <div className="oj-user-chip">
            <span className="oj-avatar" aria-hidden="true">{initials(user.fullName)}</span>
            <span className="oj-grow">
              <span className="oj-user-name" style={{ display: "block" }}>{user.fullName}</span>
              <span className="oj-user-email" style={{ display: "block" }}>{user.email}</span>
            </span>
          </div>
          <LogoutButton showLabel />
        </div>
      </aside>

      <div className="oj-shell-main">
        <header className="oj-topbar oj-no-print">
          <div className="oj-topbar-left">
            <Link href={base} className="oj-brand oj-mobile-only">
              <BrandMark size={36} />
              <span>Smart OJET</span>
            </Link>
            <span className="oj-topbar-title">{ROLE_TITLE[user.role]}</span>
          </div>
          <div className="oj-topbar-actions">
            <ThemeToggle />
            <span className="oj-mobile-only">
              <LogoutButton />
            </span>
          </div>
        </header>
        <main id="main-content" className="oj-content">
          {children}
        </main>
      </div>

      <nav className="oj-mobile-nav oj-no-print" aria-label="Mobile Navigation">
        <div className="oj-mobile-nav-inner">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`oj-mobile-nav-link${isActive(item.href) ? " oj-mobile-nav-link-active" : ""}`}
                aria-current={isActive(item.href) ? "page" : undefined}
              >
                <Icon size={20} aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

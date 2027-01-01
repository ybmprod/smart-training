import Link from "next/link";
import type { ReactNode } from "react";
import { BrandMark } from "@/components/BrandMark";
import { getSessionUser } from "@/infrastructure/auth/ServerSession";
import { hasCurrentConsent } from "@/infrastructure/auth/Guards";
import { homeForRole } from "@/infrastructure/auth/PageGuards";

export default async function PublicLayout({ children }: { children: ReactNode }) {
  const user = await getSessionUser();
  const portalHref =
    user && hasCurrentConsent(user) ? homeForRole(user.role) : user ? "/consent" : null;

  return (
    <>
      <header className="oj-public-header">
        <div className="oj-public-header-inner">
          <Link href="/" className="oj-brand">
            <BrandMark size={42} />
            <span>
              Smart On Job Education Training
              <span className="oj-brand-sub">Placement Ledger &amp; Digital Logbook</span>
            </span>
          </Link>
          <nav className="oj-public-nav" aria-label="Public Navigation">
            <Link href="/#workflow" className="oj-btn oj-btn-ghost">How It Works</Link>
            <Link href="/#parties" className="oj-btn oj-btn-ghost">Involved Parties</Link>
            <Link href="/#faq" className="oj-btn oj-btn-ghost">FAQ</Link>
            {portalHref ? (
              <Link href={portalHref} className="oj-btn oj-btn-primary">Open Your Portal</Link>
            ) : (
              <>
                <Link href="/login" className="oj-btn oj-btn-secondary">Sign In</Link>
                <Link href="/register" className="oj-btn oj-btn-primary">Create Account</Link>
              </>
            )}
          </nav>
        </div>
      </header>
      <main id="main-content" className="oj-public-main">
        {children}
      </main>
      <footer className="oj-public-footer">
        <div className="oj-public-footer-inner">
          <div className="oj-footer-grid">
            <div className="oj-footer-brand">
              <Link href="/" className="oj-brand">
                <BrandMark size={48} />
                <span>
                  Smart On Job Education Training
                  <span className="oj-brand-sub">Placement Ledger &amp; Digital Logbook</span>
                </span>
              </Link>
              <p>
                One verifiable record for Zimbabwean polytechnic On-Job Education Training — from placement countdown
                to signed weekly logbook.
              </p>
              <span className="oj-badge oj-badge-neutral">Pilot Deployment · Bulawayo Technical Polytechnic</span>
            </div>

            <div>
              <h3 className="oj-footer-heading">Platform</h3>
              <ul className="oj-footer-list">
                <li><Link href="/#workflow">How It Works</Link></li>
                <li><Link href="/#parties">Involved Parties</Link></li>
                <li><Link href="/#faq">Frequently Asked Questions</Link></li>
              </ul>
            </div>

            <div>
              <h3 className="oj-footer-heading">Access &amp; Legal</h3>
              <ul className="oj-footer-list">
                <li><Link href="/login">Sign In</Link></li>
                <li><Link href="/register">Create Trainee Account</Link></li>
                <li><Link href="/terms">Terms Of Service</Link></li>
                <li><Link href="/eula">End User Licence Agreement</Link></li>
                <li><Link href="/privacy">Privacy Policy</Link></li>
              </ul>
            </div>
          </div>

          <div className="oj-footer-bottom">
            <span>© 2027 Smart On Job Education Training · Placement Ledger &amp; Digital Logbook. All Rights Reserved.</span>
          </div>
        </div>
      </footer>
    </>
  );
}

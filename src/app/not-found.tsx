import Link from "next/link";
import { Compass } from "lucide-react";

export default function NotFound() {
  return (
    <main id="main-content" className="oj-public-main">
      <div className="oj-container" style={{ paddingTop: 72, paddingBottom: 72 }}>
        <div className="oj-card oj-card-pad oj-narrow" style={{ textAlign: "center" }}>
          <div className="oj-empty-icon" style={{ margin: "0 auto 12px" }}>
            <Compass size={22} aria-hidden="true" />
          </div>
          <h1 className="oj-page-title">Page Not Found</h1>
          <p className="oj-secondary-ink" style={{ marginTop: 8 }}>
            The page you requested does not exist, or you do not have access to it.
          </p>
          <div className="oj-row" style={{ justifyContent: "center", marginTop: 20 }}>
            <Link href="/" className="oj-btn oj-btn-primary">Return Home</Link>
            <Link href="/login" className="oj-btn oj-btn-secondary">Sign In</Link>
          </div>
        </div>
      </div>
    </main>
  );
}

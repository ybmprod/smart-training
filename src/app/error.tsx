"use client";

import Link from "next/link";
import { AlertTriangle } from "lucide-react";

export default function GlobalRouteError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main id="main-content" className="oj-public-main">
      <div className="oj-container" style={{ paddingTop: 72, paddingBottom: 72 }}>
        <div className="oj-card oj-card-pad oj-narrow" role="alert">
          <div className="oj-alert oj-alert-danger">
            <AlertTriangle size={20} aria-hidden="true" />
            <div className="oj-alert-body">
              <div className="oj-alert-title">Something Went Wrong</div>
              <p>The page could not finish loading. Your saved records are unaffected.</p>
            </div>
          </div>
          <div className="oj-row" style={{ marginTop: 20 }}>
            <button type="button" className="oj-btn oj-btn-primary" onClick={reset}>
              Try Again
            </button>
            <Link href="/" className="oj-btn oj-btn-secondary">Return Home</Link>
          </div>
        </div>
      </div>
    </main>
  );
}

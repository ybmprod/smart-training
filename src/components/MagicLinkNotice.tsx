"use client";

import { useRef, useState } from "react";
import { Check, Copy, ExternalLink, Link2 } from "lucide-react";
import { formatDateTime } from "./Format";

export function MagicLinkNotice({
  link,
  expiresAt,
  emailDelivered = false,
}: {
  link: string;
  expiresAt?: string | Date | null;
  emailDelivered?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setCopyError(false);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopyError(true);
      inputRef.current?.select();
    }
  };

  return (
    <div className="oj-preview-box" role="status">
      <div className="oj-row" style={{ gap: 8 }}>
        <Link2 size={17} aria-hidden="true" />
        <strong>Local Pilot Mode: One-Time Supervisor Link</strong>
      </div>
      <p className="oj-small">
        Email delivery is {emailDelivered ? "also queued through Resend" : "not configured (safe skip)"}.
        Copy this link now; it is only shown in this response and is never logged. Do not forward it outside the supervisor team.
      </p>
      <div className="oj-copy-row">
        <label className="oj-sr-only" htmlFor="magic-link-preview">One-Time Supervisor Magic Link</label>
        <input
          ref={inputRef}
          id="magic-link-preview"
          className="oj-input"
          readOnly
          value={link}
          onFocus={(event) => event.currentTarget.select()}
        />
        <button type="button" className="oj-btn oj-btn-primary" onClick={copy}>
          {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
          {copied ? "Copied" : "Copy Link"}
        </button>
        <a className="oj-btn oj-btn-secondary" href={link} target="_blank" rel="noreferrer">
          <ExternalLink size={16} aria-hidden="true" />
          Open Link
        </a>
      </div>
      {copyError ? (
        <p className="oj-error-text" role="alert">Clipboard access was blocked. Select the link and copy it manually.</p>
      ) : null}
      {expiresAt ? (
        <p className="oj-xs oj-muted">Link Expires: <span className="oj-mono">{formatDateTime(expiresAt)}</span> UTC</p>
      ) : null}
    </div>
  );
}

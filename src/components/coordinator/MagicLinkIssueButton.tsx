"use client";

import { useEffect, useState } from "react";
import { Send, X } from "lucide-react";
import { MagicLinkNotice } from "@/components/MagicLinkNotice";
import { errorMessage, postJson } from "@/components/ApiClient";

interface IssuedLinkPayload {
  linkPreview: string | null;
  expiresAt: string;
  emailDelivered: boolean;
}

interface LinkPreviewDetail extends IssuedLinkPayload {
  label: string;
}

const PREVIEW_EVENT = "ojet:link-preview";

function dispatchPreview(detail: LinkPreviewDetail) {
  window.dispatchEvent(new CustomEvent<LinkPreviewDetail>(PREVIEW_EVENT, { detail }));
}

export function LinkPreviewHost() {
  const [preview, setPreview] = useState<LinkPreviewDetail | null>(null);

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<LinkPreviewDetail>).detail;
      if (detail) setPreview(detail);
    };
    window.addEventListener(PREVIEW_EVENT, handler);
    return () => window.removeEventListener(PREVIEW_EVENT, handler);
  }, []);

  if (!preview) return null;

  return (
    <div className="oj-stack-sm" role="region" aria-label="Issued Magic Link Preview">
      {preview.linkPreview ? (
        <>
          <div className="oj-row-between">
            <span className="oj-xs oj-muted oj-strong">{preview.label}</span>
            <button
              type="button"
              className="oj-btn oj-btn-ghost oj-btn-sm"
              onClick={() => setPreview(null)}
              aria-label="Dismiss Link Preview"
            >
              <X size={14} aria-hidden="true" /> Dismiss
            </button>
          </div>
          <MagicLinkNotice
            link={preview.linkPreview}
            expiresAt={preview.expiresAt}
            emailDelivered={preview.emailDelivered}
          />
        </>
      ) : (
        <div className="oj-alert oj-alert-info" role="status">
          <Send size={20} aria-hidden="true" />
          <div className="oj-alert-body oj-grow">
            <div className="oj-alert-title">{preview.label}</div>
            <p>
              The magic link was emailed through the configured email provider and expires on{" "}
              <span className="oj-mono">{new Date(preview.expiresAt).toISOString().slice(0, 16).replace("T", " ")}</span> UTC.
              Raw links are only shown in Local Pilot Mode and are never logged.
            </p>
          </div>
          <button
            type="button"
            className="oj-btn oj-btn-ghost oj-btn-sm"
            onClick={() => setPreview(null)}
            aria-label="Dismiss Link Preview"
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}

export function MagicLinkIssueButton({
  kind,
  targetId,
  label,
  previewLabel,
  variant = "secondary",
  disabled = false,
  disabledReason,
}: {
  kind: "WEEKLY_BATCH" | "QUOTA_RECONFIRM";
  targetId: string;
  label: string;
  previewLabel: string;
  variant?: "primary" | "secondary";
  disabled?: boolean;
  disabledReason?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const issue = async () => {
    if (busy || disabled) return;
    setBusy(true);
    setError(null);
    try {
      const response = await postJson<IssuedLinkPayload>("/api/coordinator/magic-links", {
        kind,
        ...(kind === "WEEKLY_BATCH" ? { placementId: targetId } : { quotaId: targetId }),
      });
      dispatchPreview({
        label: previewLabel,
        linkPreview: response.linkPreview,
        expiresAt: response.expiresAt,
        emailDelivered: response.emailDelivered,
      });
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  return (
    <span className="oj-stack-sm" style={{ gap: 4, alignItems: "flex-start" }}>
      <button
        type="button"
        className={`oj-btn oj-btn-${variant} oj-btn-sm`}
        onClick={() => void issue()}
        disabled={busy || disabled}
        title={disabled ? disabledReason : undefined}
      >
        {busy ? <span className="oj-spinner" aria-hidden="true" /> : <Send size={14} aria-hidden="true" />}
        {busy ? "Issuing..." : label}
      </button>
      {error ? (
        <span className="oj-error-text" role="alert" style={{ maxWidth: "24ch" }}>
          {error}
        </span>
      ) : null}
    </span>
  );
}

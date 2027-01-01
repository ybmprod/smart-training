"use client";

import { useRef, useState } from "react";
import { Upload } from "lucide-react";
import { ApiRequestError, errorMessage } from "./ApiClient";

export function UploadButton({
  purpose,
  onUploaded,
  disabled = false,
  label = "Upload File",
}: {
  purpose: "evidence" | "cv" | "letter";
  onUploaded: (fileUrl: string) => void;
  disabled?: boolean;
  label?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const upload = async (file: File) => {
    setBusy(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("purpose", purpose);
      const response = await fetch("/api/uploads", { method: "POST", body: formData });
      const data = (await response.json().catch(() => ({}))) as { fileUrl?: string; error?: string };
      if (!response.ok || !data.fileUrl) {
        throw new ApiRequestError(data.error || "Upload failed. Use a PNG, JPG, WEBP, or PDF under 5 MB.", response.status);
      }
      onUploaded(data.fileUrl);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className="oj-stack-sm">
      <div className="oj-row" style={{ gap: 8 }}>
        <input
          ref={inputRef}
          id={undefined}
          type="file"
          accept=".png,.jpg,.jpeg,.webp,.pdf,image/png,image/jpeg,image/webp,application/pdf"
          className="oj-sr-only"
          disabled={disabled || busy}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void upload(file);
          }}
        />
        <button
          type="button"
          className="oj-btn oj-btn-secondary oj-btn-sm"
          disabled={disabled || busy}
          onClick={() => inputRef.current?.click()}
        >
          {busy ? <span className="oj-spinner" aria-hidden="true" /> : <Upload size={15} aria-hidden="true" />}
          {busy ? "Uploading..." : label}
        </button>
        <span className="oj-xs oj-muted">PNG, JPG, WEBP, or PDF · 5 MB Max</span>
      </div>
      {error ? <p className="oj-error-text" role="alert">{error}</p> : null}
    </div>
  );
}

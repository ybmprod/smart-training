"use client";

import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";

export function OfflineBanner() {
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const update = () => setOffline(!window.navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  if (!offline) return null;
  return (
    <div className="oj-offline-banner oj-no-print" role="status" aria-live="polite">
      <WifiOff size={16} aria-hidden="true" />
      <span>You Are Offline. Typed Entries Stay In This Tab Until Your Connection Returns.</span>
    </div>
  );
}

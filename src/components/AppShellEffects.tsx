import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";

export default function AppShellEffects() {
  const [showSplash, setShowSplash] = useState(true);
  const [online, setOnline] = useState(typeof navigator === "undefined" ? true : navigator.onLine);
  const [retrying, setRetrying] = useState(false);

  useEffect(() => {
    let timer: number | undefined;
    const reveal = () => {
      setShowSplash(true);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setShowSplash(false), 2170);
    };
    const onVisibility = () => { if (document.visibilityState === "visible") reveal(); };
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    timer = window.setTimeout(() => setShowSplash(false), 2170);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  async function retry() {
    setRetrying(true);
    try {
      const response = await fetch((import.meta.env.VITE_API_BASE_URL || "https://meiter-backend.onrender.com").replace(/\/$/, "") + "/health", { cache: "no-store" });
      if (response.ok) setOnline(true);
    } catch { setOnline(false); }
    finally { setRetrying(false); }
  }

  return <>
    {!online && <div className="meiter-offline" role="status"><WifiOff size={17}/><span>You are offline. Changes may not sync until you reconnect.</span><button onClick={retry} disabled={retrying}>{retrying ? "Retrying…" : "Retry"}</button></div>}
    {showSplash && <div className="meiter-splash" role="status" aria-label="Loading Meiter">
      <div className="splash-aura"><div className="splash-petal p1"/><div className="splash-petal p2"/><div className="splash-petal p3"/><div className="splash-petal p4"/>
        <div className="splash-logo"><span>M</span><i/></div>
      </div>
      <div className="splash-title">Meiter</div><div className="splash-dots"><i/><i/><i/></div>
      <div className="splash-caption">Preparing your workspace</div>
    </div>}
  </>;
}

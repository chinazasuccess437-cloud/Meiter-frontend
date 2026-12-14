import { useEffect, useState } from "react";
import QorvexPanel from "./components/QorvexPanel";
import WorkflowPanel from "./components/WorkflowPanel";
import KnowledgePanel from "./components/KnowledgePanel";
import AppShellEffects from "./components/AppShellEffects";
import { DualArcSpinner, SkeletonShimmerCard } from "./components/LoadingPrimitives";
import {
  Activity, BarChart3, Bell, BrainCircuit, CalendarDays, Check, ChevronRight,
  CircleHelp, Command, Heart, Home, Menu, Pencil,
  Plus, Search, Send, Settings, ShieldCheck, TrendingUp, X as XIcon,
  Zap, UserRound, UsersRound, FileText
} from "lucide-react";

type Section = "Dashboard" | "Qorvex" | "Posts & Threads" | "Schedule" | "Analytics" | "Engagement" | "Knowledge Engine" | "API Usage" | "Settings";
type DashboardData = { connected: boolean; handle: string | null; profileImageUrl?: string | null; totals: { posts: number; engagement: number; impressions: number }; usage: { used: number | null; limit: number | null; currency: string; status: string }; recent: Array<{ title: string; detail: string; createdAt: string }> };
const API = (import.meta.env.VITE_API_BASE_URL || "https://meiter-backend.onrender.com").replace(/\/$/, "");
const postCharacterCount = (value: string) => Array.from(value).filter(ch => ch !== String.fromCharCode(10) && ch !== String.fromCharCode(13)).length;
const nav: Array<{ label: Section; icon: typeof Home }> = [
  { label: "Dashboard", icon: Home }, { label: "Qorvex", icon: BrainCircuit }, { label: "Posts & Threads", icon: Pencil },
  { label: "Schedule", icon: CalendarDays }, { label: "Analytics", icon: BarChart3 },
  { label: "Engagement", icon: Heart }, { label: "Knowledge Engine", icon: BrainCircuit },
  { label: "API Usage", icon: Zap }, { label: "Settings", icon: Settings }
];
const emptyData: DashboardData = { connected: false, handle: null, totals: { posts: 0, engagement: 0, impressions: 0 }, usage: { used: null, limit: null, currency: "USD", status: "Not configured" }, recent: [] };

function Brand() { return <div className="brand"><span className="brand-mark">M</span><span><b>Meiter</b><small>Manage · Grow · Engage</small></span></div>; }
function Metric({ icon: Icon, label, value, trend, tone }: { icon: typeof Home; label: string; value: string; trend: string; tone: string }) {
  return <article className="metric-card"><div className="metric-top"><span className={`metric-icon ${tone}`}><Icon size={20}/></span><span className="metric-label">{label}</span></div><strong>{value}</strong><small className="metric-note">{trend}</small><div className={`metric-spark ${tone}`}><svg viewBox="0 0 150 42" preserveAspectRatio="none"><path d="M2 34 C20 30 18 14 38 22 S62 35 78 18 S103 30 120 12 S137 17 148 4" /></svg></div></article>;
}
function Chart({ period }: { period: string }) {
  return <div className="chart-wrap"><div className="chart-y"><span>—</span><span>—</span><span>—</span><span>0</span></div><svg className="chart" viewBox="0 0 760 210" preserveAspectRatio="none" aria-label={`Illustrative empty analytics chart for ${period}`}><defs><linearGradient id="chartFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#1685ff" stopOpacity=".25"/><stop offset="100%" stopColor="#1685ff" stopOpacity="0"/></linearGradient></defs>{[24,78,132,186].map(y=><line key={y} x1="0" x2="760" y1={y} y2={y} className="grid-line"/>)}<path d="M0 186 L760 186" className="chart-baseline"/><text x="380" y="105" textAnchor="middle" className="chart-empty">Connect X to see your performance</text></svg><div className="chart-x"><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span><span>Sun</span></div></div>;
}
function App() {
  const [section, setSection] = useState<Section>("Dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [period, setPeriod] = useState("7D");
  const [data, setData] = useState<DashboardData>(emptyData);
  const [loading, setLoading] = useState(true);
  const [apiState, setApiState] = useState<"checking" | "online" | "offline">("checking");
  const [composerOpen, setComposerOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [saved, setSaved] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [notice, setNotice] = useState("");
  const [authToken, setAuthToken] = useState(() => {
    const saved = localStorage.getItem("meiter_session") || sessionStorage.getItem("meiter_session") || "";
    if (saved) localStorage.setItem("meiter_session", saved);
    return saved;
  });
  const [xConnecting, setXConnecting] = useState(false);
  const [emailRequired, setEmailRequired] = useState(false);
  const [approvalEmail, setApprovalEmail] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ticket = params.get("xLoginTicket");
    if (ticket) {
      setXConnecting(true);
      fetch(`${API}/api/auth/x/exchange`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticket })
      }).then(async response => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "X sign-in failed.");
        localStorage.setItem("meiter_session", payload.token);
        sessionStorage.removeItem("meiter_session");
        setAuthToken(payload.token);
        setEmailRequired(Boolean(payload.user?.emailRequired));
        setNotice("Connected to X successfully.");
      }).catch(error => setNotice(error instanceof Error ? error.message : "X sign-in failed."))
        .finally(() => setXConnecting(false));
      params.delete("xLoginTicket");
      window.history.replaceState({}, "", window.location.pathname + (params.toString() ? "?" + params.toString() : ""));
    } else if (params.has("xAuth")) {
      const reason = params.get("xAuth") || "unknown";
      const messages: Record<string, string> = {
        cancelled: "X authorization was cancelled. No account was connected.",
        invalid_state: "X authorization could not be verified. Please start again from Meiter.",
        exchange_failed: "X approved the request, but Meiter could not exchange the authorization code. Check the X app callback URL and client credentials.",
        profile_failed: "X authorization returned, but Meiter could not read your X profile. Please retry after the X profile request is corrected.",
        unknown: "X sign-in did not complete. Please try again."
      };
      setNotice(messages[reason] || `X sign-in failed (${reason}). Please try again.`);
      params.delete("xAuth");
      window.history.replaceState({}, "", window.location.pathname + (params.toString() ? "?" + params.toString() : ""));
    }
  }, []);

  useEffect(() => {
    let live = true;
    if (!authToken) {
      fetch(`${API}/health`).then(r => { if (!r.ok) throw new Error("API unavailable"); return r.json(); })
        .then(() => { if (live) setApiState("online"); })
        .catch(() => { if (live) setApiState("offline"); })
        .finally(() => { if (live) setLoading(false); });
      return () => { live = false; };
    }
    fetch(`${API}/api/dashboard`, { headers: { Authorization: `Bearer ${authToken}` } })
      .then(async r => {
        const payload = await r.json();
        if (r.status === 401) throw new Error(payload.error || "Your Meiter session has expired. Connect with X again.");
        if (!r.ok) throw new Error(payload.error || "Could not load your workspace.");
        return payload;
      })
      .then((payload: DashboardData) => { if (live) { setData({ ...emptyData, ...payload, totals: { ...emptyData.totals, ...payload.totals }, usage: { ...emptyData.usage, ...payload.usage } }); setApiState("online"); } })
      .catch(error => {
        if (!live) return;
        if (error instanceof Error && /session|sign in|account could not be found/i.test(error.message)) {
          localStorage.removeItem("meiter_session");
          setAuthToken("");
          setData(emptyData);
          setNotice(error.message);
          setApiState("online");
        } else setApiState("offline");
      })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [authToken]);

  const title = section === "Dashboard" ? "Your Workspace" : section;
  const visibleNav = nav.filter(item => item.label.toLowerCase().includes(search.toLowerCase()));
  const connectWithX = () => { window.location.href = `${API}/api/auth/x/start`; };
  const saveApprovalEmail = async () => {
    if (!approvalEmail.trim() || !authToken) return;
    try {
      const response = await fetch(`${API}/api/auth/x/email`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({ email: approvalEmail.trim() })
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Could not save email.");
      setEmailRequired(false);
      setNotice(payload.message || "Verification email sent.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not save email.");
    }
  };
  const saveDraft = () => { if (!draft.trim()) return; setSaved(true); setNotice("Draft saved in this session."); setComposerOpen(false); };
  const publishDraft = async () => {
    if (!draft.trim() || !authToken || publishing) return;
    if (postCharacterCount(draft) < 270 || draft.length > 280) { setNotice("Each X post must contain 270–280 characters. Spaces count; line breaks do not count toward the 270 minimum."); return; }
    setPublishing(true);
    setNotice("");
    try {
      const response = await fetch(`${API}/api/workflows/publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({ text: draft.trim() })
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Meiter could not publish this post.");
      setDraft("");
      setSaved(false);
      setComposerOpen(false);
      setData(current => ({ ...current, totals: { ...current.totals, posts: current.totals.posts + 1 } }));
      setNotice(payload.message || "Your post was published to X.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Publishing failed. Your post was not confirmed as published.");
    } finally {
      setPublishing(false);
    }
  };

  return <div className="app-shell">    <AppShellEffects/>
    <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : ""}`}>
      <div className="sidebar-brand"><Brand/><button className="mobile-close" onClick={() => setSidebarOpen(false)} aria-label="Close menu"><XIcon/></button></div>
      <nav className="side-nav">{visibleNav.map(({label,icon:Icon}) => <button key={label} className={`nav-link ${section===label?"active":""}`} onClick={() => {setSection(label);setSidebarOpen(false);}}><Icon size={19}/><span>{label}</span>{label==="Knowledge Engine" && <em>Beta</em>}</button>)}</nav>
      <div className="sidebar-bottom"><div className="api-mini"><div className="mini-head"><span><Zap size={16}/> API status</span><i className={apiState}/></div><b>{apiState==="online"?"Backend online":apiState==="checking"?"Checking connection":"Backend unavailable"}</b><small>AI budget controls available</small></div><div className="profile-mini"><div className="avatar">{data.profileImageUrl?<img src={data.profileImageUrl} alt="X profile" referrerPolicy="no-referrer"/>:"M"}</div><div><b>{authToken?"X account connected":"Not signed in"}</b><small>{authToken?"Session active":"Connect with X to save your workspace"}</small></div><button aria-label="Account settings" onClick={()=>setSection("Settings")}><Settings size={17}/></button></div></div>
    </aside>
    {sidebarOpen && <button className="scrim" onClick={()=>setSidebarOpen(false)} aria-label="Close navigation"/>}
    <main className="main-area">
      <header className="topbar"><button className="mobile-menu" onClick={()=>setSidebarOpen(true)} aria-label="Open menu"><Menu/></button><div className="search-box"><Search size={19}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search posts, analytics, or features..."/><kbd><Command size={11}/> K</kbd></div><div className="top-actions"><button className="icon-button" aria-label="Notifications" onClick={()=>setNotice("You're all caught up.")}><Bell size={20}/></button><div className="top-avatar">{data.profileImageUrl?<img src={data.profileImageUrl} alt="X profile" referrerPolicy="no-referrer"/>:"M"}</div></div></header>
      <div className="content">        {loading && <SkeletonShimmerCard/>}
        <div className="welcome-row"><div><div className="eyebrow">YOUR PERSONAL X WORKSPACE</div><h1>{title} <span className="wave">{section==="Dashboard"?"✦":""}</span></h1><p>{section==="Dashboard"?"Your personal X workspace. Sign in to save your work and connect your X account when ready.":`Manage your ${section.toLowerCase()} in one place.`}</p></div><div className={`connection-card ${data.connected?"connected":""}`}><span className="connection-check">{data.connected?<Check/>:<ShieldCheck/>}</span><div><b>{data.connected?"X Account Connected":"X Account Not Connected"}</b><small>{data.handle || "Connect your X account to get started"}</small></div><button onClick={data.connected?()=>setSection("Settings"):connectWithX} disabled={xConnecting}>{xConnecting?"Connecting…":data.connected?"Manage Account":"Connect with X"} <ChevronRight size={15}/></button></div></div>
        {notice && <div className="notice"><span>{notice}</span><button onClick={()=>setNotice("")}><XIcon size={15}/></button></div>}
        {section==="Dashboard" && <>
          <section className="metrics-grid">
            <Metric icon={FileText} label="Total Posts" value={data.connected?String(data.totals.posts):"—"} trend={data.connected?"Synced from X":"Connect X to view"} tone="blue"/>
            <Metric icon={UsersRound} label="Total Engagement" value={data.connected?String(data.totals.engagement):"—"} trend={data.connected?"Synced from X":"No analytics imported"} tone="purple"/>
            <Metric icon={TrendingUp} label="Impressions" value={data.connected?String(data.totals.impressions):"—"} trend={data.connected?"Synced from X":"No analytics imported"} tone="green"/>
            <article className="metric-card usage-card"><div className="metric-top"><span className="metric-icon yellow"><Zap size={20}/></span><span className="metric-label">API Usage</span></div><strong>{data.usage.used===null?"—":`${data.usage.used}%`}</strong><small className="metric-note">{data.usage.status}</small><div className="usage-ring"><span><Zap size={18}/></span></div></article>
          </section>
          <section className="dashboard-grid"><article className="panel performance-panel"><div className="panel-heading"><div><BarChart3/><h2>Performance Overview</h2></div><div className="period-tabs">{["7D","30D","90D","1Y"].map(p=><button key={p} className={period===p?"selected":""} onClick={()=>setPeriod(p)}>{p}</button>)}</div></div><Chart period={period}/></article><article className="panel quick-panel"><div className="panel-heading"><div><Zap/><h2>Quick Actions</h2></div></div><button className="primary-action" onClick={()=>setComposerOpen(true)}><Pencil size={17}/> Create Post</button><button className="secondary-action" onClick={()=>setSection("Schedule")}><CalendarDays size={17}/> Schedule Post</button><button className="secondary-action" onClick={()=>setSection("Analytics")}><BarChart3 size={17}/> View Analytics</button><button className="secondary-action" onClick={()=>setSection("Knowledge Engine")}><BrainCircuit size={17}/> Open Knowledge Engine</button></article></section>
          <section className="bottom-grid"><article className="panel activity-panel"><div className="panel-heading"><div><Activity/><h2>Recent Activity</h2></div><button className="text-action" onClick={()=>setSection("Engagement")}>See all <ArrowRightIcon/></button></div>{data.recent.length?data.recent.map((item,i)=><div className="activity-row" key={i}><span className="activity-dot"><Check size={16}/></span><div><b>{item.title}</b><small>{item.detail}</small></div><time>{item.createdAt}</time></div>):<div className="empty-activity"><div className="empty-symbol"><Activity/></div><b>No activity yet</b><span>Your recent publishing and engagement activity will appear here after you connect X.</span></div>}</article><article className="panel x-panel"><div className="panel-heading"><div><XBrand/><h2>Your X Connection</h2></div><span className={`status-pill ${data.connected?"live":""}`}>{data.connected?"Active":"Not connected"}</span></div><div className="x-profile"><div className="x-avatar">{data.profileImageUrl?<img src={data.profileImageUrl} alt="X profile" referrerPolicy="no-referrer"/>:"𝕏"}</div><div><b>{data.handle||"No X account connected"}</b><small>{data.connected?"Connected to Meiter":"Waiting for authorization"}</small></div></div><button className="secondary-action full" onClick={()=>setSection("Settings")}>Manage Connection <ChevronRight size={16}/></button></article></section>
        </>}
        {section==="Qorvex" && <QorvexPanel api={API} authToken={authToken}/>}
        {section==="Posts & Threads" && <section className="panel page-panel"><div className="panel-heading"><div><Pencil/><h2>Your posts & threads</h2></div><button className="primary-action compact" onClick={()=>setComposerOpen(true)}><Plus size={16}/> Create post</button></div><div className="empty-state"><FileText/><h3>Your content starts here</h3><p>Draft posts and threads, then review them before publishing. Your X account must be connected before anything can be published.</p><button className="primary-action compact" onClick={()=>setComposerOpen(true)}>Write a post</button></div></section>}
        {section==="Schedule" && <WorkflowPanel api={API} authToken={authToken} section="Schedule"/>}
        {section==="Analytics" && <WorkflowPanel api={API} authToken={authToken} section="Analytics"/>}
        {section==="Engagement" && <WorkflowPanel api={API} authToken={authToken} section="Engagement"/>}
        {section==="Knowledge Engine" && <KnowledgePanel api={API} authToken={authToken}/>}
        {section==="API Usage" && <WorkflowPanel api={API} authToken={authToken} section="API Usage"/>}
        {section==="Settings" && <section className="settings-grid"><article className="panel setting-card"><div className="panel-heading"><div><UserRound/><h2>X account</h2></div></div><p>Connect your own X account using official authorization. Meiter will not ask you to paste API secrets into the dashboard.</p>{emailRequired && <div className="email-capture"><label htmlFor="approval-email">Email for approvals and account notifications</label><input id="approval-email" type="email" value={approvalEmail} onChange={e=>setApprovalEmail(e.target.value)} placeholder="you@example.com"/><button className="primary-action compact" onClick={saveApprovalEmail}>Save email and send verification</button></div>}<button className="primary-action compact" onClick={connectWithX} disabled={xConnecting}><ShieldCheck size={16}/> {xConnecting?"Connecting to X…":"Connect with X"}</button></article><article className="panel setting-card"><div className="panel-heading"><div><ShieldCheck/><h2>Privacy & security</h2></div></div><p>Tokens will be stored encrypted on the backend. Publishing and reply permissions will be limited to the access you authorize.</p></article><article className="panel setting-card"><div className="panel-heading"><div><CircleHelp/><h2>Workspace status</h2></div></div><p>Backend: <b>{apiState}</b><br/>X connection: <b>{data.connected?"Connected":"Not connected"}</b><br/>Data mode: <b>Live integration pending</b></p></article></section>}
      </div>
    </main>
    {composerOpen && <div className="modal-backdrop" onClick={()=>setComposerOpen(false)}><div className="composer-modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><span className="eyebrow">CONTENT STUDIO</span><h2>Create a post</h2></div><button className="icon-button" onClick={()=>setComposerOpen(false)}><XIcon/></button></div><textarea autoFocus value={draft} onChange={e=>{setDraft(e.target.value);setSaved(false);}} placeholder="What do you want to share? Write in your own voice..."/><div className="composer-foot"><span>{postCharacterCount(draft)}/270 minimum · {draft.length}/280 total characters</span><div className="composer-actions"><button className="secondary-action compact" onClick={saveDraft} disabled={!draft.trim() || publishing}>Save draft</button><button className="primary-action compact" onClick={publishDraft} disabled={!draft.trim() || draft.length>280 || !authToken || publishing}>{publishing?"Publishing…":<><Send size={15}/> Publish to X</>}</button></div></div>{saved&&<p className="success-line"><Check size={15}/> Draft saved</p>}</div></div>}
    {loading && <div className="loading-indicator"><DualArcSpinner size={18}/> Connecting to Meiter</div>}
  </div>;
}
function ArrowRightIcon() { return <ChevronRight size={15}/>; }
function XBrand() { return <span className="x-brand">𝕏</span>; }
export default App;

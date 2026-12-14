import { useEffect, useState } from "react";
import { BarChart3, CalendarDays, ShieldCheck, Zap } from "lucide-react";

type Props = { api: string; authToken: string; section: "Schedule" | "Analytics" | "API Usage" };
const postCharacterCount = (value: string) => Array.from(value).filter(ch => ch !== String.fromCharCode(10) && ch !== String.fromCharCode(13)).length;
export default function WorkflowPanel({ api, authToken, section }: Props) {
  const [posts, setPosts] = useState<any[]>([]);
  const [text, setText] = useState("");
  const [when, setWhen] = useState("");
  const [analytics, setAnalytics] = useState<any>(null);
  const [analysis, setAnalysis] = useState("");
  const [daily, setDaily] = useState("0.25");
  const [monthly, setMonthly] = useState("5");
  const [usage, setUsage] = useState<any>(null);
  const [dailyTimes, setDailyTimes] = useState<string[]>([""]);
  const [postingTimezone, setPostingTimezone] = useState("Africa/Lagos");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function request(path: string, method = "GET", body?: unknown) {
    const r = await fetch(api + path, {
      method,
      headers: { Authorization: "Bearer " + authToken, ...(body ? { "Content-Type": "application/json" } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {})
    });
    const p = await r.json();
    if (!r.ok) throw new Error(p.error || "Request failed.");
    return p;
  }
  async function loadSchedule() { const p = await request("/api/workflows/schedule"); setPosts(p.posts || []); }
  async function loadAnalytics() { const p = await request("/api/workflows/analytics"); setAnalytics(p); }
  async function analyzeAnalytics() {
    if (!analytics) return;
    setBusy(true); setMessage(""); setAnalysis("");
    try {
      const sample = (analytics.posts || []).slice(0, 8).map((p: any) => ({ text: String(p.text || "").slice(0, 500), metrics: p.publicMetrics, createdAt: p.createdAtX }));
      const prompt = "Analyze these real X account snapshots. Explain patterns, strongest content signals, weak signals, and practical next experiments. Do not claim causation or invent missing metrics. Aggregated metrics: " + JSON.stringify(analytics.totals) + ". Recent posts: " + JSON.stringify(sample);
      const response = await fetch(api + "/api/qorvex/chat", { method: "POST", headers: { Authorization: "Bearer " + authToken, "Content-Type": "application/json" }, body: JSON.stringify({ mode: "strategy", message: prompt }) });
      const result = await response.json(); if (!response.ok) throw new Error(result.error || "Qorvex analytics review failed."); setAnalysis(result.reply || "No analysis returned.");
    } catch (e) { setMessage(e instanceof Error ? e.message : "Could not analyze account data."); }
    finally { setBusy(false); }
  }
  async function loadUsage() { const p = await request("/api/workflows/usage"); setUsage(p); setDaily(String(p.limits.dailyUsd)); setMonthly(String(p.limits.monthlyUsd)); }
  async function loadPreferences() { const p = await request("/api/workflows/preferences"); setDailyTimes(p.dailyTimes?.length ? p.dailyTimes : [""]); setPostingTimezone(p.postingTimezone || "Africa/Lagos"); }
  async function savePreferences() {
    setBusy(true); setMessage("");
    try { const p = await request("/api/workflows/preferences", "POST", { dailyTimes: dailyTimes.filter(Boolean), postingTimezone }); setDailyTimes(p.dailyTimes.length ? p.dailyTimes : [""]); setMessage("Daily posting times saved."); }
    catch (e) { setMessage(e instanceof Error ? e.message : "Could not save these settings."); }
    finally { setBusy(false); }
  }
  useEffect(() => {
    if (!authToken) return;
    if (section === "Schedule") { loadSchedule().catch(e => setMessage(e.message)); loadPreferences().catch(e => setMessage(e.message)); }
    if (section === "Analytics") loadAnalytics().catch(e => setMessage(e.message));
    if (section === "API Usage") loadUsage().catch(e => setMessage(e.message));
  }, [section, authToken]);

  if (!authToken) return <section className="panel page-panel"><div className="empty-state"><ShieldCheck/><h3>Connect with X first</h3><p>Sign in to enable this workspace feature.</p></div></section>;

  async function schedule() {
    setBusy(true); setMessage("");
    try { await request("/api/workflows/schedule", "POST", { text, scheduledAt: new Date(when).toISOString() }); setText(""); setWhen(""); setMessage("Scheduled. Meiter will publish it to X at your selected time."); await loadSchedule(); }
    catch (e) { setMessage(e instanceof Error ? e.message : "Could not schedule."); }
    finally { setBusy(false); }
  }
  async function saveLimits() {
    try { await request("/api/workflows/usage/limits", "POST", { dailyUsd: Number(daily), monthlyUsd: Number(monthly) }); setMessage("Usage limits saved."); await loadUsage(); }
    catch (e) { setMessage(e instanceof Error ? e.message : "Could not save limits."); }
  }

  if (section === "Schedule") return <section className="panel page-panel knowledge-panel">
    <div className="panel-heading"><div><CalendarDays/><h2>Content calendar</h2></div><button className="secondary-action compact" onClick={() => loadSchedule().catch(e => setMessage(e.message))}>Refresh</button></div>
    <div className="knowledge-entry">
      <h3>Your daily posting times</h3>
      <p className="muted-note">Choose up to four exact times in your timezone. Leave at least one hour between them. Schedule each post for one of these times.</p>
      {dailyTimes.map((time, index) => <div key={index} className="schedule-time-row">
        <label>Daily slot {index + 1}<input type="time" value={time} onChange={e => setDailyTimes(current => current.map((item, i) => i === index ? e.target.value : item))}/></label>
        <button type="button" className="secondary-action compact" onClick={() => setDailyTimes(current => current.filter((_, i) => i !== index))}>Remove</button>
      </div>)}
      <button type="button" className="secondary-action compact" disabled={dailyTimes.length >= 4} onClick={() => setDailyTimes(current => [...current, ""])}>Add daily time</button>
      <label>Timezone<input value={postingTimezone} onChange={e => setPostingTimezone(e.target.value)} placeholder="Africa/Lagos (Nigeria)"/></label>
      <button className="primary-action compact" disabled={busy} onClick={savePreferences}>{busy ? "Saving..." : "Save posting times"}</button>
    </div>
    <textarea value={text} maxLength={280} onChange={e => setText(e.target.value)} placeholder="Write your post (270–280 characters)..."/>
    <p className="muted-note">{postCharacterCount(text)}/270 minimum · {text.length}/280 total characters. Spaces count; line breaks are excluded from the minimum.</p>
    <input type="datetime-local" value={when} onChange={e => setWhen(e.target.value)}/>
    <button className="primary-action compact" disabled={busy || !when || postCharacterCount(text)<270 || text.length>280} onClick={schedule}>{busy ? "Saving..." : "Schedule post"}</button>
    <p className="muted-note">Meiter publishes scheduled posts automatically. You can schedule up to 4 posts per day, with at least 1 hour between posting times.</p>
    <div className="knowledge-list">{posts.map(p => <div key={p.id}><CalendarDays size={16}/><span>{p.text}<br/><small>{new Date(p.scheduledAt).toLocaleString()} · {p.status}</small></span></div>)}</div>
    {message && <p>{message}</p>}
  </section>;

  if (section === "Analytics") return <section className="panel page-panel">
    <div className="panel-heading"><div><BarChart3/><h2>Account analytics</h2></div><button className="secondary-action compact" onClick={() => loadAnalytics().catch(e => setMessage(e.message))}>Refresh</button></div>
    {analytics ? <><p className="muted-note">Source: X API snapshots. Metrics reflect posts Meiter has successfully synced.</p><div className="metrics-grid">{Object.entries(analytics.totals || {}).map(([k,v]) => <article className="metric-card" key={k}><span className="metric-label">{k}</span><strong>{String(v)}</strong></article>)}</div><button className="primary-action compact" disabled={busy} onClick={analyzeAnalytics}>{busy ? "Analyzing..." : "Analyze with Qorvex"}</button>{analysis && <div className="knowledge-list"><div><BarChart3 size={16}/><span style={{whiteSpace:"pre-wrap"}}>{analysis}</span></div></div>}</> : <div className="empty-state"><BarChart3/><h3>No synced analytics yet</h3><p>Sync your X posts from the Engagement Hub first.</p></div>}
    {message && <p>{message}</p>}
  </section>;

  return <section className="panel page-panel knowledge-panel">
    <div className="panel-heading"><div><Zap/><h2>AI usage & budget protection</h2></div><button className="secondary-action compact" onClick={() => loadUsage().catch(e => setMessage(e.message))}>Refresh</button></div>
    <p>Qorvex records Gemini token usage and estimated cost. New requests are blocked when a saved daily or monthly limit has already been reached. Estimates depend on the configured model rates.</p>
    <label>Daily limit (USD)<input type="number" min="0.05" max="20" step="0.05" value={daily} onChange={e => setDaily(e.target.value)}/></label>
    <label>Monthly limit (USD)<input type="number" min="1" max="200" step="1" value={monthly} onChange={e => setMonthly(e.target.value)}/></label>
    <button className="primary-action compact" onClick={saveLimits}>Save limits</button>
    {usage && <div className="knowledge-list"><div><Zap size={16}/><span>Today: $\{Number(usage.spent.dailyUsd).toFixed(5)} / $\{Number(usage.limits.dailyUsd).toFixed(2)}</span></div><div><CalendarDays size={16}/><span>This month: $\{Number(usage.spent.monthlyUsd).toFixed(5)} / $\{Number(usage.limits.monthlyUsd).toFixed(2)}</span></div></div>}
    {message && <p>{message}</p>}
  </section>;
}

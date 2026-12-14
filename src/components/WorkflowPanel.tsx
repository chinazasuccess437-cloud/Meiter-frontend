import { useEffect, useState } from "react";
import { Activity, BarChart3, CalendarDays, Heart, ShieldCheck, Zap } from "lucide-react";

type Props = { api: string; authToken: string; section: "Schedule" | "Analytics" | "Engagement" | "API Usage" };
const postCharacterCount = (value: string) => Array.from(value).filter(ch => ch !== String.fromCharCode(10) && ch !== String.fromCharCode(13)).length;
export default function WorkflowPanel({ api, authToken, section }: Props) {
  const [posts, setPosts] = useState<any[]>([]);
  const [text, setText] = useState("");
  const [when, setWhen] = useState("");
  const [analytics, setAnalytics] = useState<any>(null);
  const [analysis, setAnalysis] = useState("");
  const [enabled, setEnabled] = useState(false);
  const [daily, setDaily] = useState("0.25");
  const [monthly, setMonthly] = useState("5");
  const [usage, setUsage] = useState<any>(null);
  const [dailyTimes, setDailyTimes] = useState<string[]>([""]);
  const [postingTimezone, setPostingTimezone] = useState("Africa/Lagos");
  const [replyDelay, setReplyDelay] = useState("5");
  const [replyDelayUnit, setReplyDelayUnit] = useState("minutes");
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
  async function loadPreferences() { const p = await request("/api/workflows/preferences"); setDailyTimes(p.dailyTimes?.length ? p.dailyTimes : [""]); setPostingTimezone(p.postingTimezone || "Africa/Lagos"); const minutes = Number(p.replyDelayMinutes || 5); if (minutes % 1440 === 0) { setReplyDelay(String(minutes / 1440)); setReplyDelayUnit("days"); } else if (minutes % 60 === 0) { setReplyDelay(String(minutes / 60)); setReplyDelayUnit("hours"); } else { setReplyDelay(String(minutes)); setReplyDelayUnit("minutes"); } }
  async function savePreferences() {
    const value = Number(replyDelay);
    const multiplier = replyDelayUnit === "days" ? 1440 : replyDelayUnit === "hours" ? 60 : 1;
    const replyDelayMinutes = Math.round(value * multiplier);
    if (!Number.isFinite(value) || value <= 0 || replyDelayMinutes < 5 || replyDelayMinutes > 43200) { setMessage("Reply delay must be at least 5 minutes and no more than 30 days."); return; }
    setBusy(true); setMessage("");
    try { const p = await request("/api/workflows/preferences", "POST", { dailyTimes: dailyTimes.filter(Boolean), postingTimezone, replyDelayMinutes }); setDailyTimes(p.dailyTimes.length ? p.dailyTimes : [""]); setMessage("Daily posting times and reply delay saved."); }
    catch (e) { setMessage(e instanceof Error ? e.message : "Could not save these settings."); }
    finally { setBusy(false); }
  }
  useEffect(() => {
    if (!authToken) return;
    if (section === "Schedule") { loadSchedule().catch(e => setMessage(e.message)); loadPreferences().catch(e => setMessage(e.message)); }
    if (section === "Analytics") loadAnalytics().catch(e => setMessage(e.message));
    if (section === "API Usage") loadUsage().catch(e => setMessage(e.message));
    if (section === "Engagement") { request("/api/workflows/monitoring").then(p => setEnabled(p.monitoringEnabled)).catch(e => setMessage(e.message)); loadPreferences().catch(e => setMessage(e.message)); }
  }, [section, authToken]);

  if (!authToken) return <section className="panel page-panel"><div className="empty-state"><ShieldCheck/><h3>Connect with X first</h3><p>Sign in to enable this workspace feature.</p></div></section>;

  async function schedule() {
    setBusy(true); setMessage("");
    try { await request("/api/workflows/schedule", "POST", { text, scheduledAt: new Date(when).toISOString() }); setText(""); setWhen(""); setMessage("Scheduled. Meiter will publish it to X at your selected time."); await loadSchedule(); }
    catch (e) { setMessage(e instanceof Error ? e.message : "Could not schedule."); }
    finally { setBusy(false); }
  }
  async function sync() {
    setBusy(true); setMessage("");
    try { const p = await request("/api/workflows/monitoring/sync", "POST"); setMessage("Synced " + p.synced + " recent X posts."); }
    catch (e) { const detail = e instanceof Error ? e.message : "X sync failed."; setMessage(/402|payment required|credits|usage cap|billing/i.test(detail) ? "X API access limit: X returned HTTP 402 (Payment Required). Meiter is connected, but X is not allowing timeline access on the current API access level. Check your X Developer billing, plan and usage credits. This is an X API access issue, not a Meiter login error." : detail); }
    finally { setBusy(false); }
  }
  async function toggleMonitoring(value: boolean) {
    try { const p = await request("/api/workflows/monitoring", "POST", { enabled: value }); setEnabled(p.monitoringEnabled); setMessage(value ? "Periodic monitoring enabled." : "Periodic monitoring paused."); }
    catch (e) { setMessage(e instanceof Error ? e.message : "Could not change monitoring."); }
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
      <h3>Automatic reply delay</h3>
      <p className="muted-note">Set how long Meiter should wait before publishing a prepared reply. The delay starts at 5 minutes. Automatic replies remain unavailable until X grants Meiter access to read comments and mentions.</p>
      <div className="schedule-time-row">
        <label>Wait<input type="number" min="1" value={replyDelay} onChange={e => setReplyDelay(e.target.value)}/></label>
        <label>Unit<select value={replyDelayUnit} onChange={e => setReplyDelayUnit(e.target.value)}><option value="minutes">Minutes</option><option value="hours">Hours</option><option value="days">Days</option></select></label>
      </div>
      <button className="primary-action compact" disabled={busy} onClick={savePreferences}>{busy ? "Saving..." : "Save schedule and reply settings"}</button>
    </div>
    <textarea value={text} maxLength={280} onChange={e => setText(e.target.value)} placeholder="Write your post (270–280 characters)..."/>
    <p className="muted-note">{postCharacterCount(text)}/270 minimum · {text.length}/280 total characters. Spaces count; line breaks are excluded from the minimum.</p>
    <input type="datetime-local" value={when} onChange={e => setWhen(e.target.value)}/>
    <button className="primary-action compact" disabled={busy || !when || postCharacterCount(text)<270 || text.length>280} onClick={schedule}>{busy ? "Saving..." : "Schedule post"}</button>
    <p className="muted-note">Meiter publishes scheduled posts automatically. You can schedule up to 4 posts per day, with at least 1 hour between posting times.</p>
    <div className="knowledge-list">{posts.map(p => <div key={p.id}><CalendarDays size={16}/><span>{p.text}<br/><small>{new Date(p.scheduledAt).toLocaleString()} · {p.status}</small></span></div>)}</div>
    {message && <p>{message}</p>}
  </section>;

  if (section === "Engagement") return <section className="panel page-panel">
    <div className="panel-heading"><div><Heart/><h2>Engagement hub</h2></div></div>
    <div className="knowledge-entry">
      <h3>Reply timing</h3>
      <p className="muted-note">Your chosen delay is saved in Schedule. Qorvex can use your private Knowledge Engine to prepare a relevant reply, but X currently blocks the comment-reading request. Automatic reply publishing is therefore kept off; Meiter will not pretend it is running.</p>
      <button className="secondary-action compact" onClick={() => loadPreferences().catch(e => setMessage(e.message))}>Refresh saved reply delay</button>
      <div className="schedule-time-row"><label>Delay<input type="number" value={replyDelay} onChange={e => setReplyDelay(e.target.value)}/></label><label>Unit<select value={replyDelayUnit} onChange={e => setReplyDelayUnit(e.target.value)}><option value="minutes">Minutes</option><option value="hours">Hours</option><option value="days">Days</option></select></label></div>
      <button className="primary-action compact" disabled={busy} onClick={savePreferences}>{busy ? "Saving..." : "Save reply delay"}</button>
    </div>
    <div className="empty-state"><Activity/><h3>Monitor your own X posts</h3><p>Meiter can import your recent posts and metrics when X API access is available. Automatic comment replies are not enabled yet.</p>
      <label><input type="checkbox" checked={enabled} onChange={e => toggleMonitoring(e.target.checked)}/> Enable periodic monitoring</label>
      <button className="primary-action compact" onClick={sync} disabled={busy}>{busy ? "Syncing..." : "Sync recent X posts now"}</button>
    </div>{message && <p>{message}</p>}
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

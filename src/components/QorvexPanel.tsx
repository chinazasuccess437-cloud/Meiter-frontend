import { useEffect, useState } from "react";
import { BrainCircuit, Sparkles, Send, CalendarDays, RefreshCw } from "lucide-react";

type Props = { api: string; authToken: string };
const countPost = (value: string) => Array.from(value).filter(ch => ch !== "\n" && ch !== "\r").length;

export default function QorvexPanel({ api, authToken }: Props) {
  const [knowledgeCount, setKnowledgeCount] = useState<number | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [scheduledAt, setScheduledAt] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function loadKnowledgeCount() {
    const response = await fetch(api + "/api/knowledge", { headers: { Authorization: "Bearer " + authToken } });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not check your Knowledge Engine.");
    setKnowledgeCount(Array.isArray(data.items) ? data.items.length : 0);
  }

  useEffect(() => {
    if (authToken) loadKnowledgeCount().catch(e => setError(e.message));
  }, [api, authToken]);

  async function generate() {
    if (!authToken) { setError("Connect with X first."); return; }
    if (knowledgeCount === 0) { setError("Your Knowledge Engine is empty. Add a note or import a document first."); return; }
    setBusy(true); setError(""); setMessage(""); setDraft("");
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 45000);
      let response: Response;
      try {
        response = await fetch(api + "/api/qorvex/chat", {
          method: "POST",
          signal: controller.signal,
          headers: { "Content-Type": "application/json", Authorization: "Bearer " + authToken },
          body: JSON.stringify({
            mode: "draft_post",
            message: "Create one original, ready-to-publish X post using my saved Knowledge Engine as the source. Choose one specific useful idea from my knowledge, write in my documented voice, do not invent facts or add claims not supported by my knowledge. Return only the post text, with no explanation or heading. The post must be between 270 and 280 characters, counting spaces and excluding line breaks."
          })
        });
      } finally {
        clearTimeout(timeout);
      }
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Qorvex could not generate a post.");
      setDraft(String(data.reply || "").trim());
    } catch (e) {
      setError(e instanceof DOMException && e.name === "AbortError"
        ? "Qorvex took too long to respond. Please try again; the request was stopped."
        : e instanceof Error ? e.message : "Post generation failed.");
    } finally { setBusy(false); }
  }

  async function publish() {
    if (!draft.trim() || countPost(draft) < 270 || draft.length > 280) { setError("The post must contain 270–280 characters. Spaces count; line breaks do not count toward the minimum."); return; }
    setPublishing(true); setError(""); setMessage("");
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 30000);
      let response: Response;
      try {
        response = await fetch(api + "/api/workflows/publish", {
          method: "POST",
          signal: controller.signal,
          headers: { "Content-Type": "application/json", Authorization: "Bearer " + authToken },
          body: JSON.stringify({ text: draft.trim() })
        });
      } finally {
        clearTimeout(timeout);
      }
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const detail = typeof data.error === "string" ? data.error : "Meiter could not publish this post.";
        if (data.outcome === "unknown") {
          throw new Error(detail + " Do not press Publish again until you have checked your X profile.");
        }
        throw new Error(detail);
      }
      if (data.published !== true || !data.xPostId) throw new Error("X did not return a confirmed post ID. Check your X profile before trying again.");
      setMessage((data.message || "Post published to X.") + (data.emailSent ? " Status email sent." : " Status email not sent — verify your email address and check Brevo configuration.")); setDraft("");
    } catch (e) {
      setError(e instanceof DOMException && e.name === "AbortError"
        ? "Meiter stopped waiting for the publishing response. The result is unconfirmed. Check your X profile before trying again to avoid a duplicate."
        : e instanceof Error ? e.message : "Publishing failed. Check your X profile before trying again.");
    }
    finally { setPublishing(false); }
  }

  async function schedule() {
    if (!scheduledAt || !draft.trim() || countPost(draft) < 270 || draft.length > 280) { setError("Choose a time and make sure the post contains 270–280 characters."); return; }
    setPublishing(true); setError(""); setMessage("");
    try {
      const response = await fetch(api + "/api/workflows/schedule", {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + authToken },
        body: JSON.stringify({ text: draft.trim(), scheduledAt: new Date(scheduledAt).toISOString() })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Meiter could not schedule this post.");
      setMessage((data.message || "Post scheduled.") + (data.emailSent ? " Confirmation email sent." : " Confirmation email not sent — verify your email address and check Brevo configuration.")); setDraft(""); setScheduledAt("");
    } catch (e) { setError(e instanceof Error ? e.message : "Scheduling failed."); }
    finally { setPublishing(false); }
  }

  if (!authToken) return <section className="panel page-panel"><div className="empty-state"><BrainCircuit/><h3>Connect with X first</h3><p>Sign in to use Qorvex and your private Knowledge Engine.</p></div></section>;

  return <section className="panel page-panel knowledge-panel">
    <div className="panel-heading"><div><BrainCircuit/><h2>Qorvex Post Studio</h2></div><span className="status-pill">Knowledge-powered</span></div>
    <p className="section-copy">Qorvex uses your private Knowledge Engine to create an original X post in your voice. You review the result before anything is published.</p>
    <div className="knowledge-entry">
      <div className="panel-heading"><div><Sparkles/><h3>Generate from my knowledge</h3></div><span className="muted-note">{knowledgeCount === null ? "Checking library…" : knowledgeCount + " saved notes"}</span></div>
      <p className="muted-note">No blank prompt needed. Qorvex selects a useful idea from your saved notes and documents.</p>
      <button className="primary-action compact" onClick={generate} disabled={busy || knowledgeCount === 0}>{busy ? "Creating your post…" : <><Sparkles size={16}/> Generate post</>}</button>
      {knowledgeCount === 0 && <p className="muted-note">Your library is empty. Add knowledge in Knowledge Engine first.</p>}
    </div>
    {draft && <div className="knowledge-entry">
      <h3>Review your generated post</h3>
      <textarea value={draft} onChange={e => setDraft(e.target.value)} maxLength={280}/>
      <p className="muted-note">{countPost(draft)}/270 minimum · {draft.length}/280 total characters. Spaces count; line breaks are excluded from the minimum.</p>
      <div className="composer-actions">
        <button className="secondary-action compact" onClick={generate} disabled={busy || publishing}><RefreshCw size={15}/> Regenerate</button>
        <button className="primary-action compact" onClick={publish} disabled={publishing || busy}><Send size={15}/> {publishing ? "Publishing…" : "Publish to X"}</button>
      </div>
      {(countPost(draft) < 270 || draft.length > 280) && <p className="muted-note" role="status">Publishing is not ready: this post currently has {countPost(draft)} counted characters and {draft.length} total characters. It must have at least 270 characters (excluding line breaks) and no more than 280 total. Edit the post or regenerate it, then publish.</p>}
      <div className="schedule-time-row">
        <label>Schedule this post<input type="datetime-local" value={scheduledAt} onChange={e => setScheduledAt(e.target.value)}/></label>
        <button className="secondary-action compact" onClick={schedule} disabled={publishing || !scheduledAt || countPost(draft)<270 || draft.length>280}><CalendarDays size={15}/> Schedule</button>
      </div>
    </div>}
    {error && <p role="alert" className="error-line">{error}</p>}
    {message && <p role="status" className="success-line">{message}</p>}
  </section>;
}

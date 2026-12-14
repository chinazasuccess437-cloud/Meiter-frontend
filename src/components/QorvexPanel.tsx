import { useState } from "react";
import { BrainCircuit, Sparkles } from "lucide-react";

type Props = { api: string; authToken: string };
const modes = [
  ["chat", "Personal assistant"],
  ["draft_post", "Draft an X post"],
  ["draft_reply", "Assess and draft a reply"],
  ["strategy", "X strategy"],
  ["review_post", "Review a draft"],
  ["content_calendar", "Content calendar"]
];

export default function QorvexPanel({ api, authToken }: Props) {
  const [mode, setMode] = useState("chat");
  const [message, setMessage] = useState("");
  const [targetPost, setTargetPost] = useState("");
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    if (!authToken) { setError("Connect with X and sign in before using Qorvex."); return; }
    if (!message.trim()) return;
    setBusy(true); setError(""); setReply("");
    try {
      const response = await fetch(api + "/api/qorvex/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + authToken },
        body: JSON.stringify({ message, mode, ...(mode === "draft_reply" ? { targetPost } : {}) })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Qorvex request failed.");
      setReply(data.reply || "Qorvex returned an empty response.");
      setMessage("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Qorvex is unavailable.");
    } finally { setBusy(false); }
  }

  return <section className="panel page-panel knowledge-panel">
    <div className="panel-heading"><div><BrainCircuit/><h2>Qorvex Intelligence</h2></div><span className="status-pill">Gemini connected</span></div>
    <p className="section-copy">Your personal X strategy and writing assistant. Qorvex uses saved Personal Knowledge and does not publish without your approval.</p>
    <label htmlFor="qorvex-mode">Intelligence mode</label>
    <select id="qorvex-mode" value={mode} onChange={e => setMode(e.target.value)}>
      {modes.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </select>
    {mode === "draft_reply" && <textarea value={targetPost} onChange={e => setTargetPost(e.target.value)} placeholder="Paste the X post you want Qorvex to assess..."/>}
    <textarea value={message} onChange={e => setMessage(e.target.value)} placeholder="What do you want Qorvex to help you with?"/>
    <button className="primary-action compact" onClick={submit} disabled={busy || !message.trim()}>{busy ? "Thinking..." : "Ask Qorvex"}</button>
    {error && <p className="error-line">{error}</p>}
    {reply && <div className="knowledge-list"><div><Sparkles size={16}/><span style={{whiteSpace:"pre-wrap"}}>{reply}</span></div></div>}
  </section>;
}

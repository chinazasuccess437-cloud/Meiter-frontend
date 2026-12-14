import { useEffect, useState } from "react";
import { BrainCircuit, Plus, Trash2, Upload } from "lucide-react";

type Props = { api: string; authToken: string };
type Item = { id: string; category: string; content: string; updatedAt: string };
export default function KnowledgePanel({ api, authToken }: Props) {
  const [items, setItems] = useState<Item[]>([]);
  const [category, setCategory] = useState("experience");
  const [content, setContent] = useState("");
  const [bulk, setBulk] = useState("");
  const [personalProfile, setPersonalProfile] = useState("");
  const [builderGuide, setBuilderGuide] = useState("");
  const [personalVision, setPersonalVision] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function call(path: string, method = "GET", body?: unknown) {
    const r = await fetch(api + path, { method, headers: { Authorization: "Bearer " + authToken, ...(body ? { "Content-Type": "application/json" } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
    const p = await r.json();
    if (!r.ok) throw new Error(p.error || "Request failed.");
    return p;
  }
  async function load() { const p = await call("/api/knowledge"); setItems(p.items || []); }
  useEffect(() => { if (authToken) load().catch(e => setMessage(e.message)); }, [authToken]);
  async function add() {
    setBusy(true); setMessage("");
    try { await call("/api/knowledge", "POST", { category, content }); setContent(""); await load(); setMessage("Knowledge saved to your Meiter account."); }
    catch (e) { setMessage(e instanceof Error ? e.message : "Could not save knowledge."); }
    finally { setBusy(false); }
  }
  function splitKnowledge(category: string, source: string) {\n    const paragraphs = source.split(/\\n\\s*\\n/).map(x => x.trim()).filter(Boolean);\n    const chunks: string[] = []; let current = "";\n    for (const paragraph of paragraphs) {\n      let remaining = paragraph;\n      while (remaining.length > 5800) {\n        if (current) { chunks.push(current); current = ""; }\n        chunks.push(remaining.slice(0, 5800)); remaining = remaining.slice(5800);\n      }\n      if ((current ? current.length + 2 : 0) + remaining.length > 5800) { chunks.push(current); current = remaining; }\n      else current = current ? current + "\\n\\n" + remaining : remaining;\n    }\n    if (current) chunks.push(current);\n    return chunks.map(content => ({ category, content }));\n  }\n  async function importPersonalLibrary() {\n    setBusy(true); setMessage("");\n    try {\n      const items = [\n        ...splitKnowledge("personal_profile", personalProfile),\n        ...splitKnowledge("builder_guide", builderGuide),\n        ...splitKnowledge("personal_vision", personalVision)\n      ];\n      if (!items.length) throw new Error("Paste your profile, Builder’s Guide or Personal Vision first.");\n      if (items.length > 80 || items.reduce((n, x) => n + x.content.length, 0) > 100000) throw new Error("This library is over the current import limit. Import one section at a time.");\n      const p = await call("/api/knowledge/bulk", "POST", { items });\n      setPersonalProfile(""); setBuilderGuide(""); setPersonalVision(""); await load();\n      setMessage("Privately imported " + p.imported + " notes across your selected personal sections.");\n    } catch (e) { setMessage(e instanceof Error ? e.message : "Personal library import failed."); }\n    finally { setBusy(false); }\n  }\n  async function importBulk() {
    setBusy(true); setMessage("");
    try {
      const parsed = JSON.parse(bulk);
      const payload = Array.isArray(parsed) ? parsed : parsed.items;
      const p = await call("/api/knowledge/bulk", "POST", { items: payload });
      setBulk(""); await load(); setMessage("Imported " + p.imported + " knowledge notes.");
    } catch (e) { setMessage(e instanceof Error ? e.message : "Import failed. Check the JSON format."); }
    finally { setBusy(false); }
  }
  async function remove(id: string) {
    try { await call("/api/knowledge/" + encodeURIComponent(id), "DELETE"); await load(); }
    catch (e) { setMessage(e instanceof Error ? e.message : "Could not delete note."); }
  }
  if (!authToken) return <section className="panel page-panel"><div className="empty-state"><BrainCircuit/><h3>Connect with X first</h3><p>Sign in to store your private Personal Knowledge.</p></div></section>;
  return <section className="panel page-panel knowledge-panel">
    <div className="panel-heading"><div><BrainCircuit/><h2>Personal Knowledge Engine</h2></div><span className="status-pill">Private to your account</span></div>
    <p className="section-copy">Save your real experiences, opinions, values, projects, goals and writing preferences. Qorvex retrieves relevant notes when it responds.</p>
    <label>Category<select value={category} onChange={e => setCategory(e.target.value)}><option value="identity">Identity</option><option value="experience">Experience</option><option value="opinion">Opinions</option><option value="values">Values</option><option value="projects">Projects</option><option value="goals">Goals</option><option value="voice">Writing voice</option><option value="preferences">Preferences</option><option value="facts">Verified facts</option></select></label>
    <textarea value={content} onChange={e => setContent(e.target.value)} maxLength={6000} placeholder="Add one real experience, opinion, lesson, project detail or preference..."/>
    <button className="primary-action compact" disabled={busy || content.trim().length < 5} onClick={add}><Plus size={16}/> Save knowledge</button>
    <div className="panel-heading"><div><Upload/><h2>Personal library import</h2></div></div>\n    <p className="muted-note">Keep your three documents separate. Paste each complete document into its matching private section, then import. Text is split into safe-sized notes and stored under your signed-in account.</p>\n    <label>1. Personal profile<textarea value={personalProfile} onChange={e => setPersonalProfile(e.target.value)} placeholder="Paste THIS IS ALL ABOUT ME here..." /></label>\n    <label>2. The 7-Step Builder’s Guide<textarea value={builderGuide} onChange={e => setBuilderGuide(e.target.value)} placeholder="Paste the complete Builder’s Guide here..." /></label>\n    <label>3. Personal Vision & Life Journey<textarea value={personalVision} onChange={e => setPersonalVision(e.target.value)} placeholder="Paste your complete Personal Vision here..." /></label>\n    <button className="primary-action compact" disabled={busy || !(personalProfile.trim() || builderGuide.trim() || personalVision.trim())} onClick={importPersonalLibrary}><Upload size={16}/> Import my personal library</button>\n    <div className="panel-heading"><div><Upload/><h2>Advanced JSON import</h2></div></div>
    <p className="muted-note">Paste JSON containing an array of objects with category and content fields. I can structure your uploaded personal-history file into this format.</p>
    <textarea value={bulk} onChange={e => setBulk(e.target.value)} placeholder={'[{"category":"experience","content":"..."}]'}/>
    <button className="secondary-action compact" disabled={busy || !bulk.trim()} onClick={importBulk}>Import knowledge JSON</button>
    {message && <p>{message}</p>}
    <div className="knowledge-list">{items.map(item => <div key={item.id}><BrainCircuit size={16}/><span><b>{item.category}</b><br/>{item.content}</span><button className="icon-button" onClick={() => remove(item.id)} aria-label="Delete knowledge"><Trash2 size={15}/></button></div>)}</div>
  </section>;
}

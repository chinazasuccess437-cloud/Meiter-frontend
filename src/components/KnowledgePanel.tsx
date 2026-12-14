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
    const r = await fetch(api + path, {
      method,
      headers: { Authorization: "Bearer " + authToken, ...(body ? { "Content-Type": "application/json" } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {})
    });
    const p = await r.json();
    if (!r.ok) throw new Error(p.error || "Request failed.");
    return p;
  }

  async function load() {
    const p = await call("/api/knowledge");
    setItems(p.items || []);
  }

  useEffect(() => {
    if (authToken) load().catch(e => setMessage(e.message));
  }, [authToken]);

  async function add() {
    setBusy(true);
    setMessage("");
    try {
      await call("/api/knowledge", "POST", { category, content });
      setContent("");
      await load();
      setMessage("Knowledge saved to your Meiter account.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Could not save knowledge.");
    } finally {
      setBusy(false);
    }
  }

  function splitKnowledge(noteCategory: string, source: string) {
    const paragraphs = source.split(/\n\s*\n/).map(x => x.trim()).filter(Boolean);
    const chunks: string[] = [];
    let current = "";
    for (const paragraph of paragraphs) {
      let remaining = paragraph;
      while (remaining.length > 5800) {
        if (current) { chunks.push(current); current = ""; }
        chunks.push(remaining.slice(0, 5800));
        remaining = remaining.slice(5800);
      }
      if ((current ? current.length + 2 : 0) + remaining.length > 5800) {
        if (current) chunks.push(current);
        current = remaining;
      } else {
        current = current ? current + "\n\n" + remaining : remaining;
      }
    }
    if (current) chunks.push(current);
    return chunks.map(note => ({ category: noteCategory, content: note }));
  }

  async function importPersonalLibrary() {
    setBusy(true);
    setMessage("");
    try {
      const notes = [
        ...splitKnowledge("personal_profile", personalProfile),
        ...splitKnowledge("builder_guide", builderGuide),
        ...splitKnowledge("personal_vision", personalVision)
      ];
      if (!notes.length) throw new Error("Paste at least one of the three documents first.");
      if (notes.length > 80 || notes.reduce((n, x) => n + x.content.length, 0) > 100000) {
        throw new Error("This library exceeds the current import limit. Import one document at a time.");
      }
      const result = await call("/api/knowledge/bulk", "POST", { items: notes });
      setPersonalProfile("");
      setBuilderGuide("");
      setPersonalVision("");
      await load();
      setMessage("Privately imported " + result.imported + " notes across your personal library.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Personal library import failed.");
    } finally {
      setBusy(false);
    }
  }

  async function importBulk() {
    setBusy(true);
    setMessage("");
    try {
      const parsed = JSON.parse(bulk);
      const payload = Array.isArray(parsed) ? parsed : parsed.items;
      const result = await call("/api/knowledge/bulk", "POST", { items: payload });
      setBulk("");
      await load();
      setMessage("Imported " + result.imported + " knowledge notes.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Import failed. Check the JSON format.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    try {
      await call("/api/knowledge/" + encodeURIComponent(id), "DELETE");
      await load();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Could not delete note.");
    }
  }

  if (!authToken) return <section className="panel page-panel"><div className="empty-state"><BrainCircuit/><h3>Connect with X first</h3><p>Sign in to store your private Personal Knowledge.</p></div></section>;

  return <section className="panel page-panel knowledge-panel">
    <div className="panel-heading"><div><BrainCircuit/><h2>Personal Knowledge Engine</h2></div><span className="status-pill">Private to your account</span></div>
    <p className="section-copy">Save your real experiences, opinions, values, projects, goals and writing preferences. Qorvex retrieves relevant notes when it responds.</p>
    <label>Category
      <select value={category} onChange={e => setCategory(e.target.value)}>
        <option value="identity">Identity</option><option value="experience">Experience</option><option value="opinion">Opinions</option><option value="values">Values</option><option value="projects">Projects</option><option value="goals">Goals</option><option value="voice">Writing voice</option><option value="preferences">Preferences</option><option value="facts">Verified facts</option>
      </select>
    </label>
    <textarea value={content} onChange={e => setContent(e.target.value)} maxLength={6000} placeholder="Add one real experience, opinion, lesson, project detail or preference..."/>
    <button className="primary-action compact" disabled={busy || content.trim().length < 5} onClick={add}><Plus size={16}/> Save knowledge</button>

    <div className="panel-heading"><div><Upload/><h2>Import your personal library</h2></div></div>
    <p className="muted-note">Paste each complete document into its matching private section. Meiter will split it into notes within the backend limits and save it only to your signed-in account.</p>
    <label>1. Personal profile<textarea value={personalProfile} onChange={e => setPersonalProfile(e.target.value)} placeholder="Paste the complete ‘THIS IS ALL ABOUT ME’ document here..."/></label>
    <label>2. The 7-Step Builder’s Guide<textarea value={builderGuide} onChange={e => setBuilderGuide(e.target.value)} placeholder="Paste the complete Builder’s Guide here..."/></label>
    <label>3. Personal Vision & Life Journey<textarea value={personalVision} onChange={e => setPersonalVision(e.target.value)} placeholder="Paste the complete Personal Vision here..."/></label>
    <button className="primary-action compact" disabled={busy || !(personalProfile.trim() || builderGuide.trim() || personalVision.trim())} onClick={importPersonalLibrary}><Upload size={16}/> {busy ? "Importing…" : "Import my personal library"}</button>

    <div className="panel-heading"><div><Upload/><h2>Advanced JSON import</h2></div></div>
    <p className="muted-note">Paste an array of objects with category and content fields.</p>
    <textarea value={bulk} onChange={e => setBulk(e.target.value)} placeholder={'[{"category":"experience","content":"..."}]'}/>
    <button className="secondary-action compact" disabled={busy || !bulk.trim()} onClick={importBulk}>Import knowledge JSON</button>
    {message && <p role="status">{message}</p>}
    <div className="knowledge-list">{items.map(item => <div key={item.id}><BrainCircuit size={16}/><span><b>{item.category}</b><br/>{item.content}</span><button className="icon-button" onClick={() => remove(item.id)} aria-label="Delete knowledge"><Trash2 size={15}/></button></div>)}</div>
  </section>;
}

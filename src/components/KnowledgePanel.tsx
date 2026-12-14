import { useEffect, useRef, useState } from "react";
import { BrainCircuit, Plus, Trash2, Upload, FileText, LockKeyhole } from "lucide-react";

type Props = { api: string; authToken: string };
type Item = { id: string; category: string; content: string; updatedAt: string };

export default function KnowledgePanel({ api, authToken }: Props) {
  const [items, setItems] = useState<Item[]>([]);
  const [category, setCategory] = useState("experience");
  const [content, setContent] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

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
    setBusy(true); setMessage("");
    try {
      await call("/api/knowledge", "POST", { category, content });
      setContent("");
      await load();
      setMessage("Saved to your private Meiter knowledge.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Could not save this note.");
    } finally { setBusy(false); }
  }

  function splitIntoNotes(source: string) {
    const paragraphs = source.split(/\\n\\s*\\n/).map(x => x.trim()).filter(Boolean);
    const notes: { category: string; content: string }[] = [];
    let current = "";
    for (const paragraph of paragraphs) {
      let remaining = paragraph;
      while (remaining.length > 5800) {
        if (current) { notes.push({ category: "imported_document", content: current }); current = ""; }
        notes.push({ category: "imported_document", content: remaining.slice(0, 5800) });
        remaining = remaining.slice(5800);
      }
      if ((current ? current.length + 2 : 0) + remaining.length > 5800) {
        if (current) notes.push({ category: "imported_document", content: current });
        current = remaining;
      } else current = current ? current + "\\n\\n" + remaining : remaining;
    }
    if (current) notes.push({ category: "imported_document", content: current });
    return notes;
  }

  async function importFile() {
    if (!selectedFile) return;
    setBusy(true); setMessage("");
    try {
      if (selectedFile.size > 100000) throw new Error("This file is over the 100 KB import limit. Please split it into smaller files.");
      const text = await selectedFile.text();
      if (!text.trim()) throw new Error("This file appears to be empty or unreadable.");
      const notes = splitIntoNotes(text);
      if (!notes.length || notes.length > 80) throw new Error("This file is too large to import in one batch.");
      const result = await call("/api/knowledge/bulk", "POST", { items: notes });
      setSelectedFile(null);
      if (fileRef.current) fileRef.current.value = "";
      await load();
      setMessage("Imported " + result.imported + " knowledge notes from " + selectedFile.name + ".");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Could not import this file.");
    } finally { setBusy(false); }
  }

  async function remove(id: string) {
    try { await call("/api/knowledge/" + encodeURIComponent(id), "DELETE"); await load(); }
    catch (e) { setMessage(e instanceof Error ? e.message : "Could not delete this note."); }
  }

  if (!authToken) return <section className="panel page-panel"><div className="empty-state"><BrainCircuit/><h3>Connect your X account</h3><p>Sign in to save your private knowledge and make it available to Qorvex.</p></div></section>;

  return <section className="panel page-panel knowledge-panel">
    <div className="panel-heading"><div><BrainCircuit/><h2>Your Knowledge</h2></div><span className="status-pill"><LockKeyhole size={13}/> Private</span></div>
    <p className="section-copy">Give Qorvex useful context about your experience, projects, goals and writing preferences. Your saved notes stay in your Meiter account.</p>

    <div className="knowledge-entry">
      <h3>Add a knowledge note</h3>
      <label>What is this about?
        <select value={category} onChange={e => setCategory(e.target.value)}>
          <option value="identity">About me</option><option value="experience">Experience</option><option value="opinion">Opinions</option><option value="values">Values</option><option value="projects">Projects</option><option value="goals">Goals</option><option value="voice">Writing style</option><option value="preferences">Preferences</option><option value="facts">Important facts</option>
        </select>
      </label>
      <textarea value={content} onChange={e => setContent(e.target.value)} maxLength={6000} placeholder="Write something you want Qorvex to remember..."/>
      <button className="primary-action compact" disabled={busy || content.trim().length < 5} onClick={add}><Plus size={16}/> {busy ? "Saving…" : "Save note"}</button>
    </div>

    <div className="knowledge-import">
      <div className="panel-heading"><div><Upload/><h2>Import a document</h2></div></div>
      <p className="muted-note">Choose a .txt or .md file. Meiter will read it, split it into smaller notes and save them to your private knowledge library. No JSON formatting needed.</p>
      <label className="file-upload-card">
        <FileText size={22}/>
        <span><b>{selectedFile ? selectedFile.name : "Choose a document"}</b><small>{selectedFile ? Math.ceil(selectedFile.size / 1024) + " KB selected" : "TXT or Markdown · Up to 100 KB"}</small></span>
        <input ref={fileRef} type="file" accept=".txt,.md,.markdown,text/plain,text/markdown" onChange={e => setSelectedFile(e.target.files?.[0] || null)}/>
      </label>
      <button className="primary-action compact" disabled={busy || !selectedFile} onClick={importFile}><Upload size={16}/> {busy ? "Importing…" : "Import document"}</button>
    </div>

    {message && <p role="status" className="knowledge-message">{message}</p>}
    <div className="panel-heading"><div><BrainCircuit/><h2>Saved knowledge</h2></div><span className="muted-note">{items.length} notes</span></div>
    {items.length ? <div className="knowledge-list">{items.map(item => <div key={item.id}><BrainCircuit size={16}/><span><b>{item.category.replace(/_/g, " ")}</b><br/>{item.content}</span><button className="icon-button" onClick={() => remove(item.id)} aria-label="Delete knowledge"><Trash2 size={15}/></button></div>)}</div> : <div className="empty-state"><FileText/><h3>Your library is empty</h3><p>Add a note or import a document to get started.</p></div>}
  </section>;
}

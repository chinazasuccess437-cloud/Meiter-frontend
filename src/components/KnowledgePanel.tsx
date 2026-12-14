import { useEffect, useRef, useState } from "react";
import { BrainCircuit, Plus, Trash2, Upload, FileText, LockKeyhole } from "lucide-react";

type Props = { api: string; authToken: string };
type Item = { id: string; category: string; content: string; updatedAt: string };

export default function KnowledgePanel({ api, authToken }: Props) {
  const [items, setItems] = useState<Item[]>([]);
  const [category, setCategory] = useState("experience");
  const [content, setContent] = useState("");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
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
    const paragraphs = source.split(/\n\s*\n/).map(x => x.trim()).filter(Boolean);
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
      } else current = current ? current + "\n\n" + remaining : remaining;
    }
    if (current) notes.push({ category: "imported_document", content: current });
    return notes;
  }

  async function importFiles() {
    if (!selectedFiles.length) return;
    setBusy(true); setMessage("");
    try {
      if (selectedFiles.length > 4) throw new Error("Choose no more than four files.");
      if (selectedFiles.some(file => file.size > 100000)) throw new Error("Each file must be 100 KB or smaller.");
      const form = new FormData();
      selectedFiles.forEach(file => form.append("files", file));
      const response = await fetch(api + "/api/knowledge/upload", {
        method: "POST",
        headers: { Authorization: "Bearer " + authToken },
        body: form
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not import these documents.");
      const names = selectedFiles.map(file => file.name).join(", ");
      setSelectedFiles([]);
      if (fileRef.current) fileRef.current.value = "";
      await load();
      setMessage("Imported " + result.imported + " knowledge notes from " + result.files + " file(s): " + names + ".");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Could not import these files.");
    } finally { setBusy(false); }
  }

  async function remove(id: string) {
    try { await call("/api/knowledge/" + encodeURIComponent(id), "DELETE"); await load(); }
    catch (e) { setMessage(e instanceof Error ? e.message : "Could not delete this note."); }
  }

  if (!authToken) return <section className="panel page-panel"><div className="empty-state"><BrainCircuit/><h3>Connect your X account</h3><p>Sign in to save your private knowledge and make it available to Qorvex.</p></div></section>;

  return <section className="panel page-panel knowledge-panel">
    <div className="panel-heading"><div><BrainCircuit/><h2>Your Knowledge</h2></div><span className="status-pill"><LockKeyhole size={13}/> Private</span></div>
    <p className="section-copy">Build a private knowledge library for Qorvex using information you choose to add. Each account has its own separate library.</p>

    <div className="knowledge-entry">
      <h3>Add a knowledge note</h3>
      <label>Choose a category
        <select value={category} onChange={e => setCategory(e.target.value)}>
          <option value="personal_context">Personal context</option><option value="experience">Experience</option><option value="opinion">Opinions</option><option value="values">Values</option><option value="projects">Projects</option><option value="goals">Goals</option><option value="voice">Writing style</option><option value="preferences">Preferences</option><option value="facts">Important facts</option>
        </select>
      </label>
      <textarea value={content} onChange={e => setContent(e.target.value)} maxLength={6000} placeholder="Write something you want Qorvex to remember..."/>
      <button className="primary-action compact" disabled={busy || content.trim().length < 5} onClick={add}><Plus size={16}/> {busy ? "Saving…" : "Save note"}</button>
    </div>

    <div className="knowledge-import">
      <div className="panel-heading"><div><Upload/><h2>Import a document</h2></div></div>
      <p className="muted-note">Choose up to four PDF, TXT or Markdown files. Meiter extracts readable text and saves it to your private knowledge library. Each file can be up to 100 KB. Scanned PDFs without selectable text are not supported yet.</p>
      <label className="file-upload-card">
        <FileText size={22}/>
        <span><b>{selectedFiles.length ? selectedFiles.map(file => file.name).join(", ") : "Choose up to four documents"}</b><small>{selectedFiles.length ? selectedFiles.length + " file(s) selected · " + Math.ceil(selectedFiles.reduce((sum, file) => sum + file.size, 0) / 1024) + " KB total" : "PDF, TXT or Markdown · Up to 4 files · 100 KB each"}</small></span>
        <input ref={fileRef} type="file" accept=".pdf,.txt,.md,.markdown,application/pdf,text/plain,text/markdown" multiple onChange={e => setSelectedFiles(Array.from(e.target.files || []).slice(0, 4))}/>
      </label>
      <button className="primary-action compact" disabled={busy || !selectedFiles.length} onClick={importFiles}><Upload size={16}/> {busy ? "Importing…" : "Import files"}</button>
    </div>

    {message && <p role="status" className="knowledge-message">{message}</p>}
    <div className="panel-heading"><div><BrainCircuit/><h2>Saved knowledge</h2></div><span className="muted-note">{items.length} notes</span></div>
    {items.length ? <div className="knowledge-list">{items.map(item => <div key={item.id}><BrainCircuit size={16}/><span><b>{item.category.replace(/_/g, " ")}</b><br/>{item.content}</span><button className="icon-button" onClick={() => remove(item.id)} aria-label="Delete knowledge"><Trash2 size={15}/></button></div>)}</div> : <div className="empty-state"><FileText/><h3>Your library is empty</h3><p>Add a note or import a document to get started.</p></div>}
  </section>;
}

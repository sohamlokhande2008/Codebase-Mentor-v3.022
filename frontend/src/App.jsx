import { useState } from "react";
import ReactFlow, { Background, Controls } from "reactflow";
import "reactflow/dist/style.css";

const API = "http://localhost:8000";
const j = async (r) => { if (!r.ok) throw new Error((await r.json()).detail || "Request failed"); return r.json(); };

function Citation({ c }) {
  return (<div className="card"><b>{c.path}</b> <span className="muted">lines {c.start}-{c.end}{c.symbol && ` · ${c.symbol}`}</span>
    <pre>{c.text}</pre></div>);
}

export default function App() {
  const [tab, setTab] = useState("home");
  const [rid, setRid] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [url, setUrl] = useState("");
  const [ov, setOv] = useState(null);
  const [graph, setGraph] = useState(null);
  const [file, setFile] = useState(null);
  const [q, setQ] = useState("");
  const [ans, setAns] = useState(null);
  const [level, setLevel] = useState("beginner");
  const [steps, setSteps] = useState(null);

  const run = async (fn) => { setBusy(true); setErr(""); try { await fn(); } catch (e) { setErr(e.message); } setBusy(false); };

  const load = async (id) => {
    setRid(id); setAns(null); setSteps(null); setFile(null);
    setOv(await j(await fetch(`${API}/repos/${id}/overview`)));
    setGraph(await j(await fetch(`${API}/repos/${id}/graph`)));
    setTab("overview");
  };
  const upload = (f) => run(async () => {
    const fd = new FormData(); fd.append("file", f);
    await load((await j(await fetch(`${API}/repos`, { method: "POST", body: fd }))).id);
  });
  const clone = () => run(async () => {
    const r = await j(await fetch(`${API}/repos/github`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url }) }));
    await load(r.id);
  });
  const ask = () => run(async () => setAns(await j(await fetch(`${API}/repos/${rid}/ask`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question: q }) }))));
  const onboard = (lv) => run(async () => { setLevel(lv); setSteps(await j(await fetch(`${API}/repos/${rid}/onboarding?level=${lv}`))); });
  const open = (path) => run(async () => setFile(await j(await fetch(`${API}/repos/${rid}/file?path=${encodeURIComponent(path)}`))));

  const nodes = graph?.nodes.map((n, i) => ({ id: n.id, position: { x: (i % 4) * 230, y: Math.floor(i / 4) * 90 },
    data: { label: n.id.split("/").slice(-2).join("/") },
    style: { background: n.entry ? "#4f6df5" : "#1a1e2b", color: "#e6e8ee", border: "1px solid #2a2f3d", fontSize: 12, width: 200 } }));
  const edges = graph?.edges.map((e, i) => ({ id: "e" + i, source: e.source, target: e.target, animated: true }));

  return (
    <div className="wrap">
      <h2>Codebase Mentor</h2>
      <nav>{["home", "overview", "mentor", "onboarding"].map((t) => (
        <button key={t} className={tab === t ? "on" : ""} disabled={t !== "home" && !rid}
          onClick={() => { setTab(t); if (t === "onboarding" && !steps) onboard(level); }}>{t}</button>))}</nav>
      {busy && <p className="muted">Working…</p>}
      {err && <p className="bad">{err}</p>}

      {tab === "home" && (<div className="card">
        <p>Upload a ZIP of a Python/JS/TS project, or paste a GitHub URL.</p>
        <input type="file" accept=".zip" onChange={(e) => e.target.files[0] && upload(e.target.files[0])} />
        <p><input style={{ width: "70%" }} placeholder="https://github.com/owner/repo" value={url} onChange={(e) => setUrl(e.target.value)} />{" "}
          <button onClick={clone}>Analyze</button></p></div>)}

      {tab === "overview" && ov && (<>
        <div className="card"><b>{ov.name}</b> <span className="muted">{ov.files} files · {Object.entries(ov.languages).map(([l, n]) => `${l} ${n} lines`).join(", ")}</span>
          <p className="muted">Entry points: {ov.entry_points.join(", ") || "none detected"}</p>
          {ov.readme_excerpt && <pre>{ov.readme_excerpt}</pre>}</div>
        <div style={{ height: 380 }} className="card"><ReactFlow nodes={nodes} edges={edges} fitView onNodeClick={(_, n) => open(n.id)}><Background /><Controls /></ReactFlow></div>
        <p className="muted">Click a module to view its source. Blue = entry point.</p>
        {file && <div className="card"><b>{file.path}</b><pre>{file.text}</pre></div>}</>)}

      {tab === "mentor" && (<>
        <input style={{ width: "75%" }} placeholder="Where is authentication handled?" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && ask()} />{" "}
        <button onClick={ask}>Ask</button>
        {ans && (<><div className="card" style={{ whiteSpace: "pre-wrap" }}>
          {!ans.sufficient_evidence && <b className="bad">Insufficient evidence. </b>}{ans.answer}</div>
          {ans.citations.map((c, i) => <Citation key={i} c={c} />)}</>)}</>)}

      {tab === "onboarding" && (<>
        {["beginner", "experienced"].map((l) => <button key={l} className={level === l ? "on" : ""} onClick={() => onboard(l)}>{l}</button>)}
        {steps?.steps.map((s, i) => (<div className="card" key={s.path}><b>{i + 1}. {s.path}</b>
          <p>{s.why}</p><p className="muted">Symbols: {s.symbols.join(", ") || "none"}</p>
          {s.depends_on.length > 0 && <p className="muted">Depends on: {s.depends_on.join(", ")}</p>}</div>))}</>)}
    </div>
  );
}

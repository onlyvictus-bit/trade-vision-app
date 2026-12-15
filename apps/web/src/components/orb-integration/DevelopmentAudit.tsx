import { useEffect, useMemo, useState, type CSSProperties } from "react";
import {
  aggregateCounts, calculateFeatureStatus, childrenFor, fetchRegistry, matchesRegistryQuery,
  parentRows, registryMarkdown, safePreference, setSafePreference,
  type AuditMode, type RegistryDocument, type RegistryFeature, type StatusColor,
} from "./registry";

export type { AuditMode } from "./registry";

export interface AuditProps {
  mode: AuditMode;
  /** Optional for tests or a caller that already loaded the DEV registry. */
  registry?: RegistryDocument;
  panelId?: string;
  onNavigate?: (id: string) => void;
}

const COLORS: Record<StatusColor, string> = { red: "#b91c1c", amber: "#b45309", blue: "#0369a1", green: "#047857", grey: "#64748b" };
const card: CSSProperties = { border: "1px solid #334155", borderRadius: 8, padding: 12, background: "#0f172a", color: "#e2e8f0" };
const button: CSSProperties = { border: "1px solid #475569", borderRadius: 5, padding: "5px 8px", background: "#1e293b", color: "#e2e8f0", cursor: "pointer" };

function download(filename: string, text: string, type: string): void {
  const anchor = document.createElement("a");
  anchor.href = URL.createObjectURL(new Blob([text], { type })); anchor.download = filename; anchor.click(); URL.revokeObjectURL(anchor.href);
}

function copyText(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text);
  return Promise.reject(new Error("Clipboard permission unavailable."));
}

function Status({ color, label }: { color: StatusColor; label: string }) {
  return <span style={{ background: COLORS[color], color: "white", borderRadius: 99, padding: "2px 7px", fontSize: 12, whiteSpace: "nowrap" }}>{label}</span>;
}

function RegistryUnavailable({ error }: { error?: string }) {
  return <section style={card} role="status"><b>Development registry unavailable</b><p>The Trading Desk remains usable. Audit data is DEV-only and was not loaded.</p>{error && <pre style={{ whiteSpace: "pre-wrap" }}>{error}</pre>}</section>;
}

function useRegistry(provided?: RegistryDocument) {
  const [registry, setRegistry] = useState<RegistryDocument | undefined>(provided);
  const [error, setError] = useState<string>();
  useEffect(() => {
    if (provided) { setRegistry(provided); return; }
    let active = true;
    fetchRegistry().then((value) => active && setRegistry(value)).catch((reason: unknown) => active && setError(reason instanceof Error ? reason.message : "Registry request failed."));
    return () => { active = false; };
  }, [provided]);
  return { registry, error };
}

function SourceIndex({registry}:{registry:RegistryDocument}){
 const [q,set]=useState(""),[page,go]=useState(0);
 const all=registry.source_index??[];
 const matches=all.filter(o=>Object.values(o).join(" ").toLowerCase().includes(q.trim().toLowerCase()));
 return <details style={card}><summary>Source index · {all.length} occurrences</summary>
 <p>Each entry marks a control, displayed value or attribute in the source. Its business behavior remains unverified here. Use the function records for test results.</p>
 <input aria-label="Search source index" placeholder="Path, function, element or ID" value={q} onChange={e=>{set(e.target.value);go(0)}}/>
 <p>{matches.length} matches · page {page+1}</p>
 <button disabled={!page} onClick={()=>go(page-1)}>Previous</button><button disabled={(page+1)*25>=matches.length} onClick={()=>go(page+1)}>Next 25</button>
 {matches.slice(page*25,page*25+25).map(o=><p key={o.occurrence_id}><b>{o.panel_ids.join(" / ")||"Shared or unmapped"} · {o.element} {o.field_or_event}</b><br/>{o.relative_path} · line {o.line} · {o.function_name}<br/><small>{o.kind} · {o.occurrence_id} · Unverified source occurrence</small></p>)}</details>
}

export function Dashboard({ mode, registry: provided, onNavigate }: AuditProps) {
  const { registry, error } = useRegistry(provided);
  const [query, setQuery] = useState("");
  const [dimension,by]=useState("connection_status");
  const [criterion,filterBy]=useState("");
  const [filter, setFilter] = useState<StatusColor | "all">(safePreference<StatusColor | "all">("tv.orb.audit.filter", "all"));
  const [copied, setCopied] = useState(false);
  useEffect(() => setSafePreference("tv.orb.audit.filter", filter), [filter]);
  if (!registry) return <RegistryUnavailable error={error} />;
  const counts = aggregateCounts(registry);
  const leavesOnly=registry.features.filter(r=>r.parent_id);
  const leafCounts=leavesOnly.reduce((a,r)=>{const c=calculateFeatureStatus(r).color;a[c]++;return a},{red:0,amber:0,blue:0,grey:0,green:0});
  const required=leavesOnly.length-leafCounts.blue;
  const rows = parentRows(registry).filter((row) => {
    const status = calculateFeatureStatus(row, childrenFor(registry, row.feature_id));
    const leaves = childrenFor(registry, row.feature_id);
    const matchDimension=!criterion||leaves.some(f=>String(f[dimension])===criterion);
    return matchDimension && (filter === "all" || status.color === filter || leaves.some((leaf) => calculateFeatureStatus(leaf).color === filter)) &&
      (matchesRegistryQuery(row, query) || leaves.some((leaf) => matchesRegistryQuery(leaf, query)));
  });
  const exportJson = () => download("orb-feature-registry.json", JSON.stringify(registry, null, 2), "application/json");
  const exportCsv = () => {
    const fields=["feature_id","feature_name","overall_status","connection_status","verification_status","backend_status","frontend_path","api_route","blocker","next_action"];
    const rows=registry.features.map(row=>fields.map(k=>'"'+String(row[k]??"").replaceAll('"','""')+'"').join(","));
    download("orb-features.csv",[fields.join(","),...rows].join("\r\n"),"text/csv");
  };
  const exportMd = () => download("orb-feature-audit.md", registryMarkdown(registry), "text/markdown");
  const copyTask = async () => {
    const task = `Review ORB feature registry (no live trading). Mode: ${mode}. Scope: ${registry.scope}. Preserve independent frontend/backend/connection/verification/data/capability state. Required audit fields: feature ID, purpose, frontend path/symbol/event, API method/route/client function, request/response fields, backend path/symbol/engine, source/freshness, permissions, dependencies/hashes, acceptance criteria, verification evidence, blocker, next action, risk, status reason. Unknown/disconnected rows must remain explicit. Current status counts: ${JSON.stringify(counts)}.`;
    try { await copyText(task); setCopied(true); window.setTimeout(() => setCopied(false), 2000); } catch { window.prompt("Copy this AI task:", task); }
  };
  return <section style={{ display: "grid", gap: 12 }} aria-label="ORB development audit">
    <div style={card}><b>ORB Development / Audit</b>
      {registry.checkpoint&&<details><summary>Connection review · {String(registry.checkpoint.investigated)} original unknowns investigated</summary>
       <p>{String(registry.checkpoint.routes)} · {String(registry.checkpoint.tests)}</p>
       <p>Recorded on {String(registry.checkpoint.branch)} · {String(registry.checkpoint.revision)}. Counts cover this ORB inventory.</p>
       <p>{leavesOnly.filter(x=>x.connection_status==="LOCAL_UI").length} local interface functions · {leavesOnly.filter(x=>x.backend_status==="MISSING").length} missing backend capabilities</p>
       </details>}
      <p>Green verified · Amber partial · Red disconnected or broken · Grey unknown · Blue restricted</p><p style={{ margin: "6px 0" }}>{required} in-scope functions · {leafCounts.green} verified · {leafCounts.amber} partial · {leafCounts.red} disconnected or failed · {leafCounts.grey} unknown · {leafCounts.blue} restricted separately. {leavesOnly.filter(r=>r.last_verified_at).length} functions have retained observations. Panel counts below are separate.</p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>{(["red", "amber", "blue", "grey", "green"] as StatusColor[]).map((color) => <button key={color} onClick={() => setFilter(filter === color ? "all" : color)} style={button}><Status color={color} label={`${color}: ${counts[color]}`} /></button>)}<button style={button} onClick={exportJson}>Export JSON</button><button style={button} onClick={exportCsv}>Export CSV</button><button style={button} onClick={exportMd}>Export MD</button><button style={button} onClick={copyTask}>{copied ? "Copied" : "Copy AI task"}</button></div>
    </div>
    <div className="od-tool"><select aria-label="Filter dimension" value={dimension} onChange={e=>{by(e.target.value);filterBy("")}}>
    {["connection_status","verification_status","backend_status","frontend_status","data_status","capability_status","queue","risk_level"].map(d=><option key={d} value={d}>{d.replaceAll("_"," ")}</option>)}</select>
    <select aria-label="Filter value" value={criterion} onChange={e=>filterBy(e.target.value)}><option value="">All</option>{[...new Set(leavesOnly.map(r=>String(r[dimension])))].sort().map(v=><option key={v}>{v}</option>)}</select>
    <button onClick={()=>{setQuery("");filterBy("");setFilter("all")}}>Clear filters</button></div>
    <SourceIndex registry={registry}/>
    <input aria-label="Search ORB audit" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search ID, purpose, blocker, route or path" style={{ padding: 8, borderRadius: 5, border: "1px solid #475569", background: "#020617", color: "#e2e8f0" }} />
    <div style={{ display: "grid", gap: 8 }}>{rows.map((row) => { const leaves = childrenFor(registry, row.feature_id); const status = calculateFeatureStatus(row, leaves); return <article key={row.feature_id} style={card}><div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}><b>{row.feature_id} · {row.feature_name}</b><Status color={status.color} label={status.label} /><button style={button} onClick={() => onNavigate?.(row.feature_id)}>Detail</button></div><p>{row.purpose}</p><small>{String(row.completed_work)} {row.connection_status}</small><br/><small><b>Blocker:</b> {row.blocker}</small><details><summary>Nested controls ({leaves.length}) · {Object.entries(leaves.reduce<Record<string,number>>((a,l)=>{const key=calculateFeatureStatus(l).color;a[key]=(a[key]??0)+1;return a},{})).map(([k,n])=>n+" "+k).join(" · ")}</summary><ul>{leaves.map((leaf) => { const leafStatus = calculateFeatureStatus(leaf); if((criterion&&String(leaf[dimension])!==criterion)||(filter!=="all"&&leafStatus.color!==filter))return null; return <li key={leaf.feature_id}><button style={{ ...button, marginRight: 6 }} onClick={() => onNavigate?.(leaf.feature_id)}>{leaf.feature_id}</button>{leaf.feature_name} <Status color={leafStatus.color} label={leafStatus.label} /></li>; })}</ul></details></article>; })}</div>
  </section>;
}

export function FeatureAudit({ panelId, mode, registry: provided, onNavigate }: AuditProps) {
  const { registry, error } = useRegistry(provided);
  const [copied, setCopied] = useState(false);
  const [technical, setTechnical] = useState(mode==="audit");
  const [manual,showManual]=useState("");
  const feature = useMemo(() => registry?.features.find((row) => row.feature_id === panelId), [registry, panelId]);
  if (!registry) return <RegistryUnavailable error={error} />;
  if (!feature) return <section style={card}><b>Panel not found</b><p>{panelId ?? "No panel ID"} is not in this registry.</p><button style={button} onClick={() => onNavigate?.("audit")}>Back to audit</button></section>;
  const root = feature.parent_id ? registry.features.find((row) => row.feature_id === feature.parent_id) ?? feature : feature;
  const leaves = childrenFor(registry, root.feature_id); const status = calculateFeatureStatus(root, leaves);
  const selectedStatus = calculateFeatureStatus(feature, feature.parent_id ? [] : leaves);
  const details: Array<[string, string]> = [["Backend state", feature.backend_status],["Frontend state",feature.frontend_status],["Data",String(feature.data_status)],["Capability",String(feature.capability_status)],["Remaining",String(feature.missing_work)],["Blocker",feature.blocker],["Frontend", `${feature.frontend_path} :: ${feature.frontend_symbol}`], ["Client route", `${feature.http_method} ${feature.api_route} :: ${feature.api_client_function}`], ["Backend", `${feature.backend_path} :: ${feature.backend_symbol}`], ["Connection", feature.connection_status], ["Verification", `${feature.verification_status} — ${feature.runtime_observation}`], ["Next action", feature.next_action]];
  const copy = async () => {
    const value = ["Trade Vision · https://github.com/onlyvictus-bit/trade-vision-app",
      "Verify the source and dependency hashes first. Inspect only the affected dependencies. Do not restart the full audit or rebuild working functions.",
      "Complete only this approved task, test the listed conditions and update the authoritative registry and recovery checkpoint.",
      "Keep original designs, overview, legacy evidence and unrelated work untouched. No live trades, external AI, deployment, installs, commits, migrations or shared writes.",
      "Checkpoint docs/fable/ORB_INTEGRATION_RECOVERY.md",
      JSON.stringify({mode,selected_feature:feature,child_ids:feature.parent_id?[]:leaves.map(r=>r.feature_id)},null,2)].join("\n");
    try { await copyText(value); setCopied(true); window.setTimeout(() => setCopied(false), 2000); } catch { showManual(value); }
  };
  return <section style={{ display: "grid", gap: 12 }} aria-label={`${root.feature_id} feature audit`}>
    <div style={card}><div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}><div><b>{feature.feature_id} · {feature.feature_name}</b><p>{feature.purpose}</p>{feature.parent_id && <small>Parent panel: {root.feature_id} · {root.feature_name}</small>}</div><Status color={selectedStatus.color} label={selectedStatus.label} /></div><p><b>Reason:</b> {selectedStatus.reason}</p><button style={button} onClick={copy}>{copied ? "Copied" : "Copy AI task data"}</button> <button style={button} onClick={() => onNavigate?.("audit")}>All panels</button></div>
    {manual&&<label>Copy manually<textarea aria-label="Copy manually" rows={8} readOnly value={manual} onFocus={e=>e.target.select()}/></label>}
    <div style={card}><b>Contract and evidence</b>{details.map(([name, value]) => <p key={name}><small>{name}</small><br />{value || "Unknown"}</p>)}<p><small>Tests</small><br />{feature.test_results}</p></div>
    <div style={card}><b>Nested controls / responsibilities ({leaves.length})</b><ul>{leaves.map((leaf) => <li key={leaf.feature_id}><button style={{ ...button, marginRight: 6 }} onClick={() => onNavigate?.(leaf.feature_id)}>{leaf.feature_id}</button>{leaf.feature_name} <Status {...calculateFeatureStatus(leaf)}/> <small>({leaf.inventory_kind ?? "unknown"})</small></li>)}</ul></div>
    {mode !== "trading" && <div style={card}><button style={button} onClick={() => setTechnical(!technical)}>{technical ? "Hide" : "Show"} technical evidence</button>{technical && <><b> Dependency fingerprints</b><pre style={{ overflow: "auto", whiteSpace: "pre-wrap" }}>{JSON.stringify(feature, null, 2)}</pre><p>Hash change means only this row and dependent acceptance evidence need re-checking; it does not prove all repository behavior.</p></>}</div>}
  </section>;
}

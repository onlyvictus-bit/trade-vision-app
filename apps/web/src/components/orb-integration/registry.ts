/** Shared, evidence-led status calculations for the ORB development/audit UI.
 * The registry itself remains the JSON document served by the DEV-only caller;
 * this module never treats a prototype fixture as an observed connection. */

export type AuditMode = "trading" | "development" | "audit";
export type StatusColor = "red" | "amber" | "blue" | "green" | "grey";

export interface RegistryFeature {
  feature_id: string;
  parent_id: string | null;
  feature_name: string;
  purpose: string;
  frontend_status: string;
  backend_status: string;
  data_status: string;
  capability_status: string;
  connection_status: string;
  verification_status: string;
  overall_status: string;
  status_reason: string;
  blocker: string;
  blocker_category: string;
  next_action: string;
  risk_level: string;
  api_route: string;
  http_method: string;
  api_client_path: string;
  api_client_function: string;
  backend_path: string;
  backend_symbol: string;
  frontend_path: string;
  frontend_symbol: string;
  dependency_paths: string[];
  dependency_hashes: Record<string, string>;
  acceptance_criteria: string[];
  evidence_paths: string[];
  test_results: string;
  runtime_observation: string;
  inventory_kind?: string;
  [key: string]: unknown;
}

export interface RegistryDocument {
  checkpoint?: Record<string,unknown>;
  schema_version: string;
  generated_at: string;
  scope: string;
  limits: string[];
  features: RegistryFeature[];
  source_index?: {occurrence_id:string, relative_path:string, function_name:string,panel_ids:string[],line:number,element:string,field_or_event:string,kind:string}[];
}

/** A narrow overlay created after an observed check. It may only replace
 * evidence-facing fields; it never invents a new feature or silently changes
 * its source/contract mapping. */
export interface RuntimeEvidenceOverlay {
  observations: Array<Pick<RegistryFeature, "feature_id"> & Partial<Pick<RegistryFeature,
    "connection_status" | "verification_status" | "overall_status" | "status_reason" |
    "test_results" | "runtime_observation" | "evidence_paths" | "last_verified_at">>>;
}

export interface CalculatedStatus {
  color: StatusColor;
  label: string;
  reason: string;
}

const PRIORITY: Record<StatusColor, number> = { red: 5, amber: 4, blue: 1, grey: 3, green: 1 };

/** Deterministic leaf-first status. Parent values are always derived below. */
export function calculateFeatureStatus(feature: RegistryFeature, children: RegistryFeature[] = []): CalculatedStatus {
  if (children.length) {
    const all = children.map((child) => calculateFeatureStatus(child));
    const required=all.filter(c=>c.color!=="blue");
    const calculated=required.length?required:all;
    const highest = calculated.reduce((chosen, item) => PRIORITY[item.color] > PRIORITY[chosen.color] ? item : chosen, calculated[0]);
    return { color: highest.color, label: `Aggregate: ${highest.label}`, reason: `Derived from ${children.length} leaf record(s); no manually entered parent color.` };
  }
  const connection = feature.connection_status.toUpperCase();
  const verification = feature.verification_status.toUpperCase();
  const declared = feature.overall_status.toUpperCase();
  if (verification==="FAILED") return {color:"red",label:"Broken",reason:feature.status_reason};
  if (connection === "NOT_CONNECTED" || declared === "RED") return { color: "red", label: "Disconnected", reason: feature.status_reason };
  if (connection.includes("RESTRICT") || declared==="BLUE") return { color: "blue", label: "Restricted", reason: feature.status_reason };
  if (verification === "VERIFIED" && connection === "CONNECTED" && !!feature.last_verified_at && feature.evidence_paths.length>0 && feature.test_results==="PASS" && Object.keys(feature.dependency_hashes).length>0 && !Object.values(feature.dependency_hashes).includes("MISSING")) return { color: "green", label: "Verified", reason: feature.status_reason };
  if (verification === "PARTIAL" || declared === "AMBER") return { color: "amber", label: "Partial", reason: feature.status_reason };
  return { color: "grey", label: "Unknown", reason: feature.status_reason };
}

export function parentRows(registry: RegistryDocument): RegistryFeature[] {
  return registry.features.filter((feature) => feature.parent_id === null);
}

export function childrenFor(registry: RegistryDocument, id: string): RegistryFeature[] {
  return registry.features.filter((feature) => feature.parent_id === id);
}

export function aggregateCounts(registry: RegistryDocument): Record<StatusColor, number> {
  const counts: Record<StatusColor, number> = { red: 0, amber: 0, blue: 0, green: 0, grey: 0 };
  parentRows(registry).forEach((feature) => counts[calculateFeatureStatus(feature, childrenFor(registry, feature.feature_id)).color] += 1);
  return counts;
}

export function matchesRegistryQuery(feature: RegistryFeature, query: string): boolean {
  const haystack = [feature.feature_id, feature.feature_name, feature.purpose, feature.blocker, feature.next_action, feature.api_route, feature.frontend_path, feature.backend_path].join(" ").toLowerCase();
  return haystack.includes(query.trim().toLowerCase());
}

export async function fetchRegistry(url = "/orb-feature-registry.json"): Promise<RegistryDocument> {
  const response = await fetch(url, { headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error(`Registry unavailable (${response.status}).`);
  const document = await response.json() as RegistryDocument;
  if (!Array.isArray(document.features)) throw new Error("Registry format is invalid: features is missing.");
  return document;
}

export function mergeRuntimeEvidence(registry: RegistryDocument, overlay?: RuntimeEvidenceOverlay): RegistryDocument {
  if (!overlay?.observations?.length) return registry;
  const byId = new Map(overlay.observations.map((row) => [row.feature_id, row]));
  return { ...registry, features: registry.features.map((row) => {
    const evidence = byId.get(row.feature_id);
    if (!evidence) return row;
    const { feature_id: _ignored, ...permitted } = evidence;
    return { ...row, ...permitted };
  }) };
}

export function registryMarkdown(registry: RegistryDocument): string {
  const rows = parentRows(registry);
  const lines = ["# ORB feature audit", "", `Generated registry: ${registry.generated_at}`, "", "| ID | Feature | Status | Blocker |", "| --- | --- | --- | --- |"];
  rows.forEach((row) => {
    const status = calculateFeatureStatus(row, childrenFor(registry, row.feature_id));
    lines.push(`| ${row.feature_id} | ${row.feature_name} | ${status.label} | ${row.blocker.replaceAll("|", "\\|")} |`);
  });
  for (const flow of registry.features.filter(f=>f.feature_id.startsWith("D03.OF"))) {
    lines.push(`| ${flow.feature_id} | ${flow.feature_name} | ${flow.connection_status} | ${flow.blocker} |`);
  }
  return `${lines.join("\n")}\n`;
}

export function safePreference<T>(key: string, fallback: T): T {
  try {
    const value = globalThis.localStorage?.getItem(key);
    return value === null || value === undefined ? fallback : JSON.parse(value) as T;
  } catch { return fallback; }
}

export function setSafePreference<T>(key: string, value: T): void {
  try { globalThis.localStorage?.setItem(key, JSON.stringify(value)); } catch { /* non-sensitive UI preference is optional */ }
}

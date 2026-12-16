#!/usr/bin/env node
/*
 * Bounded AST inventory for the approved ORB desk source.  This records JSX
 * occurrences (controls, rendered outputs and bound attributes); it does not
 * prove their runtime handler, backend contract or business meaning.
 *
 * Run at repository root: node scripts/orb_occurrences.cjs
 */
"use strict";

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const ts = require("typescript");

const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "docs", "fable", "orb-integration", "ORB_SOURCE_OCCURRENCES.json");
const SOURCE_ROOTS = [
  path.join(ROOT, "apps", "web", "src", "components", "orb-design"),
  path.join(ROOT, "apps", "web", "src", "components", "orb-integration"),
];

const PANEL_BY_FUNCTION = {
  DhanSettings:["D01","D08"], DhanControls:["D02","D03","C04"], DhanDepth:["D03"], DhanFlow:["D03"], DhanChart:["D03"], DhanOptionsTable:["C04"],
  DiscoveryProofLab:["R06"], DiscoveryFacts:["R06"], SeededReplaySpeed:["V02"], UnknownConnectionsB:["C03","R07","R09","R10","R11","R12","V04","V08"], ReferenceEvidence:["C03","R03","V03","V04","V07","V09","V10","V11"],
  DeskChart:["D03"], Runs:["R04"], Reliability:["V01"], ReplayControls:["V02","V04"], Evidence:["D06","D07","C05","C06","R07","R09","R10","R11","R12","V02","V04","V05","V06","V07","V08","V09","V10"], SourceIndex:["V09"],
  DeskStrip: ["D01"], Shortlist: ["D02"], ChartPanel: ["D03"], PriceChart: ["D03"], LevelsTable: ["D03"],
  D6Card: ["D04"], TraderBrief: ["D05"], RiskGuardPanel: ["D06", "D07", "D08"],
  IdentityStrip: ["C01"], PrevSession: ["C02"], ContextMatrix: ["C03"], Derivatives: ["C04"],
  HypothesisBoard: ["C05"], HypCard: ["C05"], EvidenceCardView: ["C05"], ExpectationPath: ["C05"], ObservationWindows: ["C05"], MarketDnaPanel: ["C06"],
  TimingLab: ["R01"], VariantLibrary: ["R02", "R03", "R04"], PlaybookPanel: ["R05"], ProofPanel: ["R06"], AnalogsPanel: ["R07"], AdvisorsMlPanel: ["R08", "R09"], KronosPanel: ["R10"], TwinPanel: ["R11"], IndicatorReliabilityPanel: ["R12"],
  PaperLifecycle: ["V01"], ReplayPanel: ["V02"], SourceHealth: ["V03"], ReplayEvidence: ["V04"], SystemPanels: ["V05", "V06", "V07", "V08"], AuditPanel: ["V09"], BuildExplorer: ["V10"], DependencyGraph: ["V10"], FreshnessBoard: ["V10"], ParityMap: ["V11"],
  Dashboard: ["V09"], FeatureAudit: ["V09"],
};

const INTERACTIVE_TAGS = new Set(["button", "input", "select", "textarea", "summary"]);
const OUTPUT_TAGS = new Set(["output", "span", "p", "small", "b", "strong", "pre", "li", "td", "th", "text", "label"]);
const BOUND_ATTRIBUTES = new Set(["value", "defaultValue", "checked", "disabled", "selected", "href", "src", "role", "className", "title", "aria-label", "aria-pressed", "aria-expanded"]);

function relative(file) { return path.relative(ROOT, file).split(path.sep).join("/"); }
function textOf(node, source) { return node ? node.getText(source).replace(/\s+/g, " ").trim().slice(0, 260) : ""; }
function stringAttr(attr, source) {
  if (!attr || !attr.initializer) return "";
  if (ts.isStringLiteral(attr.initializer)) return attr.initializer.text;
  if (ts.isJsxExpression(attr.initializer)) return textOf(attr.initializer.expression, source);
  return textOf(attr.initializer, source);
}
function attrMap(attributes, source) {
  const map = new Map();
  for (const property of attributes.properties) {
    if (ts.isJsxAttribute(property)) map.set(property.name.text, property);
  }
  return map;
}
function tagName(node) {
  return ts.isIdentifier(node.tagName) ? node.tagName.text : node.tagName.getText();
}
function directText(node, source) {
  const children = ts.isJsxElement(node) ? node.children : [];
  const value = children.filter(ts.isJsxText).map((child) => child.getText(source).replace(/\s+/g, " ").trim()).filter(Boolean).join(" ");
  return value.slice(0, 200);
}
function sourceFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    return /\.(tsx|ts)$/.test(entry.name) ? [full] : [];
  });
}
function namedFunction(node) {
  if ((ts.isFunctionDeclaration(node) || ts.isMethodDeclaration(node)) && node.name) return node.name.text;
  if ((ts.isArrowFunction(node) || ts.isFunctionExpression(node)) && ts.isVariableDeclaration(node.parent) && ts.isIdentifier(node.parent.name)) return node.parent.name.text;
  return "";
}
function occurrenceId(relativePath, fn, kind, field, ordinal) {
  const raw = `${relativePath}\u0000${fn}\u0000${kind}\u0000${field}\u0000${ordinal}`;
  return `OCC-${crypto.createHash("sha1").update(raw).digest("hex").slice(0, 12).toUpperCase()}`;
}
function lineOf(source, node) { return source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1; }
function addOccurrence(list, counters, item) {
  const key = [item.relative_path, item.function_name || "<module>", item.kind, item.field_or_event || "<none>"].join("|");
  const ordinal = (counters.get(key) || 0) + 1; counters.set(key, ordinal);
  list.push({ ...item, occurrence_id: occurrenceId(item.relative_path, item.function_name || "<module>", item.kind, item.field_or_event || "<none>", ordinal), occurrence_ordinal: ordinal });
}
function contextFor(name, inheritedPanels, inheritedMapping) {
  if (PANEL_BY_FUNCTION[name]) return { function_name: name, panel_ids: PANEL_BY_FUNCTION[name], panel_mapping: "known_function" };
  return { function_name: name || "<module>", panel_ids: inheritedPanels, panel_mapping: inheritedPanels.length ? inheritedMapping || "inherited_function" : "unknown" };
}
function inspectFile(file) {
  const content = fs.readFileSync(file, "utf8");
  const source = ts.createSourceFile(file, content, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const rel = relative(file); const occurrences = []; const counters = new Map();
  function recordElement(node, ctx) {
    const opening = ts.isJsxElement(node) ? node.openingElement : node;
    const tag = tagName(opening); const attrs = attrMap(opening.attributes, source);
    const eventAttrs = [...attrs.keys()].filter((name) => /^on[A-Z]/.test(name));
    const role = stringAttr(attrs.get("role"), source);
    const interactive = INTERACTIVE_TAGS.has(tag) || eventAttrs.length > 0 || role === "button" || role === "tab" || role === "switch";
    const purpose = stringAttr(attrs.get("aria-label"), source) || stringAttr(attrs.get("title"), source) || stringAttr(attrs.get("placeholder"), source) || directText(node, source);
    const line = lineOf(source, node);
    if (interactive) {
      const control = stringAttr(attrs.get("name"), source) || stringAttr(attrs.get("id"), source) || stringAttr(attrs.get("aria-label"), source) || stringAttr(attrs.get("type"), source) || tag;
      addOccurrence(occurrences, counters, { kind: "interactive_control", relative_path: rel, function_name: ctx.function_name, panel_ids: ctx.panel_ids, panel_mapping: ctx.panel_mapping, line, element: tag, field_or_event: control, events: eventAttrs, bound_attributes: [...attrs.keys()].filter((name) => BOUND_ATTRIBUTES.has(name) || name.startsWith("data-") || name.startsWith("aria-")).map((name) => ({ name, expression: stringAttr(attrs.get(name), source) })), purpose: purpose || "No source-local purpose text", evidence_class: "source_occurrence_not_verified_business_function" });
    }
    for (const [name, attr] of attrs) {
      const binding = stringAttr(attr, source);
      if (binding && (BOUND_ATTRIBUTES.has(name) || name.startsWith("data-") || name.startsWith("aria-"))) {
        addOccurrence(occurrences, counters, { kind: "bound_attribute", relative_path: rel, function_name: ctx.function_name, panel_ids: ctx.panel_ids, panel_mapping: ctx.panel_mapping, line, element: tag, field_or_event: name, expression: binding, purpose: purpose || "Source-bound JSX attribute", evidence_class: "source_occurrence_not_verified_business_function" });
      }
    }
    const display = OUTPUT_TAGS.has(tag) || (tag === "div" && (attrs.has("role") || /(?:status|result|value|reason|blocker|evidence|output)/i.test(stringAttr(attrs.get("className"), source))));
    if (display && ts.isJsxElement(node)) {
      node.children.filter(ts.isJsxExpression).forEach((child) => {
        const expression = textOf(child.expression, source);
        if (expression) addOccurrence(occurrences, counters, { kind: "rendered_output", relative_path: rel, function_name: ctx.function_name, panel_ids: ctx.panel_ids, panel_mapping: ctx.panel_mapping, line: lineOf(source, child), element: tag, field_or_event: "children", expression, purpose: purpose || directText(node, source) || "Source-rendered JSX expression", evidence_class: "source_occurrence_not_verified_business_function" });
      });
    }
  }
  function walk(node, ctx) {
    const name = namedFunction(node);
    const next = name ? contextFor(name, ctx.panel_ids, ctx.panel_mapping) : ctx;
    if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) recordElement(node, next);
    ts.forEachChild(node, (child) => walk(child, next));
  }
  walk(source, { function_name: "<module>", panel_ids: [], panel_mapping: "unknown" });
  return { relative_path: rel, sha256: crypto.createHash("sha256").update(content).digest("hex"), occurrences };
}
const files = SOURCE_ROOTS.flatMap(sourceFiles).sort();
const inspected = files.map(inspectFile);
const occurrences = inspected.flatMap((item) => item.occurrences);
const flow = require("./orb_flow_index.cjs");
inspected.push(flow);
occurrences.push(...flow.entries);
const output = {
  schema_version: "1.0.0",
  generated_by: "scripts/orb_occurrences.cjs",
  generated_at: new Date().toISOString(),
  source_roots: SOURCE_ROOTS.map(relative),
  scope: "AST inventory of JSX controls, outputs and bound attributes in ORB design/audit components",
  limits: [
    "An occurrence proves only that matching source syntax exists.",
    "It does not prove a handler is reachable, a backend request is connected, data is current, or a business function is verified.",
    "Panel mapping uses known component functions where available; unknown/inherited mappings are retained rather than guessed.",
  ],
  order_flow_scope: "Standalone DOM, functions, callbacks and event registrations. Source references only.",
  source_files: inspected.map(({ relative_path, sha256 }) => ({ relative_path, sha256 })),
  counts: {
    source_files: inspected.length,
    occurrences: occurrences.length,
    interactive_controls: occurrences.filter((row) => row.kind === "interactive_control").length,
    bound_attributes: occurrences.filter((row) => row.kind === "bound_attribute").length,
    rendered_outputs: occurrences.filter((row) => row.kind === "rendered_output").length,
  },
  occurrences,
};
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, `${JSON.stringify(output, null, 2)}\n`, "utf8");
console.log(`Generated ${output.counts.occurrences} ORB source occurrences from ${output.counts.source_files} files.`);

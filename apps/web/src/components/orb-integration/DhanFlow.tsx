import {useMemo} from "react";
import terminalHtml from "../../../public/quantum-order-flow.html?raw";
import {quantumSession, type DhanTick} from "./dhanFlowModel";
import "./dhanFlow.css";

export type {DhanDepthLevel, DhanTick} from "./dhanFlowModel";

export type DhanOptions = {
  expiry?: string;
  as_of?: number;
  net_gex_estimate?: number;
  contracts?: {strike:number;gex_estimate:number}[];
  call_wall?: number;
  put_wall?: number;
  zero_gamma?: number;
  assumptions?: string[];
  source?: string;
  tick_size?: number;
};

export function DhanFlow({ticks, options, symbol, securityId, live}: {
  ticks: readonly DhanTick[]; options?: DhanOptions | null; symbol: string; securityId: string; live: boolean;
}) {
  const session = useMemo(() => quantumSession(ticks, {
    symbol, securityId, tickSize: options?.tick_size, gex: options ? gexFromOptions(options) : undefined,
  }), [ticks, options, symbol, securityId]);
  const srcDoc = useMemo(() => session ? terminalSource(session) : "", [session]);
  return <section className="dhan-flow" aria-label="Dhan order flow">
    <header className="dhan-flow-head"><div><b>Dhan order flow</b><small>{symbol} · Security ID {securityId || "Unavailable"}</small></div><span data-state={live && ticks.length ? "live" : "waiting"}>{live && ticks.length ? "● LIVE OBSERVED" : "● RECORDED / WAITING"}</span></header>
    <p className="dhan-flow-limit">Latest observed session only. Use recorded replay to pause updates. Footprint, delta and CVD are tick-rule estimates. GEX uses the supplied estimate and assumptions. No synthetic session is used.</p>
    {!session ? <div className="dhan-flow-empty">No valid recorded Dhan session. The full terminal starts after observed ticks, depth and a usable price increment arrive.</div> : <iframe className="dhan-terminal" title="Dhan recorded Order Flow terminal" sandbox="allow-scripts" srcDoc={srcDoc}/>}
  </section>;
}

function gexFromOptions(options: DhanOptions): Record<string, unknown> | undefined {
  if (!options.as_of || !Number.isFinite(options.net_gex_estimate)) return undefined;
  const sums=new Map<number,number>();
  for(const c of options.contracts??[])sums.set(c.strike,(sums.get(c.strike)??0)+c.gex_estimate);
  const profile=Array.from(sums,([price,netExposure])=>({price,netExposure})).sort((a,b)=>a.price-b.price);
  if(!profile.length)return undefined;
  const snap = {asOf:new Date(options.as_of * 1000).toISOString(),model:options.assumptions?.join(" | ") ?? "Backend estimate",exposureUnit:"estimated gamma exposure",levels:[],profile};
  return {"0dte":snap};
}

function terminalSource(session: ReturnType<typeof quantumSession>): string {
  if (!session) return "";
  const original = "let session=buildDemoSession(42),imported=false,scope='0dte',activeIndex=session.bars.length-1;";
  const serialized = JSON.stringify(session).replace(/</g, "\\u003c");
  const replacement = `let session=${serialized},imported=true,scope='0dte',activeIndex=session.bars.length-1;`;
  if (!terminalHtml.includes(original)) throw new Error("Quantum terminal bootstrap changed. Refuse to render unverified session.");
  return terminalHtml.replace(original, ()=>replacement)
    .replace("scope==='0dte'?'0DTE':'ALL EXP'", "scope==='0dte'?'SELECTED EXP':'ALL EXP'")
    .replaceAll(">0DTE<", ">Selected<")
.replace("<body>", "<body data-dhan-recorded=\"true\">");
}

import {useState} from "react";
import {RULES,STAGES} from "../orb-design/lib/research";
import {Facts} from "./DeskEvidence";
import type {RegistryDocument} from "./registry";

export function ReferenceEvidence({topic,registry,technical}:{topic:string;registry?:RegistryDocument;technical:boolean}){
 const [search,filter]=useState(""),[stage,choose]=useState(0);
 if(topic==="R03"){
  const rows=RULES.filter(r=>[r.condition,r.family,r.threshold].join(" ").toLowerCase().includes(search.trim().toLowerCase()));
  return <details><summary>Archived design examples · {RULES.length} rules</summary>
   <p>Design reference only. No rule is active here. Failure categories include regime, signal, event, instrument, data, simulated execution, derivatives and statistics.</p>
   <label>Search archived rules<input value={search} onChange={e=>filter(e.target.value)}/></label>
   <p>{rows.length} matching rules</p>
   {rows.map(r=><details key={r.id}><summary>{r.family} · {r.condition}</summary><Facts items={{archived_threshold:r.threshold,required_feed:r.requiredFeed}}/></details>)}
  </details>
 }
 if(topic==="V10"){
  const row=STAGES[stage];
  return <details><summary>Design reference · {STAGES.length} stages</summary>
   <label>Inspect stage<select value={stage} onChange={e=>choose(Number(e.target.value))}>{STAGES.map((s,i)=><option key={s.id} value={i}>{s.id} · {s.title}</option>)}</select></label>
   <Facts items={{purpose:row.plain,owner:row.owner,upstream:row.upstream,consumers:row.consumers}}/>
   <p>Historical design notes. Check the audit for current evidence. {technical&&registry&&"Audit generated "+registry.generated_at}</p>
  </details>
 }
 if(topic==="V04")return <p>Compare the fixture ID, seed, expected event count and returned chain hash. A passing replay checks that fixture only.</p>;
 if(topic==="V07")return <><p>The graph is a saved navigation aid. Its node count does not measure verified application features.</p>{technical&&registry&&<p>{new Set(registry.source_index?.map(x=>x.relative_path)).size} indexed ORB interface files. See the source index for coverage.</p>}</>;
 if(topic==="V09")return <><p>A valid audit chain checks the recorded sequence. It cannot certify every trading decision.</p>{technical&&registry?.checkpoint&&<Facts items={{branch:registry.checkpoint.branch,revision:registry.checkpoint.revision,manifest:registry.checkpoint.manifest,tests:registry.checkpoint.tests,blockers:registry.features.filter(r=>r.parent_id&&r.overall_status==="RED").map(r=>r.feature_id+" "+r.blocker)}}/>}</>;
 if(!technical||!registry)return null;
 const meta=registry as RegistryDocument & {checkpoint?:Record<string,unknown>};
 if(topic==="C03"&&meta.checkpoint)return <details><summary>Indicator catalog · saved chart audit</summary><Facts items={{catalog:meta.checkpoint.indicators}}/></details>;
 if(topic==="V03"){
  const paths=[...new Set(registry.features.filter(r=>r.parent_id).flatMap(r=>r.dependency_paths))].sort();
  const source=paths.find(p=>p.endsWith("/behavior/data_adapter.py"));
  return <details><summary>Downstream functions · source dependencies</summary>
  <p>File dependencies only. Provider outages require separate evidence.</p>
  {source&&<Facts items={{source,functions:registry.features.filter(r=>r.parent_id&&r.dependency_paths.includes(source)).map(r=>r.feature_id+" · "+r.feature_name)}}/>}</details>
 }
 if(topic==="V11")return <Facts items={{reference_revision:meta.checkpoint?.revision,generated_at:registry.generated_at}}/>;
 return null
}
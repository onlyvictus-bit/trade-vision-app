"""Readable map handoff generated from the same source-bound records as the page."""
from pathlib import Path
import json
ROOT=Path(__file__).resolve().parents[1]
def run():
    flow=json.loads((ROOT/'site/data/project.json').read_text())['orb_flow']
    lines=['# ORB pipeline — responsibility map','',f"Source revision: `{flow['revision']}`.",'',flow['scope'],'','Open Project map → ORB full flow. Choose any box for its node inspector. The original v2 cockpit and general project map remain accessible.','','## Main journeys','', 'Research: saved candles → discovery (also called by timing research) → chronological proof → explicit eligible playbook promotion. Timing comparisons also write research exports.','', 'Classic guidance: shared safety/snapshot and context checks → active playbook plus current ORB setup → final classic decision → Jarvis ticket → explicit human approval → simulated record → explicit later-candle observation → completed-only reliability.','', 'Adaptive: opt-in host profile → validated inputs and situation assessments → fixed controller → session/proposal. Separate exact-policy research proof and a current signed review restrict paper permission. Explicit approval → fixed simulated position → durable session/accounting. There is no asserted automatic handoff into the classic arbiter.','','## Every responsibility','']
    for group in flow['lanes']:
        lines+=['### '+group['title'],'']
        for n in [n for n in flow['nodes'] if n['lane']==group['id']]:
            lines+=['#### '+n['title'],'','| Question | Easy English answer |','|---|---|']
            for title,key in [('Job','purpose'),('Reason','why'),('How it works','steps'),('Input','inputs'),('Output','outputs'),('Example','example'),('Features','features'),('Folders','folders'),('Work status','work_status'),('Checks','check_status'),('Completion limit','completion'),('Still unknown','gaps')]:
                value=n[key];value='; '.join(value) if isinstance(value,list) else str(value);lines.append('| '+title+' | '+value.replace('|','\\|').replace('\n',' ')+' |')
            lines+=['','Original sources:']+[f"- [{r['path']} — line {r['line_start']}]({r['url']})" for r in n['source_refs']]+['']
            if n['owned_orb_files']:lines+=['ORB files grouped here:']+['- `'+p+'`' for p in n['owned_orb_files']]+['']
    lines+=['## Every named situation','','Catalogue names are preserved. Each explanation describes an assessment, not a profitable or approved strategy.','','| ID | Original name | Easy English |','|---|---|---|']+[f"| {v['id']} | {v['original_name']} | {v['meaning']} |" for v in flow['variants']]
    lines+=['','## Every connection','','| From | To | What moves or happens | Boundary |','|---|---|---|']
    names={n['id']:n['title'] for n in flow['nodes']}
    lines += [f"| {names[e['from']]} | {names[e['to']]} | {e['label']} | {e['note'] or e['status']} |" for e in flow['edges']]
    lines+=['','## Coverage and limits','']+['- '+s for s in flow['limits']]+['','All ORB file paths are grouped. Grouping is source navigation, not a claim of full semantic review. The source inventory and original hashes are saved in the project JSON and private map source archive. Installed tools do not prove native project initialization.','']
    (ROOT/'docs/ORB_RESPONSIBILITY_MAP.md').write_text('\n'.join(lines),encoding='utf-8');print('Wrote complete map/inspector handoff from shared records')
if __name__=='__main__':run()

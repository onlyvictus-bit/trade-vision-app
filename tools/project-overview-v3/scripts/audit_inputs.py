"""Recheck preserved inputs and the duplicate embedded representation without editing originals."""
import json,re,hashlib,datetime
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
def run():
    manifest=json.loads((ROOT/'originals/source-manifest.json').read_text(encoding='utf-8'));rows=[]
    for item in manifest:
        source=ROOT/'originals'/item['name'];raw=source.read_bytes();digest=hashlib.sha256(raw).hexdigest();origin=Path(item['source_path'])
        row={'name':item['name'],'bytes':len(raw),'sha256':digest,'preserved_matches':digest==item['sha256'] and len(raw)==item['bytes'],'strict_utf8':True,'lines':len(raw.decode('utf-8').splitlines()),'origin_available':origin.exists(),'origin_matches':hashlib.sha256(origin.read_bytes()).hexdigest()==digest if origin.exists() else None}
        rows.append(row)
    html=(ROOT/'originals/trade-vision-orb-strategy-check-v2.html').read_text(encoding='utf-8');start=html.index('const EMBED = ')+len('const EMBED = ');embedded,end=json.JSONDecoder().raw_decode(html[start:]);state=json.loads((ROOT/'originals/orb-state.json').read_text(encoding='utf-8'))
    legacy=(ROOT/'site/legacy/trade-vision-orb-strategy-check-v2.html').read_bytes();html_hash=hashlib.sha256(legacy).hexdigest()
    report={'at':datetime.datetime.now(datetime.timezone.utc).isoformat(),'scope':'Exact input identities, JSON representation equality and original-v2 preservation; not proof of semantic perfection','inputs':rows,'embedded_state_equals_external_json':embedded==state,'embedded_byte_range':[len(html[:start].encode()),len(html[:start+end].encode())],'legacy_html_unchanged':html_hash==next(r['sha256'] for r in rows if r['name'].endswith('.html')),'external_resource_tags':re.findall(r'<(?:script|link|img)[^>]+(?:src|href)=[\"\x27]([^\"\x27]+)',html),'result':'PASS' if all(r['preserved_matches'] and r['origin_matches'] is not False for r in rows) and embedded==state else 'FAIL'}
    (ROOT/'reports/input-checks.json').write_text(json.dumps(report,indent=2),encoding='utf-8');print(json.dumps(report,indent=2));return 0 if report['result']=='PASS' else 2
if __name__=='__main__':raise SystemExit(run())

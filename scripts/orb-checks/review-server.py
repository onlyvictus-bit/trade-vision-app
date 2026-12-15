"""Ephemeral acceptance server. No production import or access to real ledgers."""
import tempfile,os,runpy,uuid
from pathlib import Path
root=Path(tempfile.mkdtemp(dir='../integration-runtime',prefix='fixture-')).resolve()
os.environ['TRADEVISION_STATE_DB']=str(root/'fixture.db')
os.environ['TRADEVISION_PAPER_GUIDANCE_DATA_ROOT']=str(root/'paper')
import uvicorn
from app import main
from app.behavior import orb_guidance as orb
from app.behavior.atomic_json_store import update_record_map
make_ticket=runpy.run_path('apps/api/tests/test_orb_paper_ledger_v193.py')['_ticket']
actual=main.run_paper_guidance_with_orb
def test_only(payload,**kw):
    base=actual(payload,**kw)
    assert base.safety_gate.passed and base.snapshot_hash
    ticket=make_ticket(guidance_id="test-only-"+str(uuid.uuid4())).model_copy(update=dict(source_snapshot_hash=base.snapshot_hash,decision_time_ns=payload.decision_time_ns))
    orb._save_guidance_ticket(ticket)
    if payload.direction=='short':
        def expire(records):
            records[ticket.guidance_id]['_store_metadata']['expires_at_ns']=1
            return records,None
        update_record_map(orb.ORB_GUIDANCE_STORE_PATH,expire)
    return base.model_copy(update=dict(guidance_id=ticket.guidance_id,entry_plan=ticket.entry_plan,final_band="ENTER_PAPER",orb_ticket=ticket,next_action="OFFER_PAPER_TICKET",blockers=[],warnings=["ISOLATED TEST TICKET"]))
main.run_paper_guidance_with_orb=test_only
from app.orb import proof
proof.ORB_PROOF_STORE_PATH=root/'proof.json'
proof.ORB_PLAYBOOK_STORE_PATH=root/'books.json'
case=runpy.run_path('apps/api/tests/test_orb_v191.py')
case['test_retirement_history'](None)
uvicorn.run(main.app,host='127.0.0.1',port=8032,log_level="warning")



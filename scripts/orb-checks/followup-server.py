"""Isolated research tests use existing request handlers and a temporary proof/ledger store."""
from pathlib import Path
import os,tempfile,uvicorn
root=Path(tempfile.mkdtemp(dir='../integration-runtime',prefix='research-')).resolve()
os.environ['TRADEVISION_STATE_DB']=str(root/'check.db')
os.environ['TRADEVISION_PAPER_GUIDANCE_DATA_ROOT']=str(root/'paper')
from app import main
from app.orb import proof,timing_research
proof.ORB_PROOF_STORE_PATH=root/'proofs.json'
proof.ORB_PLAYBOOK_STORE_PATH=root/'playbooks.json'
timing_research._DATA_DIR=root/'runs'
uvicorn.run(main.app,host='127.0.0.1',port=8029,log_level='warning')

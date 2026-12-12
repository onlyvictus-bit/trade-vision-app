"""Serve only the static site on loopback. Never serves private checkpoints."""
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import argparse,json,os

ROOT=Path(__file__).resolve().parents[1]
class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kwargs):super().__init__(*args,directory=str(ROOT/'site'),**kwargs)
    def do_GET(self):
        target=Path(self.translate_path(self.path)).resolve()
        if not target.is_relative_to((ROOT/'site').resolve()):self.send_error(403);return
        super().do_GET()
    def end_headers(self):
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Referrer-Policy','no-referrer')
        super().end_headers()
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--port',type=int,default=8765);a=p.parse_args()
    server=ThreadingHTTPServer(('127.0.0.1',a.port),Handler)
    (ROOT/'private').mkdir(exist_ok=True)
    (ROOT/'private/preview.json').write_text(json.dumps({'url':f'http://127.0.0.1:{server.server_port}','pid':os.getpid(),'scope':'site/ only; private/ is not served'}),encoding='utf-8')
    print(f'Open http://127.0.0.1:{server.server_port}',flush=True)
    server.serve_forever()

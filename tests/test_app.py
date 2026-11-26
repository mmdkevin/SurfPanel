import os, base64, unittest, zipfile, io, json, time
from unittest.mock import patch
os.environ['PANEL_PASSWORD']='local-test-secret-only'
from fastapi.testclient import TestClient
import app
KEY=base64.b64encode(b'k'*32).decode()
PUB=base64.b64encode(b'p'*32).decode()
ROWS=[{'connectionName':'de-fra.prod.surfshark.com','pubKey':PUB,'location':'Germany - Frankfurt','country':'Germany','city':'Frankfurt','load':22},{'connectionName':'nl-ams.prod.surfshark.com','pubKey':PUB,'location':'Netherlands - Amsterdam','country':'Netherlands'}]
class Tests(unittest.TestCase):
    def setUp(self):
        self.client=TestClient(app.app); self.client.auth=('admin','local-test-secret-only')
        self.rows=app.normalize(ROWS,'generic'); app.CACHE.update(rows=self.rows,errors=[],updated=int(time.time()))
        self.payload={'private_key':KEY,'ids':[s['id'] for s in self.rows],'format':'conf'}
        self.h={'X-SurfPanel':'1'}
    def test_auth(self):
        self.assertEqual(TestClient(app.app).get('/api/servers').status_code,401)
        self.assertEqual(TestClient(app.app).get('/').status_code,401)
    def test_ui(self):
        r=self.client.get('/'); self.assertEqual(r.status_code,200); self.assertIn('WireGuard dashboard',r.text); self.assertIn('no-store',r.headers['cache-control']); self.assertEqual(self.client.get('/assets/app.js').status_code,200)
    def test_catalog(self):
        self.assertEqual(len(self.client.get('/api/servers').json()['rows']),2)
        self.assertEqual(app.normalize([{'connectionName':'evil.test','pubKey':PUB}], 'generic'),[])
    def test_zip(self):
        r=self.client.post('/api/export',json=self.payload,headers=self.h); self.assertEqual(r.status_code,200)
        with zipfile.ZipFile(io.BytesIO(r.content)) as z:
            self.assertEqual(len(z.namelist()),2); data=z.read(z.namelist()[0]).decode(); self.assertIn('PrivateKey = '+KEY,data); self.assertIn('AllowedIPs = 0.0.0.0/0',data)
    def test_xray(self):
        r=self.client.post('/api/export',json={**self.payload,'format':'json','ids':self.payload['ids'][:1]},headers=self.h); self.assertEqual(r.status_code,200); self.assertEqual(r.json()['settings']['secretKey'],KEY)
    def test_invalid_and_csrf(self):
        self.assertEqual(self.client.post('/api/export',json=self.payload).status_code,403)
        r=self.client.post('/api/export',json={**self.payload,'private_key':'bad'},headers=self.h); self.assertEqual(r.status_code,400); self.assertNotIn(KEY,r.text)
        self.assertEqual(self.client.post('/api/export',json={**self.payload,'ids':['unknown']},headers=self.h).status_code,404)
    def test_refresh_partial(self):
        def fetch(kind):
            if kind=='static':raise OSError()
            return self.rows
        with patch.object(app,'fetch_kind',side_effect=fetch):
            r=self.client.get('/api/servers?refresh=true');self.assertEqual(r.status_code,200);self.assertEqual(len(r.json()['errors']),1)
if __name__=='__main__':unittest.main()

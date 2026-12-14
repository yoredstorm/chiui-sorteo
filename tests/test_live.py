import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from fastapi.testclient import TestClient
from backend import main

class LiveTests(unittest.TestCase):
    def test_lifecycle_and_presence(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(main,'DATA',Path(tmp)), patch.dict(os.environ,{'CHIUI_ADMIN_PASSWORD':'test-only-password-123'}):
            headers={'Authorization':'Bearer test-only-password-123'}
            with TestClient(main.app) as client:
                self.assertEqual(client.post('/api/admin/start').status_code,401)
                self.assertEqual(client.put('/api/admin/theme',headers=headers,json={'theme':'corporate'}).status_code,422)
                self.assertEqual(client.put('/api/admin/theme',headers=headers,json={'theme':'birthday'}).status_code,200)
                legacy=main.initial(); legacy['theme']='corporate'
                self.assertEqual(main.public_state(legacy,0,main.now_ms())['theme'],'classic')
                self.assertEqual(client.post('/api/admin/start',headers=headers).status_code,422)
                self.assertEqual(client.put('/api/admin/participants',headers=headers,json={'names':['Ana','Luis','Gizmo']}).status_code,200)
                with client.websocket_connect('/ws/live?visitor=a') as a:
                    self.assertEqual(a.receive_json()['viewers'],1)
                    with client.websocket_connect('/ws/live?visitor=a') as b:
                        self.assertEqual(b.receive_json()['viewers'],1)
                        with client.websocket_connect('/ws/live?visitor=b') as c:
                            self.assertEqual(c.receive_json()['viewers'],2)
                            self.assertEqual(client.post('/api/admin/start',headers=headers).status_code,200)
                            self.assertEqual(client.post('/api/admin/start',headers=headers).status_code,409)
                            self.assertEqual(client.put('/api/admin/participants',headers=headers,json={'names':['X','Y']}).status_code,409)
                            s=main.app.state.store.state; d=s['draw']
                            for t in (d['spin_at']-1,d['land_at']-1):
                                out=main.public_state(s,2,t)
                                self.assertNotIn('winner_index',out['draw']); self.assertEqual(out['history'],[])
                            reveal=main.public_state(s,2,d['land_at']); self.assertIn('winner_index',reveal['draw'])
                            final=main.public_state(s,2,d['finish_at']); self.assertEqual(final['draw']['winner'],s['participants'][d['winner_index']]); self.assertEqual(len(final['history']),1)
            with TestClient(main.app):
                self.assertEqual(main.app.state.store.state['draw']['id'],d['id'])

    def test_new_event_reset_is_protected_and_persistent(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(main,'DATA',Path(tmp)), patch.dict(os.environ,{'CHIUI_ADMIN_PASSWORD':'test-only-password-123'}):
            headers={'Authorization':'Bearer test-only-password-123'}
            with TestClient(main.app) as client:
                self.assertEqual(client.put('/api/admin/theme',headers=headers,json={'theme':'birthday'}).status_code,200)
                self.assertEqual(client.put('/api/admin/participants',headers=headers,json={'names':['Ana','Luis']}).status_code,200)
                self.assertEqual(client.post('/api/admin/start',headers=headers).status_code,200)
                s=main.app.state.store.state; old_id=s['event_id']; rev=s['revision']; finish=s['draw']['finish_at']
                body={'confirm':True,'expected_revision':rev}
                self.assertEqual(client.post('/api/admin/new-event',json=body).status_code,401)
                self.assertEqual(client.post('/api/admin/new-event',headers=headers,json=body).status_code,409)
                with patch.object(main,'now_ms',return_value=finish+1):
                    self.assertEqual(client.post('/api/admin/new-event',headers=headers,json={'confirm':False,'expected_revision':rev}).status_code,422)
                    self.assertEqual(client.post('/api/admin/new-event',headers=headers,json={'confirm':True,'expected_revision':rev-1}).status_code,409)
                    main.app.state.reactions['heart']=5
                    result=client.post('/api/admin/new-event',headers=headers,json=body)
                    self.assertEqual(result.status_code,200)
                    s=main.app.state.store.state
                    self.assertNotEqual(s['event_id'],old_id)
                    self.assertEqual(s['revision'],rev+1)
                    self.assertEqual(s['participants'],[])
                    self.assertEqual(s['history'],[])
                    self.assertIsNone(s['draw'])
                    self.assertEqual(s['theme'],'birthday')
                    self.assertEqual(main.app.state.reactions,{'heart':0,'paw':0})
                    self.assertEqual(main.public_state(s,2,finish+1)['status'],'WAITING')
                self.assertEqual(client.post('/api/admin/start',headers=headers).status_code,422)
                new_id=s['event_id']
            with TestClient(main.app) as client:
                self.assertEqual(main.app.state.store.state['event_id'],new_id)
                self.assertEqual(main.app.state.store.state['history'],[])
                self.assertEqual(client.put('/api/admin/participants',headers=headers,json={'names':['Perla','Gizmo']}).status_code,200)

if __name__=='__main__': unittest.main()

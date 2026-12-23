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
                            self.assertEqual(d['motion'],'weighted-v3')
                            self.assertGreaterEqual(d['finish_at']-d['spin_at'],9000)
                            self.assertLessEqual(d['finish_at']-d['spin_at'],15000)
                            for t in (d['spin_at']-1,d['land_at']-1):
                                out=main.public_state(s,2,t)
                                self.assertNotIn('winner_index',out['draw']); self.assertEqual(out['history'],[])
                                self.assertEqual(out['draw']['motion'],'weighted-v3')
                            reveal=main.public_state(s,2,d['land_at']); self.assertIn('winner_index',reveal['draw'])
                            final=main.public_state(s,2,d['finish_at']); self.assertEqual(final['draw']['winner'],s['participants'][d['winner_index']]); self.assertEqual(len(final['history']),1)
            with TestClient(main.app):
                self.assertEqual(main.app.state.store.state['draw']['id'],d['id'])

    def test_new_event_reset_is_protected_and_persistent(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(main,'DATA',Path(tmp)), patch.dict(os.environ,{'CHIUI_ADMIN_PASSWORD':'test-only-password-123'}):
            headers={'Authorization':'Bearer test-only-password-123'}
            with TestClient(main.app) as client:
                self.assertEqual(client.put('/api/admin/theme',headers=headers,json={'theme':'birthday'}).status_code,200)
                self.assertEqual(client.put('/api/admin/rules',headers=headers,json={'unique_winners':True}).status_code,200)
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
                    self.assertTrue(s['unique_winners'])
                    self.assertEqual(main.app.state.reactions,{'heart':0,'paw':0})
                    self.assertEqual(main.public_state(s,2,finish+1)['status'],'WAITING')
                self.assertEqual(client.post('/api/admin/start',headers=headers).status_code,422)
                new_id=s['event_id']
            with TestClient(main.app) as client:
                self.assertEqual(main.app.state.store.state['event_id'],new_id)
                self.assertEqual(main.app.state.store.state['history'],[])
                self.assertEqual(client.put('/api/admin/participants',headers=headers,json={'names':['Perla','Gizmo']}).status_code,200)

    def test_unique_winners_leave_the_next_wheel(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(main,'DATA',Path(tmp)), patch.dict(os.environ,{'CHIUI_ADMIN_PASSWORD':'test-only-password-123'}):
            headers={'Authorization':'Bearer test-only-password-123'}
            with TestClient(main.app) as client:
                self.assertEqual(client.put('/api/admin/rules',json={'unique_winners':True}).status_code,401)
                self.assertEqual(client.put('/api/admin/rules',headers=headers,json={}).status_code,422)
                self.assertEqual(client.put('/api/admin/rules',headers=headers,json={'unique_winners':True}).status_code,200)
                self.assertEqual(client.put('/api/admin/participants',headers=headers,json={'names':['Ana','Luis','Gizmo']}).status_code,200)
                ids=[p['id'] for p in main.app.state.store.state['participants']]
                self.assertEqual(client.put('/api/admin/participants',headers=headers,json={'names':['Ana','Luis','Gizmo']}).status_code,200)
                self.assertEqual([p['id'] for p in main.app.state.store.state['participants']],ids)
                self.assertEqual(client.put('/api/admin/participants',headers=headers,json={'names':['Ana','Luis','Nueva']}).status_code,200)
                kept={p['name']:p['id'] for p in main.app.state.store.state['participants']}
                self.assertEqual(kept['Ana'],ids[0]); self.assertEqual(kept['Luis'],ids[1]); self.assertNotEqual(kept['Nueva'],ids[2])
                self.assertEqual(client.put('/api/admin/participants',headers=headers,json={'names':['Ana','Luis','Gizmo']}).status_code,200)
                def scripted_randbelow(n, winners=iter((0,0,1))):
                    # Duration uses a wide range; winner picks stay on the small pools.
                    if n>500: return 0
                    return next(winners)
                with patch.object(main.secrets,'randbelow',side_effect=scripted_randbelow):
                    clock=1_000
                    with patch.object(main,'now_ms',return_value=clock):
                        self.assertEqual(client.post('/api/admin/start',headers=headers).status_code,200)
                        draw=main.app.state.store.state['draw']
                        self.assertEqual(draw['winner_index'],0)
                        self.assertEqual(draw['pool'],[p['id'] for p in main.app.state.store.state['participants']])
                        self.assertEqual(client.put('/api/admin/rules',headers=headers,json={'unique_winners':False}).status_code,409)
                        hidden=main.public_state(main.app.state.store.state,1,draw['land_at']-1)
                        self.assertNotIn('winner_index',hidden['draw']); self.assertEqual(hidden['draw']['pool'],draw['pool'])
                    clock=draw['finish_at']+1
                    with patch.object(main,'now_ms',return_value=clock):
                        revealed=main.public_state(main.app.state.store.state,1,clock)
                        self.assertEqual(revealed['draw']['winner']['id'],draw['pool'][0])
                        self.assertTrue(revealed['unique_winners'])
                        self.assertEqual(client.post('/api/admin/start',headers=headers).status_code,200)
                        draw2=main.app.state.store.state['draw']
                        self.assertNotIn(draw['pool'][0],draw2['pool'])
                        self.assertEqual(draw2['winner_index'],0)
                        self.assertEqual(len(draw2['pool']),2)
                    clock=draw2['finish_at']+1
                    with patch.object(main,'now_ms',return_value=clock):
                        blocked=client.post('/api/admin/start',headers=headers)
                        self.assertEqual(blocked.status_code,422)
                        self.assertIn('Quedan 1',blocked.json()['detail'])
                        self.assertEqual(client.put('/api/admin/rules',headers=headers,json={'unique_winners':False}).status_code,200)
                        self.assertEqual(client.post('/api/admin/start',headers=headers).status_code,200)
                        self.assertEqual(len(main.app.state.store.state['draw']['pool']),3)
                legacy={'participants':[{'id':'a','name':'Ana'},{'id':'b','name':'Luis'}],'draw':{'id':'d','spin_at':1,'land_at':2,'finish_at':3,'winner_index':1},'history':[{'id':'d','finish_at':3,'winner':{'id':'b','name':'Luis'}}],'revision':4,'theme':'classic'}
                old=main.public_state(legacy,0,3)
                self.assertFalse(old['unique_winners'])
                self.assertEqual(old['draw']['winner']['name'],'Luis')
                self.assertNotIn('pool',old['draw'])

    def test_random_winners_are_not_stuck(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(main,'DATA',Path(tmp)), patch.dict(os.environ,{'CHIUI_ADMIN_PASSWORD':'test-only-password-123'}):
            headers={'Authorization':'Bearer test-only-password-123'}
            with TestClient(main.app) as client:
                names=['Ana','Luis','Gizmo','Kira','Riu']
                self.assertEqual(client.put('/api/admin/participants',headers=headers,json={'names':names}).status_code,200)
                counts=[0]*len(names)
                clock=1
                for _ in range(300):
                    with patch.object(main,'now_ms',return_value=clock):
                        res=client.post('/api/admin/start',headers=headers)
                        self.assertEqual(res.status_code,200,res.text)
                        draw=main.app.state.store.state['draw']
                        self.assertEqual(len(draw['pool']),len(names))
                        counts[draw['winner_index']]+=1
                        clock=draw['finish_at']+1
                self.assertTrue(all(count>0 for count in counts),counts)
                self.assertTrue(all(count<=210 for count in counts),counts)

    def test_spin_duration_varies_between_nine_and_fifteen_seconds(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(main,'DATA',Path(tmp)), patch.dict(os.environ,{'CHIUI_ADMIN_PASSWORD':'test-only-password-123'}):
            headers={'Authorization':'Bearer test-only-password-123'}
            with TestClient(main.app) as client:
                self.assertEqual(client.put('/api/admin/participants',headers=headers,json={'names':['Ana','Luis']}).status_code,200)
                spans=set(); clock=1
                for _ in range(30):
                    with patch.object(main,'now_ms',return_value=clock):
                        self.assertEqual(client.post('/api/admin/start',headers=headers).status_code,200)
                        draw=main.app.state.store.state['draw']
                        span=draw['finish_at']-draw['spin_at']
                        self.assertGreaterEqual(span,9000)
                        self.assertLessEqual(span,15000)
                        self.assertEqual(draw['motion'],'weighted-v3')
                        self.assertEqual(draw['land_at']-draw['spin_at'],span-span*3//5-1000)
                        self.assertGreater(draw['land_at'],draw['spin_at'])
                        spans.add(span)
                        clock=draw['finish_at']+1
                self.assertGreater(len(spans),1,spans)

    def test_round_prize_and_wheel_aliases(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(main,'DATA',Path(tmp)), patch.dict(os.environ,{'CHIUI_ADMIN_PASSWORD':'test-only-password-123'}):
            headers={'Authorization':'Bearer test-only-password-123'}
            self.assertEqual(main.seasonal_theme(12),'christmas')
            self.assertEqual(main.seasonal_theme(10),'halloween')
            self.assertEqual(main.seasonal_theme(5),'classic')
            with TestClient(main.app) as client:
                self.assertEqual(client.put('/api/admin/prize',json={'prize':'Bici'}).status_code,401)
                self.assertEqual(client.put('/api/admin/prize',headers=headers,json={'prize':'x'*81}).status_code,422)
                self.assertEqual(client.put('/api/admin/prize',headers=headers,json={'prize':'  Bicicleta   roja  '}).status_code,200)
                self.assertEqual(main.app.state.store.state['prize'],'Bicicleta roja')
                self.assertEqual(client.put('/api/admin/intensity',json={'intensity':'gala'}).status_code,401)
                self.assertEqual(client.put('/api/admin/intensity',headers=headers,json={'intensity':'gala'}).status_code,200)
                self.assertEqual(client.put('/api/admin/intensity',headers=headers,json={'intensity':'extremo'}).status_code,422)
                self.assertEqual(client.put('/api/admin/participants',headers=headers,json={'names':['Ana','Luis'],'aliases':['A']}).status_code,422)
                self.assertEqual(client.put('/api/admin/participants',headers=headers,json={'names':['Ana','Luis'],'aliases':['x'*25,'']}).status_code,422)
                long_name='María Fernanda Pimentel de los Santos'
                self.assertEqual(client.put('/api/admin/participants',headers=headers,json={'names':[long_name,'Luis'],'aliases':['María P.','']}).status_code,200)
                people=main.app.state.store.state['participants']
                self.assertEqual(people[0]['alias'],'María P.')
                self.assertNotIn('alias',people[1])
                # Older clients that only send names keep the stored alias.
                self.assertEqual(client.put('/api/admin/participants',headers=headers,json={'names':[long_name,'Luis']}).status_code,200)
                self.assertEqual(main.app.state.store.state['participants'][0]['alias'],'María P.')
                def pick_first(n): return 0
                with patch.object(main.secrets,'randbelow',side_effect=pick_first):
                    clock=1_000
                    with patch.object(main,'now_ms',return_value=clock):
                        self.assertEqual(client.post('/api/admin/start',headers=headers).status_code,200)
                        draw=main.app.state.store.state['draw']
                        self.assertEqual(draw['prize'],'Bicicleta roja')
                        self.assertEqual(draw['intensity'],'gala')
                        self.assertEqual(draw['winner_index'],0)
                        self.assertEqual(main.app.state.store.state['history'][0]['intensity'],'gala')
                        self.assertEqual(main.app.state.store.state['history'][0]['prize'],'Bicicleta roja')
                        self.assertEqual(client.put('/api/admin/prize',headers=headers,json={'prize':'Otra'}).status_code,409)
                        self.assertEqual(client.put('/api/admin/theme-auto',headers=headers,json={'auto':False}).status_code,409)
                        self.assertEqual(client.put('/api/admin/intensity',headers=headers,json={'intensity':'gala'}).status_code,409)
                        self.assertEqual(client.put('/api/admin/intensity',headers=headers,json={'intensity':'extremo'}).status_code,422)
                    with patch.object(main,'now_ms',return_value=draw['finish_at']+1):
                        final=main.public_state(main.app.state.store.state,0,draw['finish_at']+1)
                        self.assertEqual(final['draw']['winner']['alias'],'María P.')
                        self.assertEqual(final['draw']['prize'],'Bicicleta roja')
                        self.assertEqual(final['history'][0]['prize'],'Bicicleta roja')
                    with patch.object(main,'now_ms',return_value=draw['finish_at']+2):
                        reset=client.post('/api/admin/new-event',headers=headers,json={'confirm':True,'expected_revision':main.app.state.store.state['revision']})
                        self.assertEqual(reset.status_code,200)
                        self.assertEqual(main.app.state.store.state['prize'],'')
                        self.assertEqual(main.app.state.store.state['participants'],[])

    def test_theme_auto_and_manual_override(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(main,'DATA',Path(tmp)), patch.dict(os.environ,{'CHIUI_ADMIN_PASSWORD':'test-only-password-123'}):
            headers={'Authorization':'Bearer test-only-password-123'}
            with TestClient(main.app) as client:
                self.assertTrue(main.app.state.store.state['theme_auto'])
                self.assertEqual(main.app.state.store.state['theme'],main.seasonal_theme())
                self.assertTrue(client.get('/api/admin/check').status_code==401)
                self.assertEqual(client.put('/api/admin/theme-auto',headers=headers,json={'auto':True}).status_code,200)
                self.assertEqual(client.put('/api/admin/theme',headers=headers,json={'theme':'birthday'}).status_code,200)
                s=main.app.state.store.state
                self.assertEqual(s['theme'],'birthday'); self.assertFalse(s['theme_auto'])
                self.assertEqual(client.put('/api/admin/theme-auto',headers=headers,json={'auto':True}).status_code,200)
                s=main.app.state.store.state
                self.assertTrue(s['theme_auto']); self.assertEqual(s['theme'],main.seasonal_theme())
                with patch.object(main,'seasonal_theme',return_value='halloween'):
                    self.assertEqual(main.public_state(s,0,main.now_ms())['theme'],'halloween')
                self.assertEqual(client.put('/api/admin/theme-auto',headers=headers,json={'auto':False}).status_code,200)
                s=main.app.state.store.state
                self.assertFalse(s['theme_auto'])
                self.assertEqual(s['theme'],main.seasonal_theme())
                self.assertEqual(main.public_state(s,0,main.now_ms())['theme'],main.seasonal_theme())

    def test_screen_presence_is_counted_separately(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(main,'DATA',Path(tmp)), patch.dict(os.environ,{'CHIUI_ADMIN_PASSWORD':'test-only-password-123'}):
            with TestClient(main.app) as client:
                with client.websocket_connect('/ws/live?visitor=screen-1&mode=screen') as screen:
                    first=screen.receive_json()
                    self.assertEqual((first['viewers'],first['screens']),(1,1))
                    with client.websocket_connect('/ws/live?visitor=admin&mode=admin') as admin_ws:
                        admin_state=admin_ws.receive_json()
                        self.assertEqual((admin_state['viewers'],admin_state['screens']),(1,1))
                        with client.websocket_connect('/ws/live?visitor=viewer-1&mode=viewer') as viewer:
                            state=viewer.receive_json()
                            self.assertEqual((state['viewers'],state['screens']),(2,1))
                            with client.websocket_connect('/ws/live?visitor=screen-2&mode=screen') as screen2:
                                state2=screen2.receive_json()
                                self.assertEqual((state2['viewers'],state2['screens']),(3,2))
                            with client.websocket_connect('/ws/live?visitor=host-1&mode=host') as host_ws:
                                host_state=host_ws.receive_json()
                                self.assertEqual((host_state['viewers'],host_state['screens']),(2,1))

    def test_branding_validation_and_persistence(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(main,'DATA',Path(tmp)), patch.dict(os.environ,{'CHIUI_ADMIN_PASSWORD':'test-only-password-123'}):
            headers={'Authorization':'Bearer test-only-password-123'}
            with TestClient(main.app) as client:
                self.assertEqual(client.put('/api/admin/branding',headers=headers,json={'title':'Gala'}).status_code,200)
                self.assertEqual(client.put('/api/admin/branding',headers=headers,json={'accent':'red'}).status_code,422)
                self.assertEqual(client.put('/api/admin/branding',headers=headers,json={'logo':'data:image/svg+xml;base64,AAAA'}).status_code,422)
                self.assertEqual(client.put('/api/admin/branding',headers=headers,json={'sponsors':[{'name':'A'}]*4}).status_code,422)
                ok=client.put('/api/admin/branding',headers=headers,json={'title':'  Gala   CHIHUI  ','subtitle':'Premios 2026','accent':'#AABBCC','logo':'data:image/png;base64,AAAA','sponsors':[{'name':'Acme','logo':''},{'name':'','logo':'data:image/webp;base64,BBBB'}]})
                self.assertEqual(ok.status_code,200)
                s=main.app.state.store.state
                self.assertEqual(s['branding']['title'],'Gala CHIHUI'); self.assertEqual(s['branding']['accent'],'#aabbcc')
                self.assertEqual(s['branding']['sponsors'],[{'name':'Acme','logo':None},{'name':'','logo':'data:image/webp;base64,BBBB'}])
                self.assertEqual(main.public_state(s,0,main.now_ms())['branding']['subtitle'],'Premios 2026')
                self.assertEqual(client.put('/api/admin/participants',headers=headers,json={'names':['Ana','Luis']}).status_code,200)
                self.assertEqual(client.post('/api/admin/start',headers=headers).status_code,200)
                self.assertEqual(client.put('/api/admin/branding',headers=headers,json={'title':'Otra'}).status_code,409)
                draw=main.app.state.store.state['draw']
                with patch.object(main,'now_ms',return_value=draw['finish_at']+1):
                    reset=client.post('/api/admin/new-event',headers=headers,json={'confirm':True,'expected_revision':main.app.state.store.state['revision']})
                    self.assertEqual(reset.status_code,200)
                    self.assertEqual(main.app.state.store.state['branding']['title'],'Gala CHIHUI')
                    self.assertEqual(main.app.state.store.state['branding']['sponsors'][0]['name'],'Acme')

    def test_prediction_votes_replay_and_verdict(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(main,'DATA',Path(tmp)), patch.dict(os.environ,{'CHIUI_ADMIN_PASSWORD':'test-only-password-123'}):
            headers={'Authorization':'Bearer test-only-password-123'}
            with TestClient(main.app) as client:
                self.assertEqual(client.put('/api/admin/participants',headers=headers,json={'names':['Ana','Luis']}).status_code,200)
                ids=[p['id'] for p in main.app.state.store.state['participants']]
                clock=1_000_000
                with patch.object(main,'now_ms',side_effect=lambda: clock):
                    self.assertEqual(client.post('/api/admin/replay',headers=headers).status_code,409)
                    with client.websocket_connect('/ws/live?visitor=v1&mode=viewer') as ws:
                        first=ws.receive_json()
                        self.assertTrue(first['prediction']['open']); self.assertEqual(first['prediction']['round'],1); self.assertEqual(first['prediction']['total'],0)
                        ws.send_text('predict:'+ids[1])
                        voted=ws.receive_json()
                        self.assertEqual(voted['prediction']['my_vote'],ids[1])
                        self.assertEqual(voted['prediction']['top'],[{'id':ids[1],'name':'Luis','votes':1}]); self.assertEqual(voted['prediction']['total'],1)
                        def pick(n):
                            if n==2: return 1
                            return 0
                        with patch.object(main.secrets,'randbelow',side_effect=pick):
                            self.assertEqual(client.post('/api/admin/start',headers=headers).status_code,200)
                        active=ws.receive_json()
                        self.assertFalse(active['prediction']['open']); self.assertEqual(active['prediction']['my_vote'],None)
                        self.assertEqual(active['prediction']['top'][0]['name'],'Luis')
                        draw=main.app.state.store.state['draw']
                        self.assertEqual(client.post('/api/admin/replay',headers=headers).status_code,409)
                        clock=draw['finish_at']+1
                        final=ws.receive_json()
                        self.assertEqual(final['status'],'COMPLETED')
                        self.assertTrue(final['prediction']['open']); self.assertEqual(final['prediction']['total'],0)
                        verdict=final['prediction']['result']
                        self.assertEqual(verdict['round'],1); self.assertEqual(verdict['total'],1); self.assertTrue(verdict['matched']); self.assertEqual(verdict['top_name'],'Luis')
                        self.assertEqual(final['replay'],None)
                        self.assertEqual(client.post('/api/admin/replay',headers=headers).status_code,200)
                        replayed=ws.receive_json()
                        self.assertIsNotNone(replayed['replay']); self.assertEqual(replayed['status'],'COMPLETED')
                        self.assertEqual(client.post('/api/admin/replay').status_code,401)

    def test_prediction_summary_limits_top_three_and_sorts_ties(self):
        people=[{'id':'a','name':'Ana'},{'id':'b','name':'Bea'},{'id':'c','name':'Ceci'},{'id':'d','name':'Dani'},{'id':'e','name':'Eli'}]
        top,total=main.summarize_predictions({'v1':'b','v2':'a','v3':'c','v4':'a','v5':'d','v6':'d'},people)
        self.assertEqual(total,6)
        self.assertEqual([(row['name'],row['votes']) for row in top],[('Ana',2),('Dani',2),('Bea',1)])
        pending=main.prediction_state({'participants':people,'draw':None,'history':[],'unique_winners':False},1000,'v1',{'pending':{'v1':'b'},'locked':None,'rev':0})
        self.assertTrue(pending['open']); self.assertEqual(pending['my_vote'],'b'); self.assertEqual(pending['round'],1); self.assertEqual(pending['total'],1)

    def test_crowd_mosaic_tiles_are_anonymous_and_mark_the_viewer(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(main,'DATA',Path(tmp)), patch.dict(os.environ,{'CHIUI_ADMIN_PASSWORD':'test-only-password-123'}):
            with TestClient(main.app) as client:
                with client.websocket_connect('/ws/live?visitor=phone-a&mode=viewer') as phone_a:
                    first=phone_a.receive_json()
                    crowd=first['crowd']
                    self.assertEqual(crowd['total'],1)
                    self.assertEqual(len(crowd['tiles']),1)
                    self.assertEqual(crowd['you'],crowd['tiles'][0]['k'])
                    self.assertNotIn('phone-a',str(crowd))
                    self.assertNotIn('visitor',crowd['tiles'][0])
                    with client.websocket_connect('/ws/live?visitor=screen-1&mode=screen') as screen:
                        screen_state=screen.receive_json()
                        self.assertEqual(screen_state['crowd']['total'],1)
                        self.assertIsNone(screen_state['crowd']['you'])
                        self.assertNotIn('screen-1',str(screen_state['crowd']))
                    with client.websocket_connect('/ws/live?visitor=phone-b&mode=viewer') as phone_b:
                        other=phone_b.receive_json()
                        self.assertEqual(other['crowd']['total'],2)
                        self.assertEqual(len(other['crowd']['tiles']),2)
                        self.assertEqual(other['crowd']['you'],next(tile['k'] for tile in other['crowd']['tiles'] if tile['k']==other['crowd']['you']))
                        self.assertNotEqual(other['crowd']['you'],crowd['you'])
                        self.assertNotIn('phone-b',str(other['crowd']))
                        keys=[tile['k'] for tile in other['crowd']['tiles']]
                        self.assertEqual(keys,sorted(keys))

    def test_cors_allows_only_configured_frontend_origins(self):
        import importlib
        with tempfile.TemporaryDirectory() as tmp:
            env={
                'CHIUI_ADMIN_PASSWORD':'test-only-password-123',
                'CHIUI_CORS_ORIGINS':'https://chiui.example.vercel.app, https://preview.example.app/',
                'CHIUI_DATA':tmp,
            }
            try:
                with patch.dict(os.environ, env):
                    module=importlib.reload(main)
                    self.assertEqual(module.cors_origins(),['https://chiui.example.vercel.app','https://preview.example.app'])
                    with TestClient(module.app) as client:
                        allowed=client.options('/api/admin/check',headers={
                            'Origin':'https://chiui.example.vercel.app',
                            'Access-Control-Request-Method':'GET',
                            'Access-Control-Request-Headers':'authorization',
                        })
                        self.assertEqual(allowed.status_code,200)
                        self.assertEqual(allowed.headers.get('access-control-allow-origin'),'https://chiui.example.vercel.app')
                        denied=client.options('/api/admin/check',headers={
                            'Origin':'https://evil.example',
                            'Access-Control-Request-Method':'GET',
                            'Access-Control-Request-Headers':'authorization',
                        })
                        self.assertEqual(denied.status_code,400)
                        self.assertIsNone(denied.headers.get('access-control-allow-origin'))
            finally:
                importlib.reload(main)

if __name__=='__main__': unittest.main()

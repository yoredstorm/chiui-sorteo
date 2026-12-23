"""CHIHUI Sorteo MVP: one authoritative room, one server process."""
import asyncio
import hashlib
import json
import os
import re
import secrets
import sqlite3
import time
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Annotated, Literal
from fastapi import FastAPI, Header, HTTPException, WebSocket, WebSocketDisconnect, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

DATA = Path(os.getenv('CHIUI_DATA', './data'))
STATIC = Path(os.getenv('CHIUI_STATIC', './frontend/dist'))
COUNTDOWN_MS = 5000
SPIN_MIN_MS, SPIN_MAX_MS = 9000, 15000
REVEAL_LEAD_MS = 1000

def spin_total():
    # Two dice: most spins land near the middle, a few run short or long.
    half = (SPIN_MAX_MS - SPIN_MIN_MS) // 2
    return SPIN_MIN_MS + secrets.randbelow(half + 1) + secrets.randbelow(half + 1)

def brake_ms(total): return total * 3 // 5

def spin_offsets(total):
    return total - brake_ms(total) - REVEAL_LEAD_MS, total

def now_ms(): return time.time_ns() // 1_000_000

def cors_origins():
    origins=[]
    for raw in os.getenv('CHIUI_CORS_ORIGINS','').split(','):
        origin=raw.strip().rstrip('/')
        if origin and origin not in origins: origins.append(origin)
    return origins

def empty_branding(): return {'title':'','subtitle':'','accent':'','logo':None,'sponsors':[]}
def predictions_init(): return {'pending':{},'locked':None,'rev':0}

def summarize_predictions(votes, people, limit=3):
    counts = {}
    for pid in votes.values(): counts[pid] = counts.get(pid, 0) + 1
    ranked = [{'id':p['id'],'name':p['name'],'votes':counts[p['id']]} for p in people if counts.get(p['id'])]
    ranked.sort(key=lambda row: (-row['votes'], row['name'].casefold()))
    return ranked[:limit], len(votes)

def prediction_state(state, t, viewer, predictions):
    draw = state['draw']; status = phase(draw, t)
    finished = [h for h in state.get('history', []) if h['finish_at'] <= t]
    if status in ('WAITING', 'COMPLETED'):
        pool = eligible_people(state)
        pending = predictions['pending']
        top, total = summarize_predictions(pending, pool)
        result = None
        locked = predictions.get('locked')
        if status == 'COMPLETED' and draw and locked and locked.get('draw_id') == draw['id']:
            ltop, ltotal = summarize_predictions(locked['votes'], pool_people(state, draw))
            entry = next((h for h in reversed(state['history']) if h['id'] == draw['id']), None)
            winner = entry['winner'] if entry else None
            result = {'round': locked.get('round', len(finished)), 'total': ltotal, 'top': ltop,
                      'winner_id': winner['id'] if winner else '', 'winner_name': winner['name'] if winner else '',
                      'top_name': ltop[0]['name'] if ltop else None,
                      'matched': bool(ltop and winner and ltop[0]['id'] == winner['id'])}
        return {'open': True, 'round': len(finished) + 1, 'total': total, 'top': top,
                'my_vote': pending.get(viewer) if viewer else None, 'result': result}
    locked = predictions.get('locked')
    if not (draw and locked and locked.get('draw_id') == draw['id']): locked = None
    votes = locked['votes'] if locked else {}
    top, total = summarize_predictions(votes, pool_people(state, draw) if draw else [])
    return {'open': False, 'round': locked['round'] if locked else len(finished) + 1, 'total': total, 'top': top, 'my_vote': None, 'result': None}

def clear_predictions(predictions, clear_locked=True):
    predictions['pending'] = {}
    if clear_locked: predictions['locked'] = None
    predictions['rev'] += 1

IMAGE_URI = re.compile(r'^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$')

def seasonal_theme(month=None):
    """Seasonal default used only while the event has no explicit admin override."""
    m = month if month is not None else time.localtime().tm_mon
    return 'christmas' if m == 12 else 'halloween' if m == 10 else 'classic'

def initial(): return {'participants': [], 'draw': None, 'history': [], 'revision': 0, 'theme': seasonal_theme(), 'theme_auto': True, 'event_id': secrets.token_hex(12), 'unique_winners': False, 'prize': '', 'intensity': 'show', 'branding': empty_branding()}

class Store:
    def __init__(self, path):
        self.db = sqlite3.connect(path)
        self.db.execute('CREATE TABLE IF NOT EXISTS room (id INTEGER PRIMARY KEY, payload TEXT NOT NULL)')
        self.db.commit()
        row = self.db.execute('SELECT payload FROM room WHERE id=1').fetchone()
        self.state = json.loads(row[0]) if row else initial()
    def save(self, state):
        state['revision'] += 1
        with self.db:
            self.db.execute('INSERT INTO room VALUES (1,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload', (json.dumps(state),))
        self.state = state

def phase(draw, t):
    if not draw: return 'WAITING'
    if t < draw['spin_at']: return 'COUNTDOWN'
    if t < draw['land_at']: return 'SPINNING'
    if t < draw['finish_at']: return 'REVEALING'
    return 'COMPLETED'

def won_ids(state):
    won = set()
    for entry in state.get('history', []):
        winner = entry.get('winner') or {}
        if winner.get('id'): won.add(winner['id'])
    return won

def eligible_people(state):
    people = state['participants']
    if not state.get('unique_winners'): return list(people)
    won = won_ids(state)
    return [person for person in people if person['id'] not in won]

def pool_people(state, draw):
    people = {person['id']: person for person in state['participants']}
    ids = draw.get('pool')
    if not ids: return state['participants']
    ordered = []
    for pid in ids:
        person = people.get(pid)
        if not person: return state['participants']
        ordered.append(person)
    return ordered

def assign_participants(existing, names, aliases=None):
    used = set()
    chosen = []
    for index, name in enumerate(names):
        match = next((person for person in existing if person['name'] == name and person['id'] not in used), None)
        if match:
            used.add(match['id'])
        # Old clients that only send names keep any previously stored alias.
        if aliases is None:
            alias = match.get('alias', '') if match else ''
        else:
            alias = aliases[index].strip() if index < len(aliases) else ''
        person = {'id': match['id'] if match else secrets.token_hex(8), 'name': name}
        if alias: person['alias'] = alias
        chosen.append(person)
    return chosen

CROWD_TILE_LIMIT = 48

def crowd_token(visitor):
    return hashlib.sha256(('chiui-crowd:' + visitor).encode()).hexdigest()[:12]

def crowd_state(connections, visitor, mark_you):
    keys = sorted({
        crowd_token(item[0])
        for item in connections.values()
        if item[1] and not item[2]
    })
    shown = keys[:CROWD_TILE_LIMIT]
    you = crowd_token(visitor) if mark_you and visitor else None
    if you and you in keys and you not in shown:
        shown = sorted({*shown[:-1], you})
    tiles = [{'k': key, 'hue': int(key[:4], 16) % 360} for key in shown]
    return {'tiles': tiles, 'you': you if you in keys else None, 'total': len(keys)}

def public_state(state, viewers, t, screens=0):
    draw = state['draw']; status = phase(draw,t)
    visible = None
    if draw:
        visible = {k:v for k,v in draw.items() if k != 'winner_index'}
        if status in ('REVEALING','COMPLETED'):
            visible['winner_index'] = draw['winner_index']
        if status == 'COMPLETED':
            pool = pool_people(state, draw)
            idx = draw['winner_index']
            if isinstance(idx, int) and 0 <= idx < len(pool): visible['winner'] = pool[idx]
    auto_theme = bool(state.get('theme_auto', False))
    saved_theme = state.get('theme', 'classic')
    saved_valid = saved_theme in ('classic','christmas','halloween','birthday')
    resolved_theme = seasonal_theme() if auto_theme and saved_valid else (saved_theme if saved_valid else 'classic')
    raw_branding = state.get('branding') if isinstance(state.get('branding'), dict) else {}
    sponsors = raw_branding.get('sponsors') if isinstance(raw_branding.get('sponsors'), list) else []
    branding = {**empty_branding(), **{k:v for k,v in raw_branding.items() if k != 'sponsors'}, 'sponsors': sponsors[:3]}
    return {'revision':state['revision'], 'event_id':state.get('event_id','legacy'), 'status':status, 'participants':state['participants'], 'draw':visible,
            'history':[h for h in state['history'] if h['finish_at'] <= t], 'viewers':viewers, 'screens':screens, 'server_time':t, 'unique_winners':bool(state.get('unique_winners', False)),
            'theme':resolved_theme, 'theme_auto':auto_theme, 'prize':state.get('prize',''), 'intensity':state.get('intensity','show'), 'branding':branding}

@asynccontextmanager
async def lifespan(app):
    password = os.environ.get('CHIUI_ADMIN_PASSWORD','')
    if len(password) < 12: raise RuntimeError('Configure CHIUI_ADMIN_PASSWORD (at least 12 characters)')
    DATA.mkdir(parents=True,exist_ok=True)
    app.state.store = Store(DATA / 'chiui.sqlite3')
    app.state.lock = asyncio.Lock()
    app.state.connections = {}
    app.state.reactions = {'heart':0,'paw':0}
    app.state.replay = None
    app.state.predictions = predictions_init()
    yield
    app.state.store.db.close()

app = FastAPI(title='CHIHUI Sorteo', lifespan=lifespan)

CORS_ORIGINS = cors_origins()
if CORS_ORIGINS:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=CORS_ORIGINS,
        allow_methods=['GET','POST','PUT','OPTIONS'],
        allow_headers=['Authorization','Content-Type'],
        allow_credentials=False,
        max_age=600,
    )

def require_admin(authorization: Annotated[str | None, Header()] = None):
    expected = 'Bearer ' + os.environ['CHIUI_ADMIN_PASSWORD']
    if not authorization or not secrets.compare_digest(authorization.encode(),expected.encode()):
        raise HTTPException(401,'Credenciales inválidas')

class Theme(BaseModel):
    theme: Literal['classic','christmas','halloween','birthday' ]

@app.put('/api/admin/theme',dependencies=[Depends(require_admin)])
async def set_theme(body:Theme):
    async with app.state.lock:
        store=app.state.store; s=dict(store.state)
        if phase(s['draw'],now_ms()) not in ('WAITING','COMPLETED'): raise HTTPException(409,'Sorteo en curso')
        s['theme']=body.theme
        s['theme_auto']=False
        store.save(s)
    return {'ok':True}

class ThemeAuto(BaseModel):
    auto: bool

@app.put('/api/admin/theme-auto',dependencies=[Depends(require_admin)])
async def set_theme_auto(body:ThemeAuto):
    async with app.state.lock:
        store=app.state.store; s=dict(store.state)
        if phase(s['draw'],now_ms()) not in ('WAITING','COMPLETED'): raise HTTPException(409,'Sorteo en curso')
        if body.auto:
            s['theme_auto']=True; s['theme']=seasonal_theme()
        else:
            if s.get('theme_auto'): s['theme']=seasonal_theme()
            s['theme_auto']=False
        store.save(s)
    return {'ok':True}

class Prize(BaseModel):
    prize: str = Field(default='', max_length=80)

@app.put('/api/admin/prize',dependencies=[Depends(require_admin)])
async def set_prize(body:Prize):
    async with app.state.lock:
        store=app.state.store; s=dict(store.state)
        if phase(s['draw'],now_ms()) not in ('WAITING','COMPLETED'): raise HTTPException(409,'Sorteo en curso')
        s['prize']=' '.join(body.prize.split())
        store.save(s)
    return {'ok':True,'prize':s['prize']}

class Intensity(BaseModel):
    intensity: Literal['intimate','show','gala']

@app.put('/api/admin/intensity',dependencies=[Depends(require_admin)])
async def set_intensity(body:Intensity):
    async with app.state.lock:
        store=app.state.store; s=dict(store.state)
        if phase(s['draw'],now_ms()) not in ('WAITING','COMPLETED'): raise HTTPException(409,'Sorteo en curso')
        s['intensity']=body.intensity
        store.save(s)
    return {'ok':True,'intensity':s['intensity']}

class Sponsor(BaseModel):
    name: str = Field(default='', max_length=40)
    logo: str | None = None

class Branding(BaseModel):
    title: str = Field(default='', max_length=60)
    subtitle: str = Field(default='', max_length=90)
    accent: str = Field(default='', max_length=7)
    logo: str | None = None
    sponsors: list[Sponsor] = Field(default_factory=list, max_length=3)

def clean_image_uri(value, limit=350000):
    if value is None or value == '': return None
    if not isinstance(value, str) or len(value) > limit or not IMAGE_URI.match(value):
        raise HTTPException(422, 'Las imágenes deben ser PNG, JPEG o WebP válidas y ligeras')
    return value

@app.put('/api/admin/branding',dependencies=[Depends(require_admin)])
async def set_branding(body:Branding):
    accent = body.accent.strip()
    if accent and not re.match(r'^#[0-9a-fA-F]{6}$', accent):
        raise HTTPException(422, 'El color de marca debe tener formato #RRGGBB')
    sponsors = []
    for sponsor in body.sponsors:
        name = ' '.join(sponsor.name.split())
        logo = clean_image_uri(sponsor.logo)
        if name or logo: sponsors.append({'name': name, 'logo': logo})
    branding = {'title': ' '.join(body.title.split()), 'subtitle': ' '.join(body.subtitle.split()),
                'accent': accent.lower(), 'logo': clean_image_uri(body.logo), 'sponsors': sponsors[:3]}
    async with app.state.lock:
        store=app.state.store; s=dict(store.state)
        if phase(s['draw'],now_ms()) not in ('WAITING','COMPLETED'): raise HTTPException(409,'Sorteo en curso')
        s['branding']=branding
        store.save(s)
    return {'ok':True,'branding':branding}

@app.post('/api/admin/replay',dependencies=[Depends(require_admin)])
async def trigger_replay():
    async with app.state.lock:
        store=app.state.store; s=store.state; t=now_ms()
        if phase(s['draw'],t) != 'COMPLETED': raise HTTPException(409,'La repetición solo está disponible cuando termina una ronda')
        app.state.replay={'id':secrets.token_hex(6),'at':t}
    return {'ok':True,'replay_id':app.state.replay['id']}

class Rules(BaseModel):
    unique_winners: bool

@app.put('/api/admin/rules',dependencies=[Depends(require_admin)])
async def set_rules(body:Rules):
    async with app.state.lock:
        store=app.state.store; s=dict(store.state)
        if phase(s['draw'],now_ms()) not in ('WAITING','COMPLETED'): raise HTTPException(409,'Sorteo en curso')
        s['unique_winners']=body.unique_winners
        clear_predictions(app.state.predictions)
        store.save(s)
    return {'ok':True}

class ResetEvent(BaseModel):
    confirm: Literal[True]
    expected_revision: int = Field(ge=0)

@app.post('/api/admin/new-event',dependencies=[Depends(require_admin)])
async def new_event(body:ResetEvent):
    """Start a clean event, preserving theme, configuration and live connections."""
    async with app.state.lock:
        store = app.state.store
        s = dict(store.state)
        if phase(s['draw'],now_ms()) not in ('WAITING','COMPLETED'):
            raise HTTPException(409,'No puedes reiniciar mientras hay un sorteo en curso')
        if s['revision'] != body.expected_revision:
            raise HTTPException(409,'El evento cambió. Revisa los datos y confirma de nuevo')
        s.update(participants=[],draw=None,history=[],event_id=secrets.token_hex(12),prize='',intensity='show')
        store.save(s)
        app.state.reactions = {'heart':0,'paw':0}
        app.state.replay = None
        clear_predictions(app.state.predictions)
        return {'ok':True,'event_id':s['event_id'],'revision':s['revision']}

class Names(BaseModel):
    names: list[str] = Field(min_length=2,max_length=500)
    aliases: list[str] | None = None

@app.get('/api/health')
def health(): return {'ok':True}

@app.get('/api/admin/check',dependencies=[Depends(require_admin)])
def check(): return {'ok':True}

@app.put('/api/admin/participants',dependencies=[Depends(require_admin)])
async def participants(body:Names):
    names = [n.strip() for n in body.names]
    if any(not n or len(n)>80 for n in names): raise HTTPException(422,'Nombres de 1 a 80 caracteres')
    aliases = None
    if body.aliases is not None:
        if len(body.aliases) != len(names): raise HTTPException(422,'Cada nombre debe tener su alias correspondiente')
        aliases = [a.strip() for a in body.aliases]
        if any(len(a)>24 for a in aliases): raise HTTPException(422,'Los alias pueden tener hasta 24 caracteres')
    async with app.state.lock:
        store = app.state.store; s = dict(store.state)
        if phase(s['draw'],now_ms()) not in ('WAITING','COMPLETED'): raise HTTPException(409,'Sorteo en curso')
        s['participants'] = assign_participants(s['participants'], names, aliases)
        s['draw'] = None
        app.state.replay = None
        clear_predictions(app.state.predictions)
        store.save(s)
    return {'ok':True}

@app.post('/api/admin/start',dependencies=[Depends(require_admin)])
async def start():
    async with app.state.lock:
        store = app.state.store; s = dict(store.state); t = now_ms()
        if phase(s['draw'],t) not in ('WAITING','COMPLETED'): raise HTTPException(409,'Sorteo en curso')
        pool = eligible_people(s)
        if len(pool) < 2:
            if s.get('unique_winners'): raise HTTPException(422, f'Quedan {len(pool)} en la ruleta. Hacen falta al menos dos, o desactiva un premio por persona.')
            raise HTTPException(422,'Agrega al menos dos participantes')
        idx = secrets.randbelow(len(pool))
        land_off, finish_off = spin_offsets(spin_total())
        winner = pool[idx]
        d = {'id':secrets.token_hex(8),'spin_at':t+COUNTDOWN_MS,'land_at':t+COUNTDOWN_MS+land_off,
             'finish_at':t+COUNTDOWN_MS+finish_off,'winner_index':idx,'motion':'weighted-v3','pool':[person['id'] for person in pool],
             'prize':s.get('prize',''),'intensity':s.get('intensity','show')}
        s['draw'] = d
        s['history'] = [*s['history'], {'id':d['id'],'finish_at':d['finish_at'],'winner':winner,'prize':d['prize'],'intensity':d['intensity']}]
        predictions = app.state.predictions
        predictions['locked'] = {'draw_id':d['id'],'round':len(s['history']),'votes':dict(predictions['pending'])}
        predictions['pending'] = {}
        predictions['rev'] += 1
        app.state.replay = None
        store.save(s)
    return {'ok':True,'draw_id':d['id']}

@app.websocket('/ws/live')
async def live(ws:WebSocket):
    visitor = ws.query_params.get('visitor','')[:80]
    if not visitor: await ws.close(code=1008); return
    await ws.accept()
    key = secrets.token_hex(12); connections = app.state.connections
    mode = ws.query_params.get('mode')
    is_viewer = mode not in ('admin','host')
    is_screen = mode == 'screen'
    is_player = mode not in ('admin','host','screen')
    connections[key] = (visitor,is_viewer,is_screen)
    last = time.monotonic(); last_send = 0; previous = None; last_reaction = -100.0; last_predict = -100.0
    try:
        while True:
            t = now_ms()
            viewers = len({v for v,is_public,_ in connections.values() if is_public})
            screens = sum(1 for _,_,is_presentation in connections.values() if is_presentation)
            store_state = app.state.store.state
            state = public_state(store_state,viewers,t,screens)
            state['reactions'] = dict(app.state.reactions)
            predictions = app.state.predictions
            state['prediction'] = prediction_state(store_state,t,visitor,predictions)
            replay = app.state.replay
            active_replay = replay if replay and t - replay['at'] < 6500 else None
            state['replay'] = active_replay
            state['crowd'] = crowd_state(connections, visitor, is_player)
            replay_id = active_replay['id'] if active_replay else None
            crowd_sig = (state['crowd']['total'], state['crowd']['you'], tuple(tile['k'] for tile in state['crowd']['tiles']))
            signature = (state['revision'],state['status'],viewers,screens,*state['reactions'].values(),predictions['rev'],replay_id,crowd_sig)
            if signature != previous or time.monotonic()-last_send > 4:
                await asyncio.wait_for(ws.send_json(state),timeout=5)
                previous=signature; last_send=time.monotonic()
            if time.monotonic()-last > 30: break
            try:
                message = await asyncio.wait_for(ws.receive_text(),timeout=.5)
                last=time.monotonic()
                if is_viewer and message in ('reaction:heart','reaction:paw') and last-last_reaction >= 2:
                    app.state.reactions[message.split(':')[1]] += 1
                    last_reaction=last
                elif is_player and message.startswith('predict:') and last-last_predict >= .3:
                    pid = message.split(':',1)[1]
                    if phase(store_state['draw'],now_ms()) in ('WAITING','COMPLETED') and any(person['id']==pid for person in eligible_people(store_state)):
                        if predictions['pending'].get(visitor)!=pid:
                            predictions['pending'][visitor]=pid
                            predictions['rev'] += 1
                        last_predict=last
            except asyncio.TimeoutError: pass
    except (WebSocketDisconnect,RuntimeError,asyncio.TimeoutError): pass
    finally:
        connections.pop(key,None)
        try: await ws.close()
        except RuntimeError: pass

if (STATIC/'assets').exists(): app.mount('/assets',StaticFiles(directory=STATIC/'assets'),name='assets')
@app.get('/',include_in_schema=False)
@app.get('/live',include_in_schema=False)
@app.get('/screen',include_in_schema=False)
@app.get('/admin',include_in_schema=False)
@app.get('/presentador',include_in_schema=False)
def frontend():
    if not (STATIC/'index.html').exists(): raise HTTPException(503,'Compila el frontend primero')
    return FileResponse(STATIC/'index.html')

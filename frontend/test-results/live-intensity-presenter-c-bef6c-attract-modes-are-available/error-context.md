# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: live.spec.ts >> intensity, presenter, crowd and attract modes are available
- Location: e2e\live.spec.ts:240:1

# Error details

```
Error: expect(locator).toContainText(expected) failed

Locator: locator('.sponsor-strip')
Expected substring: "Café del Barrio"
Timeout: 5000ms
Error: element(s) not found

Call log:
  - Expect "toContainText" locator('.sponsor-strip') with timeout 5000ms
  - waiting for locator('.sponsor-strip')

```

```yaml
- main:
  - text: EN DIRECTO
  - status: "Tenemos ganador: Perlita"
  - text: Gala CHIHUI 2026 Premios de la comunidad Ganador Ronda 1
  - heading "Perlita" [level=1]
  - paragraph: "Premio: Bicicleta roja"
  - paragraph: Elegido entre 5 participantes
  - paragraph: Con el apoyo de Café del Barrio
```

# Test source

```ts
  174 |   await admin.getByLabel('Temática del escenario').selectOption(theme);
  175 |   await expect(mobile.locator('.app-theme')).toHaveAttribute('data-theme',theme);
  176 |   await expect(mobile.getByRole('button',{name:'Compartir ganador'})).toBeVisible();
  177 |  }
  178 | 
  179 |  // Starting a fresh event requires explicit confirmation and preserves theme/rule.
  180 |  await admin.getByRole('button',{name:'Nuevo evento'}).click();
  181 |  await expect(admin.getByText('¿Empezar desde cero?')).toBeVisible();
  182 |  await admin.getByRole('button',{name:'Cancelar',exact:true}).click();
  183 |  await expect(admin.locator('.history-latest strong')).toHaveText(winner);
  184 |  await admin.getByRole('button',{name:'Nuevo evento'}).click();
  185 |  await admin.getByRole('button',{name:'Borrar y empezar'}).click();
  186 |  await expect(mobile.getByText('Participantes (0)')).toBeVisible({timeout:15000});
  187 |  await expect(admin.getByLabel('Participantes (uno por línea)')).toHaveValue('');
  188 |  await expect(admin.locator('.history-entry')).toHaveCount(0);
  189 |  await expect(admin.locator('#prize-input')).toHaveValue('');
  190 |  await expect(admin.locator('.pilot')).toContainText('Ronda 1 · 0 en juego');
  191 |  for(const page of pages)await expect(page.locator('.winner-result')).toHaveCount(0);
  192 |  await expect(mobile.locator('.app-theme')).toHaveAttribute('data-theme','christmas');
  193 |  await expect(screen.locator('.screen-join svg.qr-code')).toBeVisible({timeout:10000});
  194 | 
  195 |  await admin.getByLabel('Participantes (uno por línea)').fill('Nuevo A\nNuevo B');
  196 |  await admin.getByRole('button',{name:'Guardar participantes'}).click();
  197 |  await expect(mobile.getByText('Participantes (2)')).toBeVisible({timeout:15000});
  198 |  expect(errors).toEqual([]);
  199 |  await Promise.all(pages.map(page=>page.close()));
  200 | });
  201 | 
  202 | test('presentation rehearsal and clean mode are local and clearly marked',async({browser})=>{
  203 |  test.setTimeout(90000);
  204 |  const errors:string[]=[];
  205 |  const rehearsal=await browser.newPage({viewport:{width:1280,height:800}});
  206 |  rehearsal.on('pageerror',error=>errors.push(error.message));
  207 |  await rehearsal.addInitScript(()=>{
  208 |   const phases:string[]=[];(window as unknown as {__phases:string[]}).__phases=phases;
  209 |   const watch=()=>{const el=document.querySelector('main.stage');if(!el){requestAnimationFrame(watch);return;}const record=()=>{const phase=el.getAttribute('data-phase');if(phase&&phases[phases.length-1]!==phase)phases.push(phase);};record();new MutationObserver(record).observe(el,{attributes:true,attributeFilter:['data-phase']});};
  210 |   if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',watch);else watch();
  211 |  });
  212 |  await rehearsal.goto('/screen?ensayo=1&tema=classic');
  213 |  await expect(rehearsal.locator('.rehearsal-badge')).toContainText('ENSAYO');
  214 |  await expect(rehearsal.locator('header')).toHaveCount(0);
  215 |  await expect(rehearsal.locator('.screen-join')).toHaveCount(0);
  216 |  await expect(rehearsal.locator('.app-theme')).toHaveAttribute('data-theme','classic');
  217 |  await expect(rehearsal.locator('main.stage[data-hush="1"]')).toBeVisible({timeout:25000});
  218 |  await expect(rehearsal.locator('.winner-result')).toBeVisible({timeout:30000});
  219 |  await expect.poll(()=>rehearsal.evaluate(()=>(window as unknown as {__phases:string[]}).__phases)).toEqual(expect.arrayContaining(['bridge','countdown','spinning']));
  220 |  await expect(rehearsal.locator('.winner-prize')).toHaveText('Premio: Bicicleta de práctica');
  221 |  await expect(rehearsal.getByRole('button',{name:'Compartir ganador'})).toHaveCount(0);
  222 |  await rehearsal.getByRole('button',{name:'Repetir ensayo'}).click();
  223 |  await expect(rehearsal.locator('main.stage[data-phase=bridge]')).toBeVisible({timeout:8000});
  224 |  await rehearsal.close();
  225 | 
  226 |  const clean=await browser.newPage({viewport:{width:1280,height:800}});
  227 |  clean.on('pageerror',error=>errors.push(error.message));
  228 |  await clean.goto('/screen?clean=1');
  229 |  await expect(clean.locator('.app-theme')).toHaveClass(/mode-clean/);
  230 |  await expect(clean.locator('header')).toHaveCount(0);
  231 |  await expect(clean.locator('.ambient')).toHaveCount(0);
  232 |  await expect(clean.locator('.screen-brand')).toBeHidden();
  233 |  await expect(clean.locator('.screen-join')).toHaveCount(0);
  234 |  const backgrounds=await clean.evaluate(()=>[document.documentElement,document.body,document.querySelector('.app-theme')].map(el=>getComputedStyle(el as HTMLElement).backgroundColor));
  235 |  expect(backgrounds.every(color=>color==='rgba(0, 0, 0, 0)'||color==='transparent')).toBeTruthy();
  236 |  expect(errors).toEqual([]);
  237 |  await clean.close();
  238 | });
  239 | 
  240 | test('intensity, presenter, crowd and attract modes are available',async({browser})=>{
  241 |  test.setTimeout(120000);
  242 |  const errors:string[]=[];
  243 |  const admin=await browser.newPage({viewport:{width:1280,height:900}});
  244 |  admin.on('pageerror',error=>errors.push(error.message));
  245 |  await admin.goto('/admin');
  246 |  await admin.getByLabel('Contraseña de administrador').fill('ci-only-test-password');
  247 |  await admin.getByRole('button',{name:'Ingresar',exact:true}).click();
  248 |  const gala=admin.getByRole('button',{name:'Gran final',exact:true});
  249 |  await expect(gala).toBeVisible();
  250 |  await gala.click();
  251 |  await expect(gala).toHaveAttribute('aria-pressed','true',{timeout:15000});
  252 |  // Event branding: title, subtitle, custom color, logo and a sponsor.
  253 |  await admin.getByLabel('Nombre del evento').fill('Gala CHIHUI 2026');
  254 |  await admin.getByLabel('Subtítulo').fill('Premios de la comunidad');
  255 |  await admin.getByLabel('Color de marca').evaluate(el=>{
  256 |   const input=el as HTMLInputElement;
  257 |   const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')?.set;
  258 |   setter?.call(input,'#22ccaa');
  259 |   input.dispatchEvent(new Event('input',{bubbles:true}));
  260 |   input.dispatchEvent(new Event('change',{bubbles:true}));
  261 |  });
  262 |  await admin.locator('#branding-logo').setInputFiles(LOGO_PATH);
  263 |  await expect(admin.locator('.branding-logo-preview')).toBeVisible();
  264 |  await admin.getByRole('button',{name:'Añadir patrocinador'}).click();
  265 |  await admin.getByLabel('Nombre del patrocinador 1').fill('Café del Barrio');
  266 |  await expect(admin.getByRole('button',{name:'Guardar marca'})).toBeEnabled();
  267 |  await admin.getByRole('button',{name:'Guardar marca'}).click();
  268 |  await expect(admin.locator('.branding-panel .inline-note')).toContainText('Marca guardada',{timeout:15000});
  269 |  const branded=await browser.newPage({viewport:{width:1280,height:800}});
  270 |  branded.on('pageerror',error=>errors.push(error.message));
  271 |  await branded.goto('/screen?atraccion=999');
  272 |  await expect(branded.locator('.screen-brand')).toContainText('Gala CHIHUI 2026',{timeout:15000});
  273 |  await expect(branded.locator('.screen-brand')).toContainText(/Premios de la comunidad/i);
> 274 |  await expect(branded.locator('.sponsor-strip')).toContainText('Café del Barrio');
      |                                                  ^ Error: expect(locator).toContainText(expected) failed
  275 |  await expect.poll(()=>branded.locator('.screen-brand b').evaluate(el=>getComputedStyle(el).color)).toBe('rgb(34, 204, 170)');
  276 |  const guide=admin.getByRole('dialog',{name:'Guion del animador'});
  277 |  await admin.getByRole('button',{name:'Guion del animador',exact:true}).click();
  278 |  await expect(guide).toBeVisible();
  279 |  await expect(guide.locator('svg.qr-code')).toBeVisible();
  280 |  await expect(guide).toContainText('/presentador');
  281 |  await guide.getByRole('button',{name:'Cerrar guion del animador'}).click();
  282 |  await expect(guide).toHaveCount(0);
  283 |  await admin.close();
  284 | 
  285 |  const host=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  286 |  host.on('pageerror',error=>errors.push(error.message));
  287 |  await host.goto('/presentador');
  288 |  await expect(host.locator('.host-readonly')).toHaveText('SOLO LECTURA');
  289 |  await expect(host.locator('.host-event-brand strong')).toHaveText('Gala CHIHUI 2026');
  290 |  await expect(host.locator('.host-foot')).toContainText('Café del Barrio');
  291 |  await expect(host.locator('.host-now')).toContainText('AHORA');
  292 |  await expect(host.locator('.host-now')).toContainText('Da la bienvenida');
  293 |  await expect(host.locator('.host-progress')).toContainText('Espera');
  294 |  await host.locator('.host-script summary').click();
  295 |  await expect(host.locator('.host-script ol li').first()).toBeVisible();
  296 |  await host.close();
  297 | 
  298 |  const live=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  299 |  live.on('pageerror',error=>errors.push(error.message));
  300 |  await live.goto('/live');
  301 |  await live.bringToFront();
  302 |  // Crowd prediction: one advisory vote per visitor updates the presentation tally.
  303 |  await expect(live.locator('.prediction-cta')).toContainText('¿Quién crees que gana?',{timeout:20000});
  304 |  await live.locator('.prediction-cta').click();
  305 |  const porra=live.getByRole('dialog',{name:'¿Quién crees que gana?'});
  306 |  await expect(porra).toBeVisible();
  307 |  await expect(porra).toContainText('Un voto por persona y ronda');
  308 |  await porra.getByRole('button',{name:'Nuevo A',exact:true}).click();
  309 |  await expect(live.locator('.prediction-cta')).toContainText('Tu porra: Nuevo A',{timeout:15000});
  310 |  await expect(porra.locator('.prediction-status')).toContainText('Tu voto: Nuevo A');
  311 |  await porra.getByRole('button',{name:'Listo',exact:true}).click();
  312 |  await expect(porra).toHaveCount(0);
  313 |  await expect(branded.locator('.prediction-tally')).toContainText('La grada cree que gana',{timeout:15000});
  314 |  await expect(branded.locator('.prediction-tally')).toContainText('Nuevo A');
  315 |  await branded.close();
  316 |  await live.locator('.crowd-invite').click();
  317 |  const intro=live.locator('.crowd-intro-card');
  318 |  await expect(intro).toBeVisible();
  319 |  await expect(intro).toContainText('La rueda, en tu móvil');
  320 |  await intro.getByRole('button',{name:'Activar modo hinchada'}).click();
  321 |  const crowd=live.locator('.crowd-mode');
  322 |  await expect(crowd).toBeVisible();
  323 |  await expect(crowd.locator('.crowd-mode-label')).toContainText('MODO HINCHADA');
  324 |  await expect(crowd.locator('.crowd-cue')).toHaveText('Guarda tu móvil');
  325 |  await expect(crowd.locator('.crowd-reactions')).toBeVisible();
  326 |  await crowd.getByRole('button',{name:'Salir',exact:true}).click();
  327 |  await expect(crowd).toHaveCount(0);
  328 |  await live.close();
  329 | 
  330 |  const screen=await browser.newPage({viewport:{width:1280,height:800}});
  331 |  screen.on('pageerror',error=>errors.push(error.message));
  332 |  await screen.goto('/screen?atraccion=1');
  333 |  await screen.bringToFront();
  334 |  const attract=screen.locator('.attract-mode');
  335 |  await expect(attract).toBeVisible({timeout:8000});
  336 |  await expect(attract).toContainText('Escanea el QR');
  337 |  await expect(attract).toContainText('Gala CHIHUI 2026');
  338 |  await expect(attract).toContainText('Café del Barrio');
  339 |  await screen.close();
  340 |  expect(errors).toEqual([]);
  341 | });
  342 | 
```
# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: live.spec.ts >> admin, live and presentation viewers share the same ritual result
- Location: e2e\live.spec.ts:8:1

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: locator('.replay-skip')
Expected: visible
Timeout: 5000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" locator('.replay-skip') with timeout 5000ms
  - waiting for locator('.replay-skip')

```

```yaml
- banner:
  - img "Amigos Chihuis"
  - text: CHIHUI SORTEO EN VIVO · 3 conectados
- main:
  - status: "Tenemos ganador: Perlita"
  - text: Ganador Ronda 1
  - heading "Perlita" [level=1]
  - paragraph: "Premio: Bicicleta roja"
  - paragraph: Elegido entre 5 participantes
  - img "Mosaico de la sala, 1 luz": La sala 1 Tú eres esta luz
  - button "Compartir ganador"
  - button "¿Quién gana la ronda 2?"
  - button "Activar sonido"
  - button "Enviar corazón": "1"
  - button "Enviar huellita": "0"
  - group: Participantes (5) 4 en la ruleta · 1 ya ganaron
  - text: ● Conexión en directo · Resultados oficiales
- button "Modo hinchada"
```

# Test source

```ts
  39  |  await expect(admin.locator('.pilot-chips')).toContainText('Pantalla conectada',{timeout:15000});
  40  | 
  41  |  const rule=admin.getByRole('button',{name:/Un premio por persona/});
  42  |  if(await rule.getAttribute('aria-pressed')!=='true')await rule.click();
  43  |  await expect(rule).toHaveAttribute('aria-pressed','true',{timeout:15000});
  44  | 
  45  |  await admin.getByLabel('Participantes (uno por línea)').fill('Kira\nGizmito\nPerlita\nRiu');
  46  |  await expect(admin.locator('.participants-panel .draft-meta')).toContainText('5 participantes');
  47  |  await expect(admin.locator('.participants-panel .draft-meta')).toContainText('Cambios sin guardar');
  48  |  await admin.getByRole('button',{name:'Guardar participantes'}).click();
  49  |  await expect(admin.locator('.participants-panel .inline-note')).toContainText('Lista guardada');
  50  |  await expect(mobile.getByText('Participantes (5)')).toBeVisible({timeout:15000});
  51  |  await expect(screen.locator('.crowd-mosaic')).toBeVisible({timeout:15000});
  52  |  await expect(screen.locator('.crowd-mosaic')).toContainText('La sala');
  53  |  await expect(mobile.locator('.crowd-mosaic')).toContainText('Tú eres esta luz');
  54  | 
  55  |  await admin.locator('#prize-input').fill('Bicicleta roja');
  56  |  await expect(admin.locator('.round-panel .meta-dirty')).toContainText('Premio sin guardar');
  57  |  await expect(admin.getByRole('button',{name:'Guardar participantes'})).toBeDisabled();
  58  | 
  59  |  // Audience reaction: counter updates and a visible float reaches the presentation screen.
  60  |  await mobile.getByRole('button',{name:'Enviar corazón'}).click();
  61  |  await expect(mobile.getByRole('button',{name:'Enviar corazón'})).toContainText('1');
  62  |  await expect.poll(()=>screen.locator('.reaction-float').count(),{timeout:6000}).toBeGreaterThan(0);
  63  | 
  64  |  await admin.bringToFront();
  65  |  await admin.getByRole('button',{name:'Iniciar ronda 1',exact:true}).click();
  66  |  const confirmation=admin.locator('.pilot-confirm');
  67  |  await expect(confirmation).toBeVisible();
  68  |  await expect(confirmation).toContainText('5 participantes en la ruleta');
  69  |  await expect(confirmation).toContainText('Premio: Bicicleta roja');
  70  |  // Record every visual phase on the viewer, even the short bridge/countdown transitions.
  71  |  await mobile.evaluate(()=>{
  72  |   const stage=document.querySelector('main.stage');
  73  |   const phases:string[]=[stage?.getAttribute('data-phase')??''];
  74  |   (window as unknown as {__phases:string[]}).__phases=phases;
  75  |   if(stage)new MutationObserver(()=>{const phase=stage.getAttribute('data-phase');if(phase&&phases[phases.length-1]!==phase)phases.push(phase)}).observe(stage,{attributes:true,attributeFilter:['data-phase']});
  76  |  });
  77  |  await confirmation.getByRole('button',{name:'Confirmar e iniciar ronda 1'}).click();
  78  | 
  79  |  // The cabin becomes the live round view; the ritual runs on every viewer.
  80  |  await expect(admin.locator('.admin-workspace')).toHaveClass(/is-live/,{timeout:15000});
  81  |  await expect(admin.locator('.admin-controls')).toBeHidden({timeout:15000});
  82  |  await expect.poll(()=>mobile.evaluate(()=>(window as unknown as {__phases:string[]}).__phases),{timeout:20000}).toEqual(expect.arrayContaining(['bridge','countdown','spinning']));
  83  |  await expect(mobile.locator('main.stage[data-hush="1"]')).toBeVisible({timeout:25000});
  84  |  await expect(screen.locator('.hush-ritual')).toBeVisible();
  85  |  const nearMiss=mobile.locator('.near-miss').waitFor({timeout:60000});
  86  | 
  87  |  for(const page of pages)await expect(page.locator('.winner-result')).toBeVisible({timeout:60000});
  88  |  await nearMiss;
  89  |  const winner=await admin.locator('.winner-result').innerText();
  90  |  expect(NAMES).toContain(winner);
  91  |  for(const page of [mobile,screen,landscape]){
  92  |   await expect(page.locator('.winner-result')).toHaveText(winner);
  93  |   await expect(page.locator('.winner-prize')).toHaveText('Premio: Bicicleta roja');
  94  |  }
  95  |  await expect(admin.locator('.winner-prize')).toHaveText('Premio: Bicicleta roja');
  96  |  // Gradient-clipped names need room for ascenders, accents and descenders.
  97  |  for(const page of [mobile,landscape]){
  98  |   const nameBox=await page.locator('.winner-result').evaluate(el=>{const s=getComputedStyle(el);return {font:parseFloat(s.fontSize),line:parseFloat(s.lineHeight),paddingTop:parseFloat(s.paddingTop),paddingBottom:parseFloat(s.paddingBottom)}});
  99  |   expect(nameBox.line).toBeGreaterThanOrEqual(nameBox.font*1.03);
  100 |   expect(nameBox.paddingTop).toBeGreaterThanOrEqual(nameBox.font*.06);
  101 |   expect(nameBox.paddingBottom).toBeGreaterThanOrEqual(nameBox.font*.16);
  102 |  }
  103 |  // Presentation is chrome-free; live keeps the share action and the cabin does not duplicate it.
  104 |  await expect(screen.locator('header')).toHaveCount(0);
  105 |  await expect(screen.getByRole('button',{name:'Compartir ganador'})).toHaveCount(0);
  106 |  await expect(screen.getByRole('button',{name:'Enviar corazón'})).toHaveCount(0);
  107 |  await expect(screen.locator('.participant-directory')).toHaveCount(0);
  108 |  await expect(screen.locator('.screen-join')).toHaveCount(0);
  109 |  await expect(mobile.getByRole('button',{name:'Compartir ganador'})).toBeVisible();
  110 |  await expect(admin.getByRole('button',{name:'Compartir ganador'})).toHaveCount(0);
  111 |  for(const page of pages)expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();
  112 | 
  113 |  // One full card render in the browser verifies the prize, alt text and PNG download.
  114 |  const dialog=mobile.getByRole('dialog',{name:'Comparte la alegría'});
  115 |  await mobile.getByRole('button',{name:'Compartir ganador'}).click();
  116 |  await expect(dialog).toBeVisible();
  117 |  const preview=dialog.locator('.share-preview-image');
  118 |  await expect(preview).toBeVisible({timeout:20000});
  119 |  await expect(preview).toHaveAttribute('alt',`Tarjeta de ganador: ${winner} · Premio: Bicicleta roja`);
  120 |  await expect.poll(()=>preview.evaluate((img:HTMLImageElement)=>[img.naturalWidth,img.naturalHeight])).toEqual([1080,1350]);
  121 |  const downloaded=mobile.waitForEvent('download');
  122 |  await dialog.getByRole('button',{name:'Descargar PNG'}).click();
  123 |  expect((await downloaded).suggestedFilename()).toBe('chihui-ganador.png');
  124 |  await dialog.getByRole('button',{name:'Cerrar vista previa'}).click();
  125 |  await expect(dialog).toHaveCount(0);
  126 | 
  127 |  // Instant replay: an ephemeral slow-motion local reconstruction on every screen.
  128 |  await admin.bringToFront();
  129 |  await expect(admin.locator('.pilot-replay')).toBeVisible();
  130 |  await admin.locator('.pilot-replay').click();
  131 |  await Promise.all([
  132 |   expect(screen.locator('.replay-overlay')).toBeVisible({timeout:15000}),
  133 |   expect(mobile.locator('.replay-overlay')).toBeVisible({timeout:15000})
  134 |  ]);
  135 |  await expect(screen.locator('.replay-lower')).toContainText(winner);
  136 |  await expect(screen.locator('.replay-bug')).toContainText('REPLAY');
  137 |  await expect(screen.locator('.replay-bug')).toContainText('CÁMARA LENTA');
  138 |  await expect(screen.locator('.replay-skip')).toHaveCount(0);
> 139 |  await expect(mobile.locator('.replay-skip')).toBeVisible();
      |                                               ^ Error: expect(locator).toBeVisible() failed
  140 |  await mobile.getByRole('button',{name:'Volver al ganador'}).click();
  141 |  await expect(mobile.locator('.replay-overlay')).toHaveCount(0);
  142 |  await expect(screen.locator('.replay-overlay')).toHaveCount(0,{timeout:12000});
  143 |  await expect(admin.locator('.replay-overlay')).toHaveCount(0,{timeout:10000});
  144 | 
  145 |  // From the live winner view the pilot prepares the next round and returns to the cabin.
  146 |  await admin.locator('.pilot-start').click();
  147 |  await expect(admin.locator('.admin-workspace')).toHaveClass(/is-setup/);
  148 |  await expect(admin.locator('.pilot')).toContainText('Ronda 1 completada');
  149 |  await expect(admin.locator('.history-latest strong')).toHaveText(winner);
  150 |  await expect(admin.locator('.history-latest .history-prize')).toHaveText('Bicicleta roja');
  151 |  await expect(admin.locator('.history-entry').first()).toContainText('Bicicleta roja');
  152 |  const search=admin.getByLabel('Buscar ganador');
  153 |  await search.fill('Bicicleta');
  154 |  await expect(admin.locator('.history-entry').first()).toContainText(winner);
  155 |  await search.fill('');
  156 | 
  157 |  const [csvDownload]=await Promise.all([admin.waitForEvent('download'),admin.locator('.history-export').click()]);
  158 |  const csv=fs.readFileSync(await csvDownload.path(),'utf8');
  159 |  expect(csv).toContain('Ronda,Ganador,Fecha UTC,Premio');
  160 |  expect(csv).toContain('"Bicicleta roja"');
  161 |  expect(csv).toContain(`"${winner}"`);
  162 | 
  163 |  await admin.getByRole('button',{name:'Abrir acta del evento'}).click();
  164 |  const acta=admin.getByRole('dialog',{name:'Acta del evento'});
  165 |  await expect(acta).toBeVisible();
  166 |  await expect(acta.locator('.acta-card img').first()).toBeVisible({timeout:20000});
  167 |  await expect(acta).toContainText('Bicicleta roja');
  168 |  await expect(acta).toContainText('1 ganador único');
  169 |  await acta.getByRole('button',{name:'Cerrar',exact:true}).click();
  170 |  await expect(acta).toHaveCount(0);
  171 | 
  172 |  // Theme changes stay synchronized with the public view; the share button survives each theme.
  173 |  for(const theme of ['classic','birthday','halloween','christmas']){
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
```
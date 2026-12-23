import {test,expect} from '@playwright/test';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';

const NAMES=['Kira','Gizmito','Perlita','Riu','María Fernanda Pimentel de los Santos'];
const LOGO_PATH=fileURLToPath(new URL('../src/assets/amigos-chihuis.webp',import.meta.url));

test('admin, live and presentation viewers share the same ritual result',async({browser})=>{
 test.setTimeout(720000);
 const admin=await browser.newPage({viewport:{width:1280,height:900}});
 const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const landscape=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true});
 const screen=await browser.newPage({viewport:{width:1280,height:800}});
 const pages=[admin,mobile,landscape,screen] as const;
 const errors:string[]=[];
 for(const page of pages)page.on('pageerror',error=>errors.push(error.message));
 await Promise.all([admin.goto('/admin'),mobile.goto('/live'),landscape.goto('/screen'),screen.goto('/screen')]);
 await admin.getByLabel('Contraseña de administrador').fill('ci-only-test-password');
 await admin.getByRole('button',{name:'Ingresar',exact:true}).click();
 await expect(admin.locator('.brand')).toContainText('CHIHUI');

 await expect(admin.getByLabel('Temática del escenario').locator('option')).toHaveCount(4);
 const autoTheme=admin.getByRole('button',{name:/Tema automático/});
 await expect(autoTheme).toHaveAttribute('aria-pressed','true');
 for(const theme of ['birthday','halloween','christmas']){
  await admin.getByLabel('Temática del escenario').selectOption(theme);
  await expect(mobile.locator('.app-theme')).toHaveAttribute('data-theme',theme);
 }
 await expect(mobile.locator('.app-theme')).toHaveAttribute('style',/--stage-background:\s*#10271f/);
 await expect(autoTheme).toHaveAttribute('aria-pressed','false');
 await autoTheme.click(); await expect(autoTheme).toHaveAttribute('aria-pressed','true');
 await autoTheme.click(); await expect(autoTheme).toHaveAttribute('aria-pressed','false');
 await admin.getByLabel('Temática del escenario').selectOption('christmas');
 await expect(mobile.locator('.app-theme')).toHaveAttribute('data-theme','christmas');

 // Presentation mode: no site header, QR to join while waiting, screen counted in the pilot.
 await expect(screen.locator('header')).toHaveCount(0);
 await expect(screen.locator('.screen-join svg.qr-code')).toBeVisible();
 await expect(admin.locator('.pilot-chips')).toContainText('Pantalla conectada',{timeout:15000});

 const rule=admin.getByRole('button',{name:/Un premio por persona/});
 if(await rule.getAttribute('aria-pressed')!=='true')await rule.click();
 await expect(rule).toHaveAttribute('aria-pressed','true',{timeout:15000});

 await admin.getByLabel('Participantes (uno por línea)').fill('Kira\nGizmito\nPerlita\nRiu\nMaría Fernanda Pimentel de los Santos | María P.');
 await expect(admin.locator('.participants-panel .draft-meta')).toContainText('5 participantes');
 await expect(admin.locator('.participants-panel .draft-meta')).toContainText('Cambios sin guardar');
 await admin.getByRole('button',{name:'Guardar participantes'}).click();
 await expect(admin.locator('.participants-panel .inline-note')).toContainText('Lista guardada');
 await expect(mobile.getByText('Participantes (5)')).toBeVisible({timeout:15000});
 await expect(screen.locator('.crowd-mosaic')).toBeVisible({timeout:15000});
 await expect(screen.locator('.crowd-mosaic')).toContainText('La sala');
 await expect(mobile.locator('.crowd-mosaic')).toContainText('Tú eres esta luz');

 await admin.locator('#prize-input').fill('Bicicleta roja');
 await expect(admin.locator('.round-panel .meta-dirty')).toContainText('Premio sin guardar');
 await expect(admin.getByRole('button',{name:'Guardar participantes'})).toBeDisabled();

 // Audience reaction: counter updates and a visible float reaches the presentation screen.
 await mobile.getByRole('button',{name:'Enviar corazón'}).click();
 await expect(mobile.getByRole('button',{name:'Enviar corazón'})).toContainText('1');
 await expect.poll(()=>screen.locator('.reaction-float').count(),{timeout:6000}).toBeGreaterThan(0);

 await admin.bringToFront();
 await admin.getByRole('button',{name:'Iniciar ronda 1',exact:true}).click();
 const confirmation=admin.locator('.pilot-confirm');
 await expect(confirmation).toBeVisible();
 await expect(confirmation).toContainText('5 participantes en la ruleta');
 await expect(confirmation).toContainText('Premio: Bicicleta roja');
 // Record every visual phase on the viewer, even the short bridge/countdown transitions.
 await mobile.evaluate(()=>{
  const stage=document.querySelector('main.stage');
  const phases:string[]=[stage?.getAttribute('data-phase')??''];
  (window as unknown as {__phases:string[]}).__phases=phases;
  if(stage)new MutationObserver(()=>{const phase=stage.getAttribute('data-phase');if(phase&&phases[phases.length-1]!==phase)phases.push(phase)}).observe(stage,{attributes:true,attributeFilter:['data-phase']});
 });
 await confirmation.getByRole('button',{name:'Confirmar e iniciar ronda 1'}).click();

 // The cabin becomes the live round view; the ritual runs on every viewer.
 await expect(admin.locator('.admin-workspace')).toHaveClass(/is-live/,{timeout:15000});
 await expect(admin.locator('.admin-controls')).toBeHidden({timeout:15000});
 await expect.poll(()=>mobile.evaluate(()=>(window as unknown as {__phases:string[]}).__phases),{timeout:20000}).toEqual(expect.arrayContaining(['bridge','countdown','spinning']));
 await expect(mobile.locator('main.stage[data-hush="1"]')).toBeVisible({timeout:25000});
 await expect(screen.locator('.hush-ritual')).toBeVisible();
 const nearMiss=mobile.locator('.near-miss').waitFor({timeout:60000});

 for(const page of pages)await expect(page.locator('.winner-result')).toBeVisible({timeout:60000});
 await nearMiss;
 const winner=await admin.locator('.winner-result').innerText();
 expect(NAMES).toContain(winner);
 for(const page of [mobile,screen,landscape]){
  await expect(page.locator('.winner-result')).toHaveText(winner);
  await expect(page.locator('.winner-prize')).toHaveText('Premio: Bicicleta roja');
 }
 await expect(admin.locator('.winner-prize')).toHaveText('Premio: Bicicleta roja');
 // Gradient-clipped names need room for ascenders, accents and descenders.
 for(const page of [mobile,landscape]){
  const nameBox=await page.locator('.winner-result').evaluate(el=>{const s=getComputedStyle(el);return {font:parseFloat(s.fontSize),line:parseFloat(s.lineHeight),paddingTop:parseFloat(s.paddingTop),paddingBottom:parseFloat(s.paddingBottom)}});
  expect(nameBox.line).toBeGreaterThanOrEqual(nameBox.font*1.03);
  expect(nameBox.paddingTop).toBeGreaterThanOrEqual(nameBox.font*.06);
  expect(nameBox.paddingBottom).toBeGreaterThanOrEqual(nameBox.font*.16);
 }
 // Presentation is chrome-free; live keeps the share action and the cabin does not duplicate it.
 await expect(screen.locator('header')).toHaveCount(0);
 await expect(screen.getByRole('button',{name:'Compartir ganador'})).toHaveCount(0);
 await expect(screen.getByRole('button',{name:'Enviar corazón'})).toHaveCount(0);
 await expect(screen.locator('.participant-directory')).toHaveCount(0);
 await expect(screen.locator('.screen-join')).toHaveCount(0);
 await expect(mobile.getByRole('button',{name:'Compartir ganador'})).toBeVisible();
 await expect(admin.getByRole('button',{name:'Compartir ganador'})).toHaveCount(0);
 for(const page of pages)expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();

 // One full card render in the browser verifies the prize, alt text and PNG download.
 const dialog=mobile.getByRole('dialog',{name:'Comparte la alegría'});
 await mobile.getByRole('button',{name:'Compartir ganador'}).click();
 await expect(dialog).toBeVisible();
 const preview=dialog.locator('.share-preview-image');
 await expect(preview).toBeVisible({timeout:20000});
 await expect(preview).toHaveAttribute('alt',`Tarjeta de ganador: ${winner} · Premio: Bicicleta roja`);
 await expect.poll(()=>preview.evaluate((img:HTMLImageElement)=>[img.naturalWidth,img.naturalHeight])).toEqual([1080,1350]);
 const downloaded=mobile.waitForEvent('download');
 await dialog.getByRole('button',{name:'Descargar PNG'}).click();
 expect((await downloaded).suggestedFilename()).toBe('chihui-ganador.png');
 await dialog.getByRole('button',{name:'Cerrar vista previa'}).click();
 await expect(dialog).toHaveCount(0);

 // Instant replay: an ephemeral slow-motion local reconstruction on every screen.
 await admin.bringToFront();
 await expect(admin.locator('.pilot-replay')).toBeVisible();
 await admin.locator('.pilot-replay').click();
 await Promise.all([
  expect(screen.locator('.replay-overlay')).toBeVisible({timeout:15000}),
  expect(mobile.locator('.replay-overlay')).toBeVisible({timeout:15000})
 ]);
 await expect(screen.locator('.replay-lower')).toContainText(winner);
 await expect(screen.locator('.replay-bug')).toContainText('REPLAY');
 await expect(screen.locator('.replay-bug')).toContainText('CÁMARA LENTA');
 await expect(screen.locator('.replay-skip')).toHaveCount(0);
 await expect(mobile.locator('.replay-skip')).toBeVisible();
 await mobile.getByRole('button',{name:'Volver al ganador'}).click();
 await expect(mobile.locator('.replay-overlay')).toHaveCount(0);
 await expect(screen.locator('.replay-overlay')).toHaveCount(0,{timeout:12000});
 await expect(admin.locator('.replay-overlay')).toHaveCount(0,{timeout:10000});

 // From the live winner view the pilot prepares the next round and returns to the cabin.
 await admin.locator('.pilot-start').click();
 await expect(admin.locator('.admin-workspace')).toHaveClass(/is-setup/);
 await expect(admin.locator('.pilot')).toContainText('Ronda 1 completada');
 await expect(admin.locator('.history-latest strong')).toHaveText(winner);
 await expect(admin.locator('.history-latest .history-prize')).toHaveText('Bicicleta roja');
 await expect(admin.locator('.history-entry').first()).toContainText('Bicicleta roja');
 const search=admin.getByLabel('Buscar ganador');
 await search.fill('Bicicleta');
 await expect(admin.locator('.history-entry').first()).toContainText(winner);
 await search.fill('');

 const [csvDownload]=await Promise.all([admin.waitForEvent('download'),admin.locator('.history-export').click()]);
 const csv=fs.readFileSync(await csvDownload.path(),'utf8');
 expect(csv).toContain('Ronda,Ganador,Fecha UTC,Premio');
 expect(csv).toContain('"Bicicleta roja"');
 expect(csv).toContain(`"${winner}"`);

 await admin.getByRole('button',{name:'Abrir acta del evento'}).click();
 const acta=admin.getByRole('dialog',{name:'Acta del evento'});
 await expect(acta).toBeVisible();
 await expect(acta.locator('.acta-card img').first()).toBeVisible({timeout:20000});
 await expect(acta).toContainText('Bicicleta roja');
 await expect(acta).toContainText('1 ganador único');
 await acta.getByRole('button',{name:'Cerrar',exact:true}).click();
 await expect(acta).toHaveCount(0);

 // Theme changes stay synchronized with the public view; the share button survives each theme.
 for(const theme of ['classic','birthday','halloween','christmas']){
  await admin.getByLabel('Temática del escenario').selectOption(theme);
  await expect(mobile.locator('.app-theme')).toHaveAttribute('data-theme',theme);
  await expect(mobile.getByRole('button',{name:'Compartir ganador'})).toBeVisible();
 }

 // Starting a fresh event requires explicit confirmation and preserves theme/rule.
 await admin.getByRole('button',{name:'Nuevo evento'}).click();
 await expect(admin.getByText('¿Empezar desde cero?')).toBeVisible();
 await admin.getByRole('button',{name:'Cancelar',exact:true}).click();
 await expect(admin.locator('.history-latest strong')).toHaveText(winner);
 await admin.getByRole('button',{name:'Nuevo evento'}).click();
 await admin.getByRole('button',{name:'Borrar y empezar'}).click();
 await expect(mobile.getByText('Participantes (0)')).toBeVisible({timeout:15000});
 await expect(admin.getByLabel('Participantes (uno por línea)')).toHaveValue('');
 await expect(admin.locator('.history-entry')).toHaveCount(0);
 await expect(admin.locator('#prize-input')).toHaveValue('');
 await expect(admin.locator('.pilot')).toContainText('Ronda 1 · 0 en juego');
 for(const page of pages)await expect(page.locator('.winner-result')).toHaveCount(0);
 await expect(mobile.locator('.app-theme')).toHaveAttribute('data-theme','christmas');
 await expect(screen.locator('.screen-join svg.qr-code')).toBeVisible({timeout:10000});

 await admin.getByLabel('Participantes (uno por línea)').fill('Nuevo A\nNuevo B');
 await admin.getByRole('button',{name:'Guardar participantes'}).click();
 await expect(mobile.getByText('Participantes (2)')).toBeVisible({timeout:15000});
 expect(errors).toEqual([]);
 await Promise.all(pages.map(page=>page.close()));
});

test('presentation rehearsal and clean mode are local and clearly marked',async({browser})=>{
 test.setTimeout(90000);
 const errors:string[]=[];
 const rehearsal=await browser.newPage({viewport:{width:1280,height:800}});
 rehearsal.on('pageerror',error=>errors.push(error.message));
 await rehearsal.addInitScript(()=>{
  const phases:string[]=[];(window as unknown as {__phases:string[]}).__phases=phases;
  const watch=()=>{const el=document.querySelector('main.stage');if(!el){requestAnimationFrame(watch);return;}const record=()=>{const phase=el.getAttribute('data-phase');if(phase&&phases[phases.length-1]!==phase)phases.push(phase);};record();new MutationObserver(record).observe(el,{attributes:true,attributeFilter:['data-phase']});};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',watch);else watch();
 });
 await rehearsal.goto('/screen?ensayo=1&tema=classic');
 await expect(rehearsal.locator('.rehearsal-badge')).toContainText('ENSAYO');
 await expect(rehearsal.locator('header')).toHaveCount(0);
 await expect(rehearsal.locator('.screen-join')).toHaveCount(0);
 await expect(rehearsal.locator('.app-theme')).toHaveAttribute('data-theme','classic');
 await expect(rehearsal.locator('main.stage[data-hush="1"]')).toBeVisible({timeout:25000});
 await expect(rehearsal.locator('.winner-result')).toBeVisible({timeout:30000});
 await expect.poll(()=>rehearsal.evaluate(()=>(window as unknown as {__phases:string[]}).__phases)).toEqual(expect.arrayContaining(['bridge','countdown','spinning']));
 await expect(rehearsal.locator('.winner-prize')).toHaveText('Premio: Bicicleta de práctica');
 await expect(rehearsal.getByRole('button',{name:'Compartir ganador'})).toHaveCount(0);
 await rehearsal.getByRole('button',{name:'Repetir ensayo'}).click();
 await expect(rehearsal.locator('main.stage[data-phase=bridge]')).toBeVisible({timeout:8000});
 await rehearsal.close();

 const clean=await browser.newPage({viewport:{width:1280,height:800}});
 clean.on('pageerror',error=>errors.push(error.message));
 await clean.goto('/screen?clean=1');
 await expect(clean.locator('.app-theme')).toHaveClass(/mode-clean/);
 await expect(clean.locator('header')).toHaveCount(0);
 await expect(clean.locator('.ambient')).toHaveCount(0);
 await expect(clean.locator('.screen-brand')).toBeHidden();
 await expect(clean.locator('.screen-join')).toHaveCount(0);
 const backgrounds=await clean.evaluate(()=>[document.documentElement,document.body,document.querySelector('.app-theme')].map(el=>getComputedStyle(el as HTMLElement).backgroundColor));
 expect(backgrounds.every(color=>color==='rgba(0, 0, 0, 0)'||color==='transparent')).toBeTruthy();
 expect(errors).toEqual([]);
 await clean.close();
});

test('intensity, presenter, crowd and attract modes are available',async({browser})=>{
 test.setTimeout(120000);
 const errors:string[]=[];
 const admin=await browser.newPage({viewport:{width:1280,height:900}});
 admin.on('pageerror',error=>errors.push(error.message));
 await admin.goto('/admin');
 await admin.getByLabel('Contraseña de administrador').fill('ci-only-test-password');
 await admin.getByRole('button',{name:'Ingresar',exact:true}).click();
 const gala=admin.getByRole('button',{name:'Gran final',exact:true});
 await expect(gala).toBeVisible();
 await gala.click();
 await expect(gala).toHaveAttribute('aria-pressed','true',{timeout:15000});
 // Event branding: title, subtitle, custom color, logo and a sponsor.
 await admin.getByLabel('Nombre del evento').fill('Gala CHIHUI 2026');
 await admin.getByLabel('Subtítulo').fill('Premios de la comunidad');
 await admin.getByLabel('Color de marca').evaluate(el=>{
  const input=el as HTMLInputElement;
  const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')?.set;
  setter?.call(input,'#22ccaa');
  input.dispatchEvent(new Event('input',{bubbles:true}));
  input.dispatchEvent(new Event('change',{bubbles:true}));
 });
 await admin.locator('#branding-logo').setInputFiles(LOGO_PATH);
 await expect(admin.locator('.branding-logo-preview')).toBeVisible();
 await admin.getByRole('button',{name:'Añadir patrocinador'}).click();
 await admin.getByLabel('Nombre del patrocinador 1').fill('Café del Barrio');
 await expect(admin.getByRole('button',{name:'Guardar marca'})).toBeEnabled();
 await admin.getByRole('button',{name:'Guardar marca'}).click();
 await expect(admin.locator('.branding-panel .inline-note')).toContainText('Marca guardada',{timeout:15000});
 const branded=await browser.newPage({viewport:{width:1280,height:800}});
 branded.on('pageerror',error=>errors.push(error.message));
 await branded.goto('/screen?atraccion=999');
 await expect(branded.locator('.screen-brand')).toContainText('Gala CHIHUI 2026',{timeout:15000});
 await expect(branded.locator('.screen-brand')).toContainText(/Premios de la comunidad/i);
 await expect(branded.locator('.sponsor-strip')).toContainText('Café del Barrio');
 await expect.poll(()=>branded.locator('.screen-brand b').evaluate(el=>getComputedStyle(el).color)).toBe('rgb(34, 204, 170)');
 const guide=admin.getByRole('dialog',{name:'Guion del animador'});
 await admin.getByRole('button',{name:'Guion del animador',exact:true}).click();
 await expect(guide).toBeVisible();
 await expect(guide.locator('svg.qr-code')).toBeVisible();
 await expect(guide).toContainText('/presentador');
 await guide.getByRole('button',{name:'Cerrar guion del animador'}).click();
 await expect(guide).toHaveCount(0);
 await admin.close();

 const host=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 host.on('pageerror',error=>errors.push(error.message));
 await host.goto('/presentador');
 await expect(host.locator('.host-readonly')).toHaveText('SOLO LECTURA');
 await expect(host.locator('.host-event-brand strong')).toHaveText('Gala CHIHUI 2026');
 await expect(host.locator('.host-foot')).toContainText('Café del Barrio');
 await expect(host.locator('.host-now')).toContainText('AHORA');
 await expect(host.locator('.host-now')).toContainText('Da la bienvenida');
 await expect(host.locator('.host-progress')).toContainText('Espera');
 await host.locator('.host-script summary').click();
 await expect(host.locator('.host-script ol li').first()).toBeVisible();
 await host.close();

 const live=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 live.on('pageerror',error=>errors.push(error.message));
 await live.goto('/live');
 await live.bringToFront();
 // Crowd prediction: one advisory vote per visitor updates the presentation tally.
 await expect(live.locator('.prediction-cta')).toContainText('¿Quién crees que gana?',{timeout:20000});
 await live.locator('.prediction-cta').click();
 const porra=live.getByRole('dialog',{name:'¿Quién crees que gana?'});
 await expect(porra).toBeVisible();
 await expect(porra).toContainText('Un voto por persona y ronda');
 await porra.getByRole('button',{name:'Nuevo A',exact:true}).click();
 await expect(live.locator('.prediction-cta')).toContainText('Tu porra: Nuevo A',{timeout:15000});
 await expect(porra.locator('.prediction-status')).toContainText('Tu voto: Nuevo A');
 await porra.getByRole('button',{name:'Listo',exact:true}).click();
 await expect(porra).toHaveCount(0);
 await expect(branded.locator('.prediction-tally')).toContainText('La grada cree que gana',{timeout:15000});
 await expect(branded.locator('.prediction-tally')).toContainText('Nuevo A');
 await branded.close();
 await live.locator('.crowd-invite').click();
 const intro=live.locator('.crowd-intro-card');
 await expect(intro).toBeVisible();
 await expect(intro).toContainText('La rueda, en tu móvil');
 await intro.getByRole('button',{name:'Activar modo hinchada'}).click();
 const crowd=live.locator('.crowd-mode');
 await expect(crowd).toBeVisible();
 await expect(crowd.locator('.crowd-mode-label')).toContainText('MODO HINCHADA');
 await expect(crowd.locator('.crowd-cue')).toHaveText('Guarda tu móvil');
 await expect(crowd.locator('.crowd-reactions')).toBeVisible();
 await crowd.getByRole('button',{name:'Salir',exact:true}).click();
 await expect(crowd).toHaveCount(0);
 await live.close();

 const screen=await browser.newPage({viewport:{width:1280,height:800}});
 screen.on('pageerror',error=>errors.push(error.message));
 await screen.goto('/screen?atraccion=1');
 await screen.bringToFront();
 const attract=screen.locator('.attract-mode');
 await expect(attract).toBeVisible({timeout:8000});
 await expect(attract).toContainText('Escanea el QR');
 await expect(attract).toContainText('Gala CHIHUI 2026');
 await expect(attract).toContainText('Café del Barrio');
 await screen.close();
 expect(errors).toEqual([]);
});

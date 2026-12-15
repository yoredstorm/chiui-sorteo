import {test,expect} from '@playwright/test';
import fs from 'node:fs';

const NAMES=['Kira','Gizmito','Perlita','Riu','María Fernanda Pimentel de los Santos'];

test('admin, live and presentation viewers share the same ritual result',async({browser})=>{
 test.setTimeout(480000);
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

 for(const page of pages)await expect(page.locator('.winner-result')).toBeVisible({timeout:60000});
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
 await rehearsal.goto('/screen?ensayo=1&tema=classic');
 await expect(rehearsal.locator('.rehearsal-badge')).toContainText('ENSAYO');
 await expect(rehearsal.locator('header')).toHaveCount(0);
 await expect(rehearsal.locator('.screen-join')).toHaveCount(0);
 await expect(rehearsal.locator('.app-theme')).toHaveAttribute('data-theme','classic');
 await expect(rehearsal.locator('.countdown-number')).toBeVisible({timeout:8000});
 await expect(rehearsal.locator('main.stage[data-phase=spinning]')).toBeVisible({timeout:10000});
 await expect(rehearsal.locator('.winner-result')).toBeVisible({timeout:30000});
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

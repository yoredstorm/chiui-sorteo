import {test,expect} from '@playwright/test';
test('admin, mobile and landscape viewers receive the same result',async({browser})=>{
 test.setTimeout(240000);
 const admin=await browser.newPage({viewport:{width:1280,height:900}});
 const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const landscape=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true});
 await Promise.all([admin.goto('/admin'),mobile.goto('/live'),landscape.goto('/screen')]);
 await admin.getByLabel('Contraseña de administrador').fill('ci-only-test-password');
 await admin.getByRole('button',{name:'Ingresar',exact:true}).click();
 await admin.getByLabel('Participantes (uno por línea)').fill('Kira\nGizmito\nPerlita\nRiu\nMaría Fernanda Pimentel de los Santos');
 await admin.getByRole('button',{name:'Guardar participantes'}).click();
 await expect(mobile.getByText('2 conectados',{exact:false})).toBeVisible({timeout:15000});
 await expect(mobile.getByText('Participantes (5)')).toBeVisible({timeout:15000});
 await expect(admin.locator('.brand')).toContainText('CHIHUI');
 await expect(admin.getByLabel('Temática del escenario').locator('option')).toHaveCount(4);
 for(const theme of ['birthday','halloween','christmas']){
  await admin.getByLabel('Temática del escenario').selectOption(theme);
  await expect(mobile.locator('.app-theme')).toHaveAttribute('data-theme',theme);
 }
 await expect(mobile.locator('.app-theme')).toHaveAttribute('style',/--stage-background: #10271f/);
 await mobile.getByRole('button',{name:'Enviar corazón'}).click();
 await expect(landscape.getByRole('button',{name:'Enviar corazón'})).toContainText('1');
 await expect(mobile.getByLabel('Calidad gráfica')).toHaveCount(0);
 await expect(admin.locator('.brand-logo')).toBeVisible();
 const rule=admin.getByRole('button',{name:/Un premio por persona/});
 if(await rule.getAttribute('aria-pressed')!=='true') await rule.click();
 await expect(rule).toHaveAttribute('aria-pressed','true',{timeout:15000});
 await admin.getByRole('button',{name:'Iniciar sorteo en vivo'}).click();
 for(const page of [admin,mobile,landscape])await expect(page.locator('.winner-result')).toBeVisible({timeout:60000});
 const winner=await admin.locator('.winner-result').innerText();
 expect(['Kira','Gizmito','Perlita','Riu','María Fernanda Pimentel de los Santos']).toContain(winner);
 for(const page of [mobile,landscape]){await expect(page.locator('.winner-result')).toHaveText(winner);await expect(page.getByRole('button',{name:'Compartir ganador'})).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();}
 // Inspect all four share templates on a real browser and download a PNG.
 for(const theme of ['classic','birthday','halloween','christmas']){
  await admin.getByLabel('Temática del escenario').selectOption(theme);
  await expect(mobile.locator('.app-theme')).toHaveAttribute('data-theme',theme);
  await mobile.getByRole('button',{name:'Compartir ganador'}).click();
  const dialog=mobile.getByRole('dialog',{name:'Comparte la alegría'});
  await expect(dialog).toBeVisible();
  const preview=dialog.getByRole('img',{name:'Tarjeta de ganador: '+winner});
  await expect(preview).toBeVisible({timeout:15000});
  await expect.poll(()=>preview.evaluate((img:HTMLImageElement)=>[img.naturalWidth,img.naturalHeight])).toEqual([1080,1350]);
  if(theme==='christmas'){
   const downloaded=mobile.waitForEvent('download');
   await dialog.getByRole('button',{name:'Descargar PNG'}).click();
   expect((await downloaded).suggestedFilename()).toBe('chihui-ganador.png');
  }
  await dialog.getByRole('button',{name:'Cerrar vista previa'}).click();
  await expect(dialog).toHaveCount(0);
 }
 await expect(admin.getByRole('button',{name:'Compartir ganador'})).toHaveCount(0);
 await expect(admin.locator('.history-latest strong')).toHaveText(winner);
 await expect(admin.locator('.history-won').first()).toHaveText('Ya ganó');
 await expect(admin.locator('.roster-row.is-won')).toHaveCount(1);
 await mobile.locator('summary',{hasText:'Participantes (5)'}).click();
 await expect(mobile.locator('.roster-row.is-won')).toHaveCount(1);
 await admin.getByLabel('Buscar ganador').fill(winner);
 await expect(admin.locator('.history-entry').first()).toContainText(winner);
 await admin.getByRole('button',{name:'Nuevo sorteo'}).click();
 await expect(admin.getByText('¿Empezar desde cero?')).toBeVisible();
 await admin.getByRole('button',{name:'Cancelar',exact:true}).click();
 await expect(admin.locator('.history-latest strong')).toHaveText(winner);
 await admin.getByRole('button',{name:'Nuevo sorteo'}).click();
 await admin.getByRole('button',{name:'Borrar y empezar'}).click();
 for(const page of [admin,mobile,landscape]){
  await expect(page.getByText('Participantes (0)')).toBeVisible({timeout:15000});
  await expect(page.locator('.winner-result')).toHaveCount(0);
  await expect(page.locator('.app-theme')).toHaveAttribute('data-theme','christmas');
 }
 await expect(admin.getByLabel('Participantes (uno por línea)')).toHaveValue('');
 await expect(admin.locator('.history-entry')).toHaveCount(0);
 await expect(mobile.getByRole('button',{name:'Enviar corazón'})).toContainText('0');
 await expect(mobile.getByText('2 conectados',{exact:false})).toBeVisible();
 await admin.getByLabel('Participantes (uno por línea)').fill('Nuevo A\nNuevo B');
 await admin.getByRole('button',{name:'Guardar participantes'}).click();
 await expect(mobile.getByText('Participantes (2)')).toBeVisible();
 await Promise.all([admin.close(),mobile.close(),landscape.close()]);
});

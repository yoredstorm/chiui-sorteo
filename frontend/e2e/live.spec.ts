import {test,expect} from '@playwright/test';
test('admin, mobile and landscape viewers receive the same result',async({browser})=>{
 const admin=await browser.newPage({viewport:{width:1280,height:900}});
 const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const landscape=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true});
 await Promise.all([admin.goto('/admin'),mobile.goto('/live'),landscape.goto('/screen')]);
 await admin.getByLabel('Contraseña de administrador').fill('ci-only-test-password');
 await admin.getByRole('button',{name:'Ingresar',exact:true}).click();
 await admin.getByLabel('Participantes (uno por línea)').fill('Kira\nGizmito\nPerlita\nRiu\nMaría Fernanda Pimentel de los Santos');
 await admin.getByRole('button',{name:'Guardar participantes'}).click();
 await expect(mobile.getByText('2 conectados',{exact:false})).toBeVisible({timeout:15000});
 await expect(mobile.getByText('Ver participantes (5)')).toBeVisible({timeout:15000});
 await expect(admin.locator('.brand')).toContainText('CHIHUI');
 await expect(admin.getByLabel('Temática del escenario').locator('option')).toHaveCount(4);
 for(const theme of ['birthday','halloween','christmas']){
  await admin.getByLabel('Temática del escenario').selectOption(theme);
  await expect(mobile.locator('.app-theme')).toHaveAttribute('data-theme',theme);
 }
 await expect(mobile.locator('.app-theme')).toHaveAttribute('style',/--stage-background: #10271f/);
 await mobile.getByRole('button',{name:'Enviar corazón'}).click();
 await expect(landscape.getByRole('button',{name:'Enviar corazón'})).toContainText('1');
 await mobile.getByLabel('Calidad gráfica').selectOption('2d');
 await landscape.getByLabel('Calidad gráfica').selectOption('low');
 await admin.getByRole('button',{name:'Iniciar sorteo en vivo'}).click();
 for(const page of [admin,mobile,landscape])await expect(page.locator('.winner-result')).toBeVisible({timeout:45000});
 const winner=await admin.locator('.winner-result').innerText();
 expect(['Kira','Gizmito','Perlita','Riu','María Fernanda Pimentel de los Santos']).toContain(winner);
 for(const page of [mobile,landscape]){await expect(page.locator('.winner-result')).toHaveText(winner);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBeTruthy();}
 await expect(admin.locator('.history-latest strong')).toHaveText(winner);
 await admin.getByLabel('Buscar ganador').fill(winner);
 await expect(admin.locator('.history-entry').first()).toContainText(winner);
 await admin.getByRole('button',{name:'Nuevo sorteo'}).click();
 await expect(admin.getByText('¿Empezar desde cero?')).toBeVisible();
 await admin.getByRole('button',{name:'Cancelar',exact:true}).click();
 await expect(admin.locator('.history-latest strong')).toHaveText(winner);
 await admin.getByRole('button',{name:'Nuevo sorteo'}).click();
 await admin.getByRole('button',{name:'Borrar y empezar'}).click();
 for(const page of [admin,mobile,landscape]){
  await expect(page.getByText('Ver participantes (0)')).toBeVisible({timeout:15000});
  await expect(page.locator('.winner-result')).toHaveCount(0);
  await expect(page.locator('.app-theme')).toHaveAttribute('data-theme','christmas');
 }
 await expect(admin.getByLabel('Participantes (uno por línea)')).toHaveValue('');
 await expect(admin.locator('.history-entry')).toHaveCount(0);
 await expect(mobile.getByRole('button',{name:'Enviar corazón'})).toContainText('0');
 await expect(mobile.getByText('2 conectados',{exact:false})).toBeVisible();
 await admin.getByLabel('Participantes (uno por línea)').fill('Nuevo A\nNuevo B');
 await admin.getByRole('button',{name:'Guardar participantes'}).click();
 await expect(mobile.getByText('Ver participantes (2)')).toBeVisible();
 await Promise.all([admin.close(),mobile.close(),landscape.close()]);
});

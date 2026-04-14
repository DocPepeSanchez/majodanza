// Koreia - Script de screenshots.
// Usa el Chromium pre-instalado en el sandbox para capturar las vistas
// principales en desktop y móvil. Un contexto limpio por cada rol.

const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const OUT = path.join(__dirname, '..', 'docs', 'screenshots');
fs.mkdirSync(OUT, { recursive: true });

const CHROME = '/opt/pw-browsers/chromium-1194/chrome-linux/chrome';
const BASE = 'http://localhost:3000';

const shots = [];
async function shot(page, name, label) {
  const fname = `${String(shots.length + 1).padStart(2, '0')}-${name}.png`;
  await page.screenshot({ path: path.join(OUT, fname), fullPage: true });
  shots.push({ fname, label });
  console.log(`[shot] ${fname} · ${label}`);
}

async function login(page, username, password) {
  await page.goto(BASE);
  await page.waitForSelector('#form-login input[name="username"]');
  await page.fill('#form-login input[name="username"]', username);
  await page.fill('#form-login input[name="password"]', password);
  await page.click('#form-login button[type="submit"]');
  await page.waitForSelector('.nav');
  await page.waitForTimeout(400);
}

(async () => {
  const browser = await chromium.launch({
    executablePath: CHROME,
    args: ['--no-sandbox', '--disable-dev-shm-usage']
  });

  const desktopVP = { viewport: { width: 1280, height: 900 } };
  const mobileVP = {
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
  };

  // ============== 1. AUTH (desktop) ==============
  {
    const ctx = await browser.newContext(desktopVP);
    const page = await ctx.newPage();
    await page.goto(BASE);
    await page.waitForSelector('#form-login');
    await page.waitForTimeout(300);
    await shot(page, 'desktop-auth', 'Pantalla de ingreso (desktop)');
    await ctx.close();
  }

  // ============== 2. CREADOR · mapa + creador + generador + publicar ==============
  {
    const ctx = await browser.newContext(desktopVP);
    const page = await ctx.newPage();
    await login(page, 'creador', 'creador123');

    // Mapa de danza
    await page.click('.nav button[data-view="kb"]');
    await page.waitForSelector('#cats .cat');
    // Expandir dos categorías
    const cats = await page.$$('#cats .cat .cat__h');
    if (cats[0]) await cats[0].click();
    if (cats[1]) await cats[1].click();
    await page.waitForTimeout(300);
    // Abrir algunos <details>
    const detailsEls = await page.$$('#cats .cat .sub details');
    for (const d of detailsEls.slice(0, 4)) { await d.click(); await page.waitForTimeout(50); }
    await shot(page, 'desktop-kb-mapa', 'Mapa sistémico de la danza (desktop)');

    // Creador manual
    await page.click('.nav button[data-view="creator"]');
    await page.waitForSelector('#f-title');
    await page.fill('#f-title', 'Umbral de la Noche');
    await page.fill('#f-syn', 'Pieza híbrida que atraviesa equilibrio, conflicto y liberación — raíces folclóricas con eficiencia contemporánea.');
    // Agregar 3 movimientos a la primera sección (Intro)
    const block = await page.$('.section-block');
    for (let i = 0; i < 3; i++) {
      await block.$eval('[data-k="mov"]', (el) => {
        el.selectedIndex = Math.floor(Math.random() * el.options.length);
        el.dispatchEvent(new Event('change'));
      });
      await block.$eval('[data-act="add-mov"]', (el) => el.click());
      await page.waitForTimeout(80);
    }
    // Cambiar la subcategoría y agregar otro
    await block.$eval('[data-k="sub"]', (el) => { el.selectedIndex = 3; el.dispatchEvent(new Event('change')); });
    await page.waitForTimeout(80);
    await block.$eval('[data-act="add-mov"]', (el) => el.click());
    await page.waitForTimeout(150);
    await shot(page, 'desktop-creator-manual', 'Creación manual · método SCI (desktop)');

    // Generador algorítmico
    await page.click('.nav button[data-view="generator"]');
    await page.waitForSelector('#g-base');
    await page.selectOption('#g-base', 'danza-contemporanea');
    await page.selectOption('#g-comp', 'folclorico-mexicano');
    await page.selectOption('#g-acc', 'hip-hop');
    await page.fill('#g-seed', '42');
    await page.click('#g-run');
    await page.waitForSelector('#g-preview .sec');
    await page.waitForTimeout(400);
    await shot(page, 'desktop-generator', 'Generador algorítmico asistido (desktop)');

    // Publicar la coreografía manual para que aparezca en la lista
    await page.click('.nav button[data-view="creator"]');
    await page.waitForSelector('#save-publish');
    await page.click('#save-publish');
    await page.waitForSelector('.grid .card');
    await page.waitForTimeout(300);
    await shot(page, 'desktop-choreos-list', 'Lista de coreografías (desktop)');

    // Detalle
    const firstCard = await page.$('.grid .card');
    if (firstCard) {
      await firstCard.$eval('[data-act="open"]', (el) => el.click());
      await page.waitForSelector('.detail .sec');
      await page.waitForTimeout(200);
      await shot(page, 'desktop-choreo-detail', 'Detalle de coreografía publicada (desktop)');
    }
    await ctx.close();
  }

  // ============== 3. ADMIN (contexto limpio) ==============
  {
    const ctx = await browser.newContext(desktopVP);
    const page = await ctx.newPage();
    await login(page, 'admin', 'admin123');
    await page.click('.nav button[data-view="admin"]');
    // Esperar la fila de admin que siempre existe (al menos 3 demo users)
    await page.waitForFunction(() => document.querySelectorAll('.u-table tbody tr').length >= 3, null, { timeout: 10000 });
    await page.waitForTimeout(300);
    await shot(page, 'desktop-admin', 'Panel de administración de usuarios (desktop)');
    await ctx.close();
  }

  // ============== 4. ESPECTADOR (contexto limpio) ==============
  {
    const ctx = await browser.newContext(desktopVP);
    const page = await ctx.newPage();
    await login(page, 'espectador', 'user123');
    await page.waitForTimeout(500);
    await shot(page, 'desktop-spectator', 'Vista del espectador · obras publicadas (desktop)');
    await ctx.close();
  }

  // ============== 5. MÓVIL · creador ==============
  {
    const ctx = await browser.newContext(mobileVP);
    const page = await ctx.newPage();
    await page.goto(BASE);
    await page.waitForSelector('#form-login');
    await page.waitForTimeout(200);
    await shot(page, 'mobile-auth', 'Ingreso (móvil iPhone)');

    await login(page, 'creador', 'creador123');
    await page.click('.nav button[data-view="kb"]');
    await page.waitForSelector('#cats .cat');
    await page.click('#cats .cat .cat__h');
    await page.waitForTimeout(200);
    await shot(page, 'mobile-kb', 'Mapa de danza (móvil)');

    await page.click('.nav button[data-view="generator"]');
    await page.waitForSelector('#g-base');
    await page.selectOption('#g-base', 'danza-contemporanea');
    await page.selectOption('#g-comp', 'flamenco');
    await page.fill('#g-seed', '7');
    await page.click('#g-run');
    await page.waitForSelector('#g-preview .sec');
    await page.waitForTimeout(400);
    await shot(page, 'mobile-generator', 'Generador algorítmico (móvil)');

    await page.click('.nav button[data-view="choreos"]');
    await page.waitForTimeout(500);
    await shot(page, 'mobile-choreos', 'Coreografías (móvil)');
    await ctx.close();
  }

  await browser.close();

  // ---------- Índice markdown ----------
  const md = [
    '# Koreia · Capturas de pantalla',
    '',
    '> Vistas de la app ejecutándose. Capturadas con Chromium headless.',
    '',
    '## Desktop (1280×900)',
    '',
    ...shots
      .filter((s) => s.fname.includes('desktop'))
      .map((s) => `### ${s.label}\n\n![${s.label}](./${s.fname})\n`),
    '## Móvil (390×844 · iPhone-like)',
    '',
    ...shots
      .filter((s) => s.fname.includes('mobile'))
      .map((s) => `### ${s.label}\n\n![${s.label}](./${s.fname})\n`)
  ].join('\n');
  fs.writeFileSync(path.join(OUT, 'README.md'), md);
  console.log(`[ok] ${shots.length} capturas guardadas en ${OUT}`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});

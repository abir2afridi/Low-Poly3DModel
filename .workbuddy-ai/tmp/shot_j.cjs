const puppeteer = require('puppeteer-core');
(async () => {
  const out = process.argv[2] || 'D:/GitHub Project/Low-Poly3DModel/.workbuddy-ai/tmp/j.png';
  const browser = await puppeteer.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: 'new',
    args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--window-size=1440,1000'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 1 });
  page.on('console', m => { if (m.type() === 'error') console.log('PAGE ERROR:', m.text()); });
  page.on('pageerror', e => console.log('PAGE EXCEPTION:', e.message));
  await page.goto('http://localhost:3000/#/model/journey-diorama', { waitUntil: 'networkidle0', timeout: 60000 });
  await new Promise(r => setTimeout(r, 3500));
  const stage = await page.$('[data-testid="canvas-journey-diorama"]');
  if (stage) await stage.screenshot({ path: out }); else await page.screenshot({ path: out });
  console.log('saved', out);
  await browser.close();
})();

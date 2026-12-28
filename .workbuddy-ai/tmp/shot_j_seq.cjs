const puppeteer = require('puppeteer-core');
(async () => {
  const browser = await puppeteer.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: 'new',
    args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--window-size=1440,1000'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 1 });
  page.on('pageerror', e => console.log('PAGE EXCEPTION:', e.message));
  await page.goto('http://localhost:3000/#/model/journey-diorama', { waitUntil: 'networkidle0', timeout: 60000 });
  const stage = await page.$('[data-testid="canvas-journey-diorama"]');
  const dir = 'D:/GitHub Project/Low-Poly3DModel/.workbuddy-ai/tmp/';
  await new Promise(r => setTimeout(r, 1200));
  await stage.screenshot({ path: dir + 'j_seq1.png' });
  await new Promise(r => setTimeout(r, 5000));
  await stage.screenshot({ path: dir + 'j_seq2.png' });
  await new Promise(r => setTimeout(r, 5000));
  await stage.screenshot({ path: dir + 'j_seq3.png' });
  console.log('done');
  await browser.close();
})();

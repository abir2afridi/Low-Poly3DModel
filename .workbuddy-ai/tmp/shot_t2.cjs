const puppeteer = require('puppeteer-core');
(async () => {
  const browser = await puppeteer.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: 'new',
    args: ['--no-sandbox','--use-angle=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--window-size=1440,1000'],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 1000 });
  page.on('pageerror', e => console.log('EXC:', e.message));
  await page.goto('http://localhost:3000/#/model/journey-diorama?debugT2=1', { waitUntil:'networkidle0', timeout:60000 });
  await new Promise(r=>setTimeout(r,3500));
  const stage = await page.$('[data-testid="canvas-journey-diorama"]');
  const dir='D:/GitHub Project/Low-Poly3DModel/.workbuddy-ai/tmp/';
  await stage.screenshot({ path: dir+'t2_off.png' });
  await page.goto('http://localhost:3000/#/model/journey-diorama', { waitUntil:'networkidle0', timeout:60000 });
  await new Promise(r=>setTimeout(r,3500));
  await stage.screenshot({ path: dir+'t2_on.png' });
  console.log('done');
  await browser.close();
})();

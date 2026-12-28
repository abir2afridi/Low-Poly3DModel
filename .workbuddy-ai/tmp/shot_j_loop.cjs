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
  const clickText = async (text) => {
    const buttons = await page.$$('button');
    for (const b of buttons) {
      const t = await page.evaluate(el => el.textContent || '', b);
      if (t.includes(text)) { await b.click(); return true; }
    }
    return false;
  };
  await new Promise(r => setTimeout(r, 1500));
  await stage.screenshot({ path: dir + 'loop1.png' });
  await clickText('1x'); // cycle speed 1x -> 2x
  await new Promise(r => setTimeout(r, 16000));
  await stage.screenshot({ path: dir + 'loop2.png' });
  await new Promise(r => setTimeout(r, 14000));
  await stage.screenshot({ path: dir + 'loop3.png' });
  console.log('loop done');
  await browser.close();
})();

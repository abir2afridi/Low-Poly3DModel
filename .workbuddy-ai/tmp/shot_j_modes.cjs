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
  await new Promise(r => setTimeout(r, 3000));
  const stage = await page.$('[data-testid="canvas-journey-diorama"]');
  const dir = 'D:/GitHub Project/Low-Poly3DModel/.workbuddy-ai/tmp/';
  await stage.screenshot({ path: dir + 'j_final_day.png' });
  const clickText = async (text) => {
    const buttons = await page.$$('button');
    for (const b of buttons) {
      const t = await page.evaluate(el => el.textContent || '', b);
      if (t.includes(text)) { await b.click(); return true; }
    }
    return false;
  };
  console.log('night', await clickText('Night Sky'));
  await new Promise(r => setTimeout(r, 4000));
  await stage.screenshot({ path: dir + 'j_final_night.png' });
  console.log('rain', await clickText('Rain & Thunder'));
  await new Promise(r => setTimeout(r, 2500));
  await stage.screenshot({ path: dir + 'j_final_night_rain.png' });
  await browser.close();
})();

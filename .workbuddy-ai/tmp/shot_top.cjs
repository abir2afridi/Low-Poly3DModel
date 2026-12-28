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
  await page.goto('http://localhost:3000/#/model/journey-diorama', { waitUntil:'networkidle0', timeout:60000 });
  await new Promise(r=>setTimeout(r,3000));
  const stage = await page.$('[data-testid="canvas-journey-diorama"]');
  // drag to look from above
  const box = await stage.boundingBox();
  const cx = box.x+box.width/2, cy = box.y+box.height/2;
  await page.mouse.move(cx,cy);
  await page.mouse.down();
  await page.mouse.move(cx, cy+260, {steps:20});
  await page.mouse.up();
  await new Promise(r=>setTimeout(r,1500));
  await stage.screenshot({ path:'D:/GitHub Project/Low-Poly3DModel/.workbuddy-ai/tmp/top.png' });
  console.log('done');
  await browser.close();
})();

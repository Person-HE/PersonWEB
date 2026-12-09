import { chromium } from 'playwright';

const jobs = JSON.parse(process.argv[2]);
const browser = await chromium.launch({ channel: 'msedge', headless: true });
for (const job of jobs) {
  const page = await browser.newPage({ viewport: { width: job.w || 1440, height: job.h || 900 }, deviceScaleFactor: 1 });
  try {
    await page.goto(job.url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(job.wait ?? 7000);
    await page.screenshot({ path: job.out, type: 'png' });
    const txt = (await page.evaluate(() => document.body.innerText)).slice(0, 300).replace(/\s+/g, ' ');
    console.log('OK', job.out, '|', txt);
  } catch (e) {
    console.log('ERR', job.out, String(e).slice(0, 200));
  }
  await page.close();
}
await browser.close();

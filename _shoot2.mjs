import { chromium } from 'playwright';

const s = 'C:/Users/LENOVO/Doubao/chats/2026-12-04/new-chat/_probe/shots';
const dir = 'D:/projects/tool/%E7%A7%AF%E6%9C%A8MG/projects/fx-films/tpl-film-brand';
const url = `http://127.0.0.1:8901/index.html?port=8765&dir=${dir}`;

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(7000);

// 点播放
const play = page.locator('button:has-text("播放")').first();
await play.click({ timeout: 10000 }).catch((e) => console.log('play click fail', String(e).slice(0, 120)));
await page.waitForTimeout(3400);
await page.screenshot({ path: `${s}/ed_playing.png`, type: 'png' });
console.log('shot1 done');

// 尝试暂停：按钮文字可能变成「暂停」
const pause = page.locator('button:has-text("暂停")').first();
if (await pause.count()) {
  await pause.click().catch(() => {});
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${s}/ed_paused.png`, type: 'png' });
  console.log('shot2 done');
}
console.log('frame label:', await page.evaluate(() => document.body.innerText.split('\n').slice(0, 6).join(' | ')));
await page.close();
await browser.close();

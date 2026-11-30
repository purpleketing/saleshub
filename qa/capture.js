// Phase 1 QA: screenshots every slide of /presentar/demo at 1920 x 1080, plus the index menu.
const { chromium } = require('../../../../Designs/carousel-guest-communications/node_modules/playwright');
const fs = require('fs');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.goto('http://localhost:3000/presentar/demo', { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  const ids = await page.evaluate(() => Array.from(document.querySelectorAll('.deck')).length);
  console.log('decks montados al inicio:', ids);
  let i = 0;
  const seen = [];
  while (true) {
    await page.waitForTimeout(350);
    const id = await page.evaluate(() => location.hash.replace('#', '') || 'cover');
    if (seen.includes(id)) break;
    seen.push(id);
    await page.screenshot({ path: `qa/phase1/${String(i + 1).padStart(2, '0')}-${id}.png` });
    i++;
    await page.keyboard.press('ArrowRight');
  }
  console.log('slides capturadas:', seen.length, seen.join(', '));
  await page.keyboard.press('g');
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'qa/phase1/menu-index.png' });
  await page.keyboard.press('Escape');
  // deep link check
  await page.goto('http://localhost:3000/presentar/demo#time-to-hire', { waitUntil: 'networkidle' });
  await page.waitForTimeout(400);
  const counter = await page.evaluate(() => document.body.innerText.match(/\d\d \/ \d\d/)?.[0]);
  console.log('deep link #time-to-hire ->', counter);
  await page.goto('http://localhost:3000/', { waitUntil: 'networkidle' });
  await page.screenshot({ path: 'qa/phase1/00-home.png' });
  await browser.close();
})();

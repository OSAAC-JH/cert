// Optional browser test. Run after building examples/course.json into dist.
const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const assert = require('node:assert/strict');

async function test() {
  const browser = await chromium.launch({executablePath: process.env.KIT_CHROMIUM || undefined});
  const server = http.createServer((req, res) => {
    const name = req.url.split('?')[0].slice(1) || 'index.html';
    const file = path.join(__dirname,'..','dist',name);
    if (!/^[a-z0-9-]+\.html$/.test(name) || !fs.existsSync(file)) {
      res.writeHead(404).end(); return;
    }
    res.setHeader('Content-Type','text/html; charset=utf-8');
    res.end(fs.readFileSync(file));
  });
  try {
    await new Promise(resolve => server.listen(0, '127.0.0.1',resolve));
    const url = 'http://127.0.0.1:' + server.address().port + '/';
    for (const [width, colorScheme] of [[320,'light'],[390,'dark'],[1280,'light']]) {
      const page = await browser.newPage({viewport:{width,height:840},colorScheme});
      const errors = [];
      page.on('pageerror',e=>errors.push(e.message));
      page.setDefaultTimeout(3000);
      const click = sel => page.locator(sel).first().click();
      const count = async (sel,n) => assert.equal(await page.locator(sel).count(),n,sel);
      const fit = async () => assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth+1),page.url());
      await page.goto(url);
      await fit();
      await click('#note-summary');
      await click('#start');await click('article .mark');
      await click('.pane:visible [data-action="finish"]');
      await click('#nav0');await click('#search');
      await page.fill('#find','중앙값');await click('#matches a');
      await count('#c-median:visible',1);
      await click('#size');await fit();await click('#size');
      await click('#nav1');await click('.q-option:visible');
      await count('.wrong',1);await count('.correct',1);
      await count('.result,[data-label]',0);await fit();
      await page.reload();await count('.explain.visible:visible',1);
      await click('#nav2');await click('[data-action="retry"]');
      await click('#tab6 .q-option:nth-child(3)');
      await count('#tab6 .correct',1);await count('#tab4 .wrong',1);
      await click('#nav3');await count('.entry:visible',1);
      await click('.brand');await fit();
      assert.match(await page.innerText('#note-summary .meta'),/1 \/ 3.*1 \/ 4/);
      await click('#mock-first');await click('[data-action="begin"]');await fit();
      await count('.explain,.correct,.wrong',0);
      await click('input[value="0"]');await click('input[value="2"]');
      await click('[data-action="flag"]');await click('[data-action="next"]');
      await click('input[value="0"]');await page.reload();
      await count('#exam-map .flag',1);
      await click('[data-move="0"]');await count('input[value="2"]:checked',1);
      await click('[data-action="confirm"]');await click('[data-action="cancel"]');
      await count('.explain',0);await click('[data-action="confirm"]');await click('[data-action="submit"]');
      assert.match(await page.innerText('#question'),/20점/);
      await count('.explain',5);await fit();
      await click('[data-action="filter"]');await count('.q-card:visible',4);
      await click('.review-link:visible');await count('#c-median:visible',1);
      await click('.brand');
      assert.match(await page.innerText('#mock-first .meta'),/20점/);
      await click('#mock-first');await click('[data-action="restart"]');await click('[data-action="clear"]');
      await click('[data-action="begin"]');
      await page.evaluate(()=>{
        const {key}=JSON.parse(document.querySelector('#config').textContent);
        const state=JSON.parse(localStorage.getItem(key));
        state.deadline=Date.now()-1000;
        localStorage.setItem(key,JSON.stringify(state));
      });
      await page.reload();await count('.explain',5);
      assert.match(await page.innerText('#stage'),/자동 제출/);
      assert.deepEqual(errors,[]);
      console.log('PASS',width,colorScheme);
      await page.close();
    }
  }finally{
    server.close();await browser.close();
  }
}
test().catch(e=>{console.error(e);process.exitCode=1;});

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { checkPopoverTab } from '../popover-tab-check.mjs';

const [distribution] = process.argv.slice(2);
if (!distribution) throw new Error('Pass the @hydrateless/enhancers 0.11.0 dist directory.');
const root = resolve(distribution);
const { chromium } = await import(process.env.POPOVER_PLAYWRIGHT
  ? pathToFileURL(process.env.POPOVER_PLAYWRIGHT).href : 'playwright');
const channel = process.env.POPOVER_BROWSER_CHANNEL;
const browser = await chromium.launch(channel ? { channel } : {});
try {
  for (const control of [false, true]) {
    const page = await browser.newPage();
    try {
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.route('**/*', async route => {
        const url = new URL(route.request().url());
        if (url.origin !== 'http://fixture.test') return route.abort();
        if (url.pathname === '/') {
          return route.fulfill({contentType: 'text/html', body: `
            <button id="opener" class="hl-button" popovertarget="card">Ada</button>
            <div id="card" data-hl-popover data-hl-trigger-event="hover" popover>
              <a id="profile" href="#profile">Profile</a>
            </div>
            <script type="module">
              import { enhancePopover } from '/popover/index.js';
              enhancePopover(document);
              document.documentElement.dataset.ready = 'yes';
            </script>`});
        }
        if (!/^\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.js$/.test(url.pathname)) return route.abort();
        const file = resolve(root, '.' + url.pathname);
        if (!file.startsWith(root + sep)) return route.abort();
        let asset = await readFile(file, 'utf8');
        if (control && url.pathname === '/chunk-G3JMRBZT.js') {
          const marker = 'on(popover, "mouseenter", cancelClose),';
          assert.ok(asset.includes(marker));
          asset = asset.replace(marker, marker + ' on(popover, "focusin", cancelClose),');
        }
        return route.fulfill({contentType: 'text/javascript', body: asset});
      });
      await page.goto('http://fixture.test/');
      await page.locator('html[data-ready="yes"]').waitFor({state:'attached'});
      await page.keyboard.press('Tab');
      const result = await checkPopoverTab(page, {
        trigger:'#opener', popover:'#card', target:'#profile', settleMs:225,
      });
      assert.equal(result.entered, true);
      assert.equal(result.ok, control);
      assert.equal(result.closed, !control);
      if (control) {
        await page.keyboard.press('Enter');
        await page.waitForURL('http://fixture.test/#profile');
      }
      console.log(JSON.stringify({control, browser:browser.version(), ...result, errors}));
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}

import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { inspectPopover } from './popover-row-check.mjs';
import { checkPopoverTab } from './popover-tab-check.mjs';

const { chromium } = await import(process.env.POPOVER_PLAYWRIGHT
  ? pathToFileURL(process.env.POPOVER_PLAYWRIGHT).href : 'playwright');
let browser;
before(async () => {
  const channel = process.env.POPOVER_BROWSER_CHANNEL;
  browser = await chromium.launch(channel ? { channel } : {});
});
after(async () => browser?.close());

const cases = [
  { name: '26 default flex rows shrink below the baseline', shrink: true, width: 412, count: 26, cramped: true },
  { name: 'unbounded long title expands mobile page', unbounded: true, width: 412, count: 2, long: true },
  { name: 'fixed mobile list scrolls to the last full-height row', width: 412, count: 26, long: true, scroll: true },
  { name: 'fixed list at 320 CSS pixels', width: 320, count: 26, long: true, scroll: true },
  { name: 'two entries do not need scrolling on desktop', width: 1024, count: 2 },
  { name: 'overflow: hidden clips otherwise full-height rows', clipped: true, width: 412, count: 26 },
  { name: 'a narrow list with horizontal row overflow still fails', rowOverflow: true, width: 412, count: 2, long: true },
];

for (const c of cases) test(c.name, async t => {
  const page = await browser.newPage({ viewport: { width: c.width, height: 670 } });
  t.after(() => page.close());
  await page.route('**/*', route => route.abort());
  await page.setContent(`
    <!doctype html>
    <style>
    *{box-sizing:border-box}body{margin:8px}
    #list{display:inline-flex;flex-direction:column;max-height:320px;
      overflow:${c.clipped ? 'hidden' : 'auto'};
      ${c.unbounded ? 'width:max-content' : 'width:min(320px,100%);min-width:0'}}
    .row{font:16px/20px monospace;min-height:0;
      ${c.rowOverflow ? 'min-width:max-content;' : ''}
      ${c.shrink ? '' : 'flex:none;'}
      overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    </style><div id="list">${Array.from({length:c.count}, (_,i) =>
      '<div class="row">' + (c.long && i===0 ? 'W'.repeat(105) : `Event ${i + 1}`) + '</div>').join('')}</div>`);
  const result = await page.evaluate(inspectPopover, { list: '#list', row: '.row', minRowPx: 20 });
  assert.equal(result.rowCount, c.count);
  assert.equal(Boolean(result.cramped.length), Boolean(c.cramped));
  assert.equal(result.panelFits, !c.unbounded);
  assert.equal(result.documentFits, !c.unbounded);
  assert.equal(result.contentFits, !c.rowOverflow);
  assert.equal(result.inaccessibleOverflow, Boolean(c.clipped));
  assert.equal(result.scrollable, Boolean(c.scroll));
  assert.equal(result.ok, !(c.shrink || c.unbounded || c.clipped || c.rowOverflow));
  if (c.scroll) {
    const bottom = await page.locator('#list').evaluate(el => {
      el.scrollTop = el.scrollHeight;
      return el.lastElementChild.getBoundingClientRect().bottom - el.getBoundingClientRect().bottom;
    });
    assert.ok(bottom >= -1 && bottom <= 1, 'scrolling should reveal the end of the final row');
  }
});

const keyboardOptions = {
  trigger: '#opener', popover: '#panel', target: '#inside', settleMs: 170,
};

for (const scenario of ['stable', 'delayed-close', 'delayed-focus-loss', 'skips-target']) {
  test('native popover keyboard handoff: ' + scenario, async t => {
    const page = await browser.newPage();
    t.after(() => page.close());
    await page.route('**/*', route => route.abort());
    await page.setContent(`
      <button id="opener" popovertarget="panel">Details</button>
      <div id="panel" popover><a href="#profile" id="inside" ${scenario === 'skips-target' ? 'tabindex="-1"' : ''}>Profile</a></div>
      <button id="next">Next</button>
      <script>
        const opener = document.querySelector('#opener');
        const panel = document.querySelector('#panel');
        const mode = ${JSON.stringify(scenario)};
        opener.addEventListener('focus', () => {
          if (!panel.matches(':popover-open')) panel.showPopover();
        }, {once:true});
        if (mode === 'delayed-close') {
          opener.addEventListener('blur', () => setTimeout(() => panel.hidePopover(), 75));
        }
        if (mode === 'delayed-focus-loss') {
          document.querySelector('#inside').addEventListener('focus', () => {
            setTimeout(() => document.querySelector('#next').focus(), 75);
          });
        }
      </script>`);
    await page.locator('#opener').focus();
    const result = await checkPopoverTab(page, keyboardOptions);
    assert.equal(result.ok, scenario === 'stable');
    assert.equal(result.entered, scenario !== 'skips-target');
    assert.equal(result.closed, scenario === 'delayed-close');
    if (scenario === 'stable') assert.equal(result.active, '#inside');
    if (scenario === 'delayed-focus-loss') assert.equal(result.left, true);
  });
}

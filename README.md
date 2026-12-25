# Popover Row Check

Catch a dropdown or calendar popover that fits on paper but shrinks rows, clips content, or widens a mobile page. This is a read-only Playwright assertion helper for light-DOM lists, not a positioning engine.

```js
import { inspectPopover } from './popover-row-check.mjs';

await page.getByRole('button', { name: '+24 more' }).click();
const layout = await page.evaluate(inspectPopover, {
  list: '#more-list', row: '.event', minRowPx: 20
});
expect(layout.ok, JSON.stringify(layout)).toBe(true);
expect(layout.scrollable).toBe(true); // for a long fixture only
```

Use a minimum measured from an uncompressed row for the chosen theme and font. Check the short and long list at a narrow viewport; for long lists, separately scroll to the last row to assert reachability. A page that already overflows horizontally also fails the document-level check. Row indexes are zero based and refer to visible matched rows; this layout measurement does not audit focus or text ellipsis.

The default test suite uses synthetic HTML and blocks network requests. With Playwright and Chromium already installed, use `node --test popover-row-check.test.mjs`. An existing module can be selected with `POPOVER_PLAYWRIGHT`; set `POPOVER_BROWSER_CHANNEL=msedge` to use installed Edge.

## Keyboard handoff into a native popover

A check immediately after Tab can miss a delayed close. On a disposable Playwright page, focus the trigger and open the popover first. Then:

```js
import { checkPopoverTab } from './popover-tab-check.mjs';

const handoff = await checkPopoverTab(page, {
  trigger: '#opener', popover: '#card', target: '#profile', settleMs: 225,
});
expect(handoff.ok, JSON.stringify(handoff)).toBe(true);
```

Set `settleMs` longer than your component's close delay. The helper presses one real Tab, records whether the intended target got and kept focus, and checks whether the popover closed during that observation. It doesn't test screen reader announcements, pointer behavior, other Tab stops, or Escape. This mode is separate from the read-only layout check.

[Hydrateless #43](https://github.com/hydrateless/hydrateless/issues/43): with `@hydrateless/enhancers@0.11.0` in Edge 159, Tab entered the link, then the panel closed about one close-delay later and returned focus to the opener. A local control that cancelled the close timer on popover focus kept the link focused and Enter activated it. The script intercepts all requests and serves a local synthetic document; it doesn't change the installed package or claim an upstream fix.

With the two dependencies already installed locally:

    npm install --ignore-scripts @hydrateless/enhancers@0.11.0 playwright@1.63.0
    node examples/hydrateless-keyboard.mjs node_modules/@hydrateless/enhancers/dist

Use installed Edge with `POPOVER_BROWSER_CHANNEL=msedge` or a Playwright Chromium installation.

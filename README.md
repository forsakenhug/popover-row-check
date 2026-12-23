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

Use a minimum measured from an uncompressed row for the chosen theme and font. Check the short and long list at a narrow viewport; for long lists, separately scroll to the last row to assert reachability. A page that already overflows horizontally also fails the document-level check. Row indexes are zero based and refer to visible matched rows; this is not a focus or text-ellipsis audit.

Tests use synthetic HTML, do not run other projects, and block network requests. With Playwright and Chromium already installed, use `node --test popover-row-check.test.mjs`. An existing module can be selected with `POPOVER_PLAYWRIGHT`; set `POPOVER_BROWSER_CHANNEL=msedge` to use installed Edge.

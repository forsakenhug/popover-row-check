/** Call with page.evaluate(inspectPopover, options). No state is mutated. */
export function inspectPopover({ list, row, minRowPx, tolerance = 1 }) {
  if (!Number.isFinite(minRowPx) || minRowPx <= 0 ||
      !Number.isFinite(tolerance) || tolerance < 0 || tolerance >= minRowPx) {
    throw new TypeError('Use a positive minimum row height and a smaller nonnegative tolerance.');
  }
  const lists = document.querySelectorAll(list);
  if (lists.length !== 1) throw new Error('Expected exactly one open list.');
  const panel = lists[0];
  const bounds = panel.getBoundingClientRect();
  if (!bounds.width || !bounds.height || getComputedStyle(panel).visibility !== 'visible') {
    throw new Error('Expected a visible list.');
  }
  const rows = [...panel.querySelectorAll(row)].filter(el =>
    el.getClientRects().length && getComputedStyle(el).visibility === 'visible');
  if (!rows.length) throw new Error('Expected at least one visible row.');
  const viewport = document.documentElement.clientWidth;
  const cramped = rows.flatMap((el, index) => {
    const height = el.getBoundingClientRect().height;
    return height + tolerance < minRowPx ? [{ index, height }] : [];
  });
  const panelFits = bounds.left >= -tolerance && bounds.right <= viewport + tolerance;
  const documentFits = document.documentElement.scrollWidth <= viewport + tolerance;
  const verticalOverflow = panel.scrollHeight > panel.clientHeight + tolerance;
  const permitsScroll = ['auto', 'scroll'].includes(getComputedStyle(panel).overflowY);
  const scrollable = verticalOverflow && permitsScroll;
  const inaccessibleOverflow = verticalOverflow && !permitsScroll;
  const contentFits = panel.scrollWidth <= panel.clientWidth + tolerance;
  return {
    ok: panelFits && documentFits && contentFits && !cramped.length && !inaccessibleOverflow,
    panelFits, documentFits, contentFits, cramped, scrollable, inaccessibleOverflow,
    rowCount: rows.length, panelWidth: bounds.width, viewport,
  };
}

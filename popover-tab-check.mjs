/**
 * Press Tab from an already-focused trigger and observe an open native
 * popover. Run on a disposable Playwright page, not a user's live session.
 */
export async function checkPopoverTab(page, { trigger, popover, target, settleMs = 150 }) {
  if (!Number.isFinite(settleMs) || settleMs < 0 || settleMs > 5000) {
    throw new TypeError('settleMs must be between 0 and 5000.');
  }
  const receipt = await page.evaluateHandle(({ trigger, popover, target }) => {
    const one = selector => {
      const matches = document.querySelectorAll(selector);
      if (matches.length !== 1) throw new Error('Expected one element for ' + selector);
      return matches[0];
    };
    const opener = one(trigger);
    const panel = one(popover);
    const destination = one(target);
    if (document.activeElement !== opener || !panel.matches(':popover-open') || !panel.contains(destination)) {
      throw new Error('Focus the trigger, open the popover, and select a target inside it first.');
    }
    let entered = false;
    let left = false;
    let closed = false;
    const onFocus = event => {
      if (event.target === destination) entered = true;
      else if (entered) left = true;
    };
    const onToggle = event => { if (event.newState === 'closed') closed = true; };
    document.addEventListener('focusin', onFocus);
    panel.addEventListener('beforetoggle', onToggle);
    return {
      finish() {
        const active = document.activeElement;
        const open = panel.matches(':popover-open');
        return {
          ok: entered && !left && !closed && open && active === destination,
          entered, left, closed, open,
          active: active ? active.id ? '#' + active.id : active.tagName.toLowerCase() : null,
        };
      },
      dispose() {
        document.removeEventListener('focusin', onFocus);
        panel.removeEventListener('beforetoggle', onToggle);
      },
    };
  }, { trigger, popover, target });
  try {
    await page.keyboard.press('Tab');
    return await receipt.evaluate(async (observer, ms) => {
      // Deliberately observe beyond the component's close timer, not merely
      // the focus state at the moment the keystroke has arrived.
      await new Promise(resolve => setTimeout(resolve, ms));
      return observer.finish();
    }, settleMs);
  } finally {
    await receipt.evaluate(observer => observer.dispose());
    await receipt.dispose();
  }
}

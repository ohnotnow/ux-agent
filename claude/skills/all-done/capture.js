// Takes the screenshots and clips for an all-done report. Copy to .all-done/<report>/capture.js, set BASE and OUT,
// replace the example steps at the end, and run from .all-done/.scratch-app with:
//   playwright-cli -s=all-done run-code --filename=../<report>/capture.js
async page => {
  const BASE = 'http://127.0.0.1:8979'; // the address of the app
  const OUT = '../<report>'; // relative to .all-done/.scratch-app, where the browser is opened
  const SIZE = { width: 1280, height: 800 };
  const pause = ms => page.waitForTimeout(ms);
  page.setDefaultTimeout(8000); // a step that can't find something says so quickly; loading a page still gets longer
  page.setDefaultNavigationTimeout(30000);

  // Laravel's debug bar covers the bottom of the page in the developer's running app.
  // Not a <style> element, as an app's content security policy can block those.
  await page.addInitScript(() => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync('.phpdebugbar { display: none !important; }');
    document.adoptedStyleSheets.push(sheet);
  });

  // A red ring and label round one element, the label 'above' or 'below' it, or 'inside' at its right-hand end.
  // In a tightly packed list a label covers the next row: pass '' for a ring alone, and let the caption say it.
  // Popovers, so that they show above an open modal.
  const ring = async (target, label, place = 'above') => {
    await target.evaluate(node => node.scrollIntoView({ block: 'center' }));
    await pause(300);
    await target.evaluate((node, [label, place]) => {
      const box = node.getBoundingClientRect(), pad = 6, colour = '#c8102e';
      const add = (styles, text = '') => {
        const el = document.createElement('div');
        el.dataset.ring = '';
        el.popover = 'manual';
        el.textContent = text;
        Object.assign(el.style, { position: 'fixed', inset: 'auto', margin: 0, boxSizing: 'border-box', pointerEvents: 'none', ...styles });
        document.body.append(el);
        el.showPopover();
        return el;
      };
      add({ left: box.left - pad + 'px', top: box.top - pad + 'px', width: box.width + pad * 2 + 'px', height: box.height + pad * 2 + 'px',
        padding: 0, border: '4px solid ' + colour, borderRadius: '8px', background: 'transparent' });
      if (!label) return;
      const tag = add({ padding: '6px 10px', border: 0, borderRadius: '6px', maxWidth: '360px', background: colour, color: '#fff',
        font: '600 16px system-ui, sans-serif' }, label);
      const size = tag.getBoundingClientRect(), gap = pad + 6;
      const tops = { above: box.top - gap - size.height, below: box.bottom + gap, inside: box.top + (box.height - size.height) / 2 };
      const left = place === 'inside' ? box.right - size.width : box.left - pad;
      tag.style.top = (tops[place] < 8 ? tops.below : tops[place]) + 'px';
      tag.style.left = Math.max(8, Math.min(left, innerWidth - size.width - 8)) + 'px';
    }, [label, place]);
  };

  // A screenshot of what is on screen, with any rings: shot('02-form', [[locator, 'New', 'below'], ...]).
  // Rings are placed where things are at that moment, so everything ringed must fit on screen together.
  const shot = async (name, rings = []) => {
    for (const [target, label, place] of rings) await ring(target, label, place);
    await page.screenshot({ path: OUT + '/' + name + '.png' });
    await page.evaluate(() => document.querySelectorAll('[data-ring]').forEach(el => el.remove()));
  };

  // A clip of whatever the steps do, with a visible pointer and a red dot on each click.
  const clip = async (name, steps) => {
    await page.screencast.showActions({ duration: 800, style: {
      point: 'width: 24px; height: 24px; border-radius: 50%; background: rgba(255, 0, 0, .6); box-shadow: 0 0 0 3px #fff',
      title: 'display: none',
    } });
    await page.screencast.start({ path: OUT + '/' + name + '.webm', size: SIZE });
    await pause(900);
    await steps();
    await pause(1500);
    await page.screencast.stop();
    await page.screencast.hideActions();
  };

  const type = (target, text) => target.pressSequentially(text, { delay: 50 });

  const logIn = async (base = BASE, username = 'admin2x', password = 'secret') => {
    await page.context().clearCookies(); // so the script can be run again
    await page.goto(base + '/login');
    await page.getByLabel('Username').fill(username);
    await page.getByLabel('Password').fill(password);
    await page.getByRole('button', { name: 'Log In' }).click();
    await page.waitForURL(url => !url.pathname.startsWith('/login'));
  };

  // ---- This report's steps ----
  await logIn();

  await page.goto(BASE + '/teams');
  await shot('01-button', [[page.getByRole('button', { name: 'Add a team' }), 'New', 'below']]);

  await clip('02-add', async () => {
    await page.getByRole('button', { name: 'Add a team' }).click();
    await pause(900);
    await type(page.getByLabel('Name'), 'Library');
    await page.getByRole('button', { name: 'Save' }).click();
    await page.getByText('Library').waitFor(); // wait for the result, so the clip shows it
  });

  return 'done';
}

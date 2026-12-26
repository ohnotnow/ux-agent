// Takes the screenshots and clips for an all-done report. Copy to .all-done/<report>/capture.js, set BASE and OUT,
// replace the example steps, and run from .all-done/.scratch-app with:
//   playwright-cli -s=all-done run-code --filename=../<report>/capture.js
async page => {
  const BASE = 'http://127.0.0.1:8979';
  const OUT = '../2026-12-24-unscannable-machines-and-root-badges'; // relative to .all-done/.scratch-app, where the browser is opened
  const SIZE = { width: 1280, height: 800 };
  const pause = ms => page.waitForTimeout(ms);

  // Laravel's debug bar covers the bottom of the page in the developer's running app.
  await page.addInitScript(() => addEventListener('DOMContentLoaded', () => {
    const style = document.createElement('style');
    style.textContent = '.phpdebugbar { display: none !important; }';
    document.head.append(style);
  }));

  // A red ring and label round one element, the label 'above' or 'below' it, or 'inside' at its right-hand end.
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

  await page.goto(BASE + '/machines');
  await shot('01-button', [[page.getByRole('button', { name: "Add a machine we can't scan" }), 'New button']]);

  await page.getByRole('button', { name: "Add a machine we can't scan" }).click();
  await pause(700);
  await page.getByRole('button', { name: 'Add machine', exact: true }).click();
  await page.getByText('The name field is required.').waitFor();
  await shot('03-errors', [[page.getByText('The what it is field is required.'), 'This one reads oddly', 'inside']]);

  await page.goto(BASE + '/machines');
  await clip('02-add', async () => {
    await page.getByRole('button', { name: "Add a machine we can't scan" }).click();
    await pause(900);
    await type(page.getByLabel('Name', { exact: true }), 'door-entry-pc');
    await page.getByLabel('Team that looks after it').selectOption({ label: 'Infrastructure' });
    await type(page.getByLabel('What it is'), 'OS/2');
    await type(page.getByLabel('Description'), 'Runs the door entry system. Not on the network. Being replaced in the summer.');
    await pause(500);
    await page.getByRole('button', { name: 'Add machine', exact: true }).click();
    await page.getByRole('heading', { name: 'door-entry-pc' }).waitFor();
    await pause(1200);
  });
  const added = page.url();

  await page.goto(BASE + '/machines?status=cannot-be-scanned');
  await shot('04-list', [[page.getByRole('row', { name: /spectrometer-pc/ }), 'Unknown and Never, not 0 and a date', 'below']]);

  await page.getByRole('link', { name: 'old-catalogue' }).click();
  await page.getByText('We know about this one').waitFor();
  await pause(600);
  await shot('05-page', [[page.getByRole('button', { name: 'Edit' }).locator('xpath=ancestor::div[contains(@class, "flex-wrap")][1]'), 'Anyone signed in can use these', 'below']]);

  await page.goto(added);
  await clip('06-edit-and-remove', async () => {
    await page.getByRole('button', { name: 'Edit' }).click();
    await pause(900);
    await page.getByLabel('Description').fill('');
    await type(page.getByLabel('Description'), 'Replaced. Waiting to be collected.');
    await pause(400);
    await page.getByRole('button', { name: 'Save' }).click();
    await page.getByText('Replaced. Waiting to be collected.').first().waitFor();
    await pause(1500);
    await page.getByRole('button', { name: 'Remove' }).first().click();
    await pause(1500);
    await page.getByRole('dialog').getByRole('button', { name: 'Remove' }).click();
    await page.waitForURL(url => url.pathname === '/machines');
    await pause(900);
  });

  await page.goto(BASE + '/overview');
  await pause(900);
  await shot('07-overview', [[page.getByText("2 machines can't be scanned"), 'Its own quiet line', 'inside']]);

  await page.goto(BASE + '/teams/6');
  await pause(900);
  await shot('08-banner-still-green', [[page.getByText("1 machine can't be scanned"), 'Mentioned, but the banner stays green', 'inside']]);

  // The badges, from the developer's running app: look only. It has the agent's real sample imported.
  const RUNNING = 'https://patch-agent-backend.bothy.localhost';
  await logIn(RUNNING);
  await page.goto(RUNNING + '/machines/41');
  await page.getByText('Listening on the network').first().click();
  await pause(900);
  await shot('09-badges', [[page.getByText(/Runs as root/).first(), 'Root stands out']]);

  return 'done';
}

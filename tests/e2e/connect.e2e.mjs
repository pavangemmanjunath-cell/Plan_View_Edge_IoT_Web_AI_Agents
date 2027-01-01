// The "Connect your AI model" page: a visitor brings their own key, the agents use it,
// and a remembered key is stored only encrypted. A script stands in for the model and the provider.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startSites, launch, useServer, scriptModel, ask, chatShows, WEB, BUS, SHOTS } from './harness.mjs';

let stopSites, browser;
before(async () => { stopSites = await startSites(); browser = await launch(); });
after(async () => { await browser?.close(); stopSites?.(); });
const KEY = `otk_e2e_${'k'.repeat(40)}`;

test('connect page: a visitor\'s own key, kept only in the tab, drives the agents', async () => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await useServer(context, null);
  const log = await scriptModel(context, {
    // The page's answer itself does not matter here (the live status needs the 3D view running): the test is about the key.
    coordinator: ({ results }) => results.length ? { say: `Status read: ${results[0].name === 'website_get_live_status'}.` } : { call: { name: 'website_get_live_status', args: {} } },
  });
  try {
    const page = await context.newPage();
    await page.goto(`${WEB}/connect.html`);
    await page.locator('#key').fill(KEY);
    assert.equal(await page.locator('#provider').inputValue(), 'otari', 'the provider is guessed from the key');
    assert.equal(await page.locator('#key').getAttribute('type'), 'password');
    await page.locator('#test').click();
    await page.locator('#result.ok').waitFor({ timeout: 20000 });
    await page.screenshot({ path: `${SHOTS}connect-page.png` });
    await page.locator('#key-form button[type=submit]').click();
    await page.waitForURL(/#assistant$/);
    await page.waitForFunction(() => { const i = document.querySelector('#ns-input'); return i && !i.disabled; }, null, { timeout: 30000 });
    await ask(page, 'What is happening now?');
    await chatShows(page, /Status read: true\./, 60000);
    assert.ok(log.some(e => e.auth === `Bearer ${KEY}`), 'the key went to the provider');
    const stored = await page.evaluate(() => JSON.stringify(localStorage) + document.cookie);
    assert.ok(!stored.includes(KEY), 'the plain key is not kept on the device');
  } finally { await context.close(); }
});

test('connect page: a remembered key is encrypted, a wrong passphrase fails, and forget removes it', async () => {
  const context = await browser.newContext();
  await useServer(context, null);
  await scriptModel(context, { coordinator: () => ({ say: 'Ready.' }) });
  try {
    const page = await context.newPage();
    await page.goto(`${BUS}/connect.html`);
    await page.locator('#key').fill(KEY);
    await page.locator('input[name=keep][value=vault]').check();
    await page.locator('#pass').fill('a long passphrase');
    await page.locator('#pass2').fill('a long passphrase');
    await page.locator('#key-form button[type=submit]').click();
    await page.waitForURL(/#assistant$/);
    const vault = await page.evaluate(() => localStorage.getItem('equalview-key-vault-v1'));
    assert.match(vault, /AES-GCM/);
    assert.ok(!vault.includes(KEY), 'only the encrypted form is stored');
    const next = await context.newPage();
    await next.goto(`${BUS}/connect.html`);
    await next.locator('#unlock').waitFor();
    await next.locator('#unlock-pass').fill('not the passphrase');
    await next.locator('#unlock-form button[type=submit]').click();
    await next.locator('#result', { hasText: 'does not open' }).waitFor({ timeout: 20000 });
    await next.locator('#forget-all').click();
    assert.equal(await next.evaluate(() => localStorage.getItem('equalview-key-vault-v1')), null);
  } finally { await context.close(); }
});

test('connect page: the chat links to it when no model is connected', async () => {
  const context = await browser.newContext();
  await useServer(context, null);
  try {
    const page = await context.newPage();
    await page.goto(WEB);
    const link = page.locator('#assistant-status a[href="connect.html"]');
    await link.waitFor({ timeout: 30000 });
    assert.match(await link.innerText(), /own key/);
  } finally { await context.close(); }
});

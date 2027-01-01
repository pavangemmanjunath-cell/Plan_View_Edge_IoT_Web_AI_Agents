// The "Connect your AI model" page: provider guessing, address checks, and the passphrase lock.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PROVIDERS, providerForKey, routerProblem, sealSetup, openSetup, ROUNDS } from '../web/connect.js';

const here = p => new URL(`../${p}`, import.meta.url);

test('connect page: both sites serve the same page, script and style', () => {
  for (const f of ['connect.html', 'connect.js', 'connect.css']) {
    assert.equal(readFileSync(here(`web/${f}`), 'utf8'), readFileSync(here(`bus-desk/${f}`), 'utf8'), f);
  }
});

test('connect page: the key is guessed from its prefix, longest prefix first', () => {
  assert.equal(providerForKey('sk-ant-api03-xyz').id, 'anthropic');
  assert.equal(providerForKey('sk-or-v1-xyz').id, 'openrouter');
  assert.equal(providerForKey('sk-proj-xyz').id, 'openai');
  assert.equal(providerForKey('gsk_xyz').id, 'groq');
  assert.equal(providerForKey('AIzaXYZ').id, 'google');
  assert.equal(providerForKey('otk_xyz').id, 'otari');
  assert.equal(providerForKey('something-else'), null);
  assert.ok(PROVIDERS.some(p => p.id === 'custom'), 'any OpenAI-compatible address can be used');
});

test('connect page: only https addresses, or http on this computer', () => {
  assert.equal(routerProblem('https://api.anthropic.com/v1'), '');
  assert.equal(routerProblem('http://localhost:11434/v1'), '');
  assert.match(routerProblem('http://evil.example/v1'), /https/);
  assert.match(routerProblem('https://user:pw@api.example.com/v1'), /password/);
  assert.match(routerProblem('not a url'), /full address/);
});

test('connect page: a remembered key is stored only encrypted, and only the passphrase opens it', async () => {
  const setup = { key: 'sk-ant-test-0123456789-secret', router: 'https://api.anthropic.com/v1', model: 'claude-sonnet-4-6', provider: 'anthropic' };
  const sealed = await sealSetup(setup, 'correct horse battery');
  assert.equal(sealed.rounds, ROUNDS);
  assert.ok(ROUNDS >= 600000);
  assert.ok(!JSON.stringify(sealed).includes('secret'), 'the plain key is not in the stored form');
  assert.deepEqual(await openSetup(sealed, 'correct horse battery'), setup);
  await assert.rejects(openSetup(sealed, 'wrong passphrase'));
  const again = await sealSetup(setup, 'correct horse battery');
  assert.notEqual(again.data, sealed.data, 'a fresh salt and nonce each time');
});

test('connect page: no inline script, and the key never goes into a URL or storage in plain form', () => {
  const html = readFileSync(here('web/connect.html'), 'utf8'), js = readFileSync(here('web/connect.js'), 'utf8');
  assert.match(html, /script-src 'self';/);
  assert.doesNotMatch(html, /<script>(?!<\/script>)/);
  assert.match(html, /type="password"/);
  assert.doesNotMatch(js, /localStorage\.setItem\([^)]*key\.value/);
  assert.doesNotMatch(js, /[?&]key=/);
  for (const f of ['web/_headers', 'bus-desk/_headers']) assert.match(readFileSync(here(f), 'utf8'), /\/connect\.html\n  X-Frame-Options: DENY/);
});

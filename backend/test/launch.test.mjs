import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';

process.env.NODE_ENV = 'production';
process.env.FRONTEND_URL = 'https://propaar.netlify.app';
process.env.ALLOWED_ORIGINS = 'https://test.example.com';
process.env.GEMINI_API_KEY = 'fixture-only';
process.env.JWT_SECRET = 'fixture-only-test-secret';
process.env.SMTP_HOST = '';
process.env.SMTP_USER = '';
process.env.SMTP_PASS = '';
const { createApp } = await import('../dist/app.js');
const { GeminiProvider } = await import('../dist/providers/gemini.provider.js');

test('missing SMTP never writes a working authentication link to logs', async t => {
  const mail = await import('../dist/utils/email.js');
  const logs = [];
  for (const level of ['log', 'warn', 'info', 'error']) t.mock.method(console, level, (...args) => logs.push(args));
  assert.equal(mail.isSmtpConfigured(), false);
  for (const send of [mail.sendMagicLinkEmail, mail.sendVerificationEmail, mail.sendPasswordResetEmail]) {
    await assert.rejects(send('private@example.test', 'private-link-token'), /Email unavailable/);
  }
  assert.doesNotMatch(JSON.stringify(logs), /private@example|private-link-token/);
});

test('production accepts the store extension and site and keeps database details private', async t => {
  const server = createApp().listen(0, '127.0.0.1');
  t.after(() => new Promise(resolve => server.close(resolve)));
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  const headers = { Origin: 'chrome-extension://fjooklahcpljejjjcojldnfhhbjgabpd' };
  const health = await fetch(base + '/health', { headers });
  assert.equal(health.status, 200);
  assert.equal(health.headers.get('access-control-allow-origin'), headers.Origin);
  assert.equal(health.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(health.headers.has('x-powered-by'), false);
  assert.equal((await health.json()).details, undefined);
  const ping = await fetch(base, { headers: { Origin: 'https://chatgpt.com' } });
  assert.equal(ping.status, 200);
  assert.equal(ping.headers.get('access-control-allow-origin'), '*');
  assert.equal(ping.headers.has('access-control-allow-credentials'), false);

  for (const site of [process.env.FRONTEND_URL, 'https://test.example.com']) {
    const result = await fetch(base + '/api/v1/analyze', {
      method: 'OPTIONS', headers: { Origin: site, 'Access-Control-Request-Method': 'POST' },
    });
    assert.equal(result.status, 204);
    assert.equal(result.headers.get('access-control-allow-origin'), site);
    assert.equal(result.headers.get('access-control-allow-credentials'), 'true');
  }
  for (const site of ['https://unlisted.example.com', 'chrome-extension://' + 'a'.repeat(32)]) {
    const result = await fetch(base + '/api/v1/analyze', { method: 'POST', headers: { Origin: site } });
    assert.equal(result.status, 403);
    assert.equal(result.headers.has('access-control-allow-origin'), false);
  }
});

test('provider keeps private response text out of logs and errors', async t => {
  const logs = [];
  t.mock.method(console, 'error', (...args) => logs.push(args));
  t.mock.method(globalThis, 'fetch', async () => new Response('private provider detail', { status: 429 }));
  await assert.rejects(new GeminiProvider().complete({
    messages: [{ role: 'user', content: 'sample draft' }],
  }), error => error.code === 'RATE_LIMIT' && !error.message.includes('private provider detail'));
  assert.doesNotMatch(JSON.stringify(logs), /private provider detail|sample draft/);
});

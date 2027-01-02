import assert from 'node:assert/strict';
import { test } from 'node:test';
import { once } from 'node:events';
import { createHash, randomBytes } from 'node:crypto';
import nodemailer from 'nodemailer';
import { OAuth2Client } from 'google-auth-library';

const origin = 'https://propaar.netlify.app';
Object.assign(process.env, {
  NODE_ENV: 'production', FRONTEND_URL: origin, JWT_SECRET: randomBytes(32).toString('hex'),
  GOOGLE_CLIENT_ID: 'fixture-google', APPLE_CLIENT_ID: 'fixture-apple', GEMINI_API_KEY: 'fixture-key',
  SMTP_HOST: 'smtp.invalid', SMTP_USER: 'noreply@example.test', SMTP_PASS: 'fixture',
  SMTP_FROM: 'noreply@example.test', MONGODB_URI: '',
});
const mail = [];
const original = nodemailer.createTransport;
nodemailer.createTransport = () => ({ sendMail: async message => mail.push(message) });
const { createApp } = await import('../dist/app.js');
nodemailer.createTransport = original;
const { AuthWindow } = await import('../dist/middleware/authLimit.js');
const { User } = await import('../dist/models/User.js');
const { AnalysisService } = await import('../dist/services/analysis.service.js');
const { signToken, verifyToken } = await import('../dist/utils/jwt.js');
const address = 'member@gmail.com';
const http = globalThis.fetch;

async function fixture(t) {
  const server = createApp().listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  const counters = new Map();
  t.mock.method(AuthWindow, 'findOneAndUpdate', async ({ _id }, update) => {
    assert.match(_id, /^[0-9a-f]{64}$/);
    assert.ok(update.$setOnInsert.expiresAt > new Date());
    counters.set(_id, (counters.get(_id) ?? 0) + 1);
    return { count: counters.get(_id) };
  });
  const base = 'http://127.0.0.1:' + server.address().port + '/api/v1/';
  return (path, body, cookie = '', source = origin) => http(base + path, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', cookie, ...(source ? { Origin: source } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
}

function mockGoogle(t, email = address) {
  t.mock.method(OAuth2Client.prototype, 'verifyIdToken', async () => ({
    getPayload: () => ({ sub: 'google-sub', email, email_verified: true, name: 'New name' }),
  }));
}

test('verified email accounts and mismatched Google subjects are never linked by address', async t => {
  const request = await fixture(t);
  mockGoogle(t);
  for (const provider of ['email', 'google']) {
    const user = new User({ provider, providerId: 'other', email: address, name: 'Member', isEmailVerified: true });
    const find = t.mock.method(User.collection, 'findOne', async query => query.email ? user.toObject() : null);
    const response = await request('auth/google', { idToken: 'credential' });
    assert.equal(response.status, 409);
    assert.equal(response.headers.has('set-cookie'), false);
    find.mock.restore();
  }
});

test('Google replaces a pending email identity without retaining unverified credentials or sessions', async t => {
  const request = await fixture(t);
  mockGoogle(t);
  const user = new User({ provider: 'email', email: address, name: 'Old name', verificationToken: 'old', password: 'old' });
  t.mock.method(User.collection, 'findOne', async query => query.email ? user.toObject() : null);
  t.mock.method(User.collection, 'findOneAndUpdate', async (filter, update) => {
    assert.equal(filter.provider, 'email');
    assert.ok(filter.$or.some(term => term.isEmailVerified === false));
    for (const field of ['password', 'verificationToken', 'resetPasswordToken', 'magicLinkHash']) assert.ok(update.$unset[field]);
    assert.deepEqual(update.$set.sessionIds, []);
    assert.equal(update.$set.providerId, 'google-sub');
    return { ...user.toObject(), ...update.$set };
  });
  t.mock.method(User.collection, 'updateOne', async filter => {
    assert.equal(typeof filter.authVersion, 'string');
    return { matchedCount: 1 };
  });
  const result = await request('auth/google', { idToken: 'credential' });
  assert.equal(result.status, 200);
  assert.match(result.headers.get('set-cookie'), /HttpOnly; Secure; SameSite=None/);
  assert.equal((await result.json()).token, undefined);
});

test('Apple endpoints stay disabled even if a legacy client ID is configured', async t => {
  const request = await fixture(t);
  for (const path of ['auth/apple', 'auth/apple/challenge']) {
    const response = await request(path, {});
    assert.equal(response.status, 404);
    assert.equal(response.headers.has('set-cookie'), false);
  }
});

test('production enforces trusted origins, removes account lookup and limits email requests', async t => {
  const request = await fixture(t);
  const input = { email: address };
  assert.equal((await request('auth/logout', {}, '', '')).status, 403);
  assert.equal((await request('auth/check', input)).status, 404);
  assert.equal((await request('auth/microsoft', {})).status, 404);
  t.mock.method(User, 'findOneAndUpdate', async () => null);
  for (let i = 0; i < 4; i++) {
    const result = await request('auth/forgot-password', input);
    assert.equal(result.status, 200);
    assert.equal((await result.json()).exists, undefined);
  }
  const blocked = await request('auth/forgot-password', { email: address.toUpperCase() });
  assert.equal(blocked.status, 429);
  assert.ok(Number(blocked.headers.get('retry-after')) > 0);
});

test('email verification and password recovery store only digests, consume once and revoke sessions', async t => {
  const request = await fixture(t);
  const logs = [];
  for (const level of ['log', 'error', 'warn', 'info']) t.mock.method(console, level, (...args) => logs.push(args));
  const password = 'fixture-secret-password';
  const user = {};
  t.mock.method(User.collection, 'insertOne', async doc => {
    Object.assign(user, doc);
    return { insertedId: user._id };
  });
  const matches = filter => Object.entries(filter).every(([field, expected]) =>
    expected?.$gt ? user[field] > expected.$gt : String(user[field] ?? '') === String(expected ?? ''));
  t.mock.method(User.collection, 'findOne', async filter => matches(filter) ? { ...user } : null);
  const apply = update => {
    Object.assign(user, update.$set);
    for (const key of Object.keys(update.$unset ?? {})) delete user[key];
    if (update.$push?.sessionIds) user.sessionIds.push(...update.$push.sessionIds.$each);
  };
  t.mock.method(User.collection, 'findOneAndUpdate', async (filter, update) => {
    if (!matches(filter)) return null;
    apply(update);
    return { ...user };
  });
  t.mock.method(User.collection, 'updateOne', async (filter, update) => {
    if (!matches(filter)) return { matchedCount: 0 };
    apply(update);
    return { matchedCount: 1 };
  });
  const extract = () => mail.at(-1).html.match(/#token=([a-f0-9]{64})/)[1];
  const digest = raw => createHash('sha256').update(raw).digest('hex');
  assert.equal((await request('auth/signup', { email: address, name: 'Member', password })).status, 201);
  const verification = extract();
  assert.equal(user.verificationToken, digest(verification));
  assert.notEqual(user.password, password);
  const confirm = () => request('auth/verify-email', { token: verification, password });
  const verified = await confirm();
  assert.equal(verified.status, 200);
  assert.equal((await confirm()).status, 400);
  const cookie = verified.headers.get('set-cookie').split(';')[0];
  assert.equal((await request('auth/me', null, cookie)).status, 200);
  const creds = { email: address, password };
  assert.equal((await request('auth/login', creds)).status, 200);
  assert.equal((await request('auth/email/send', { email: address })).status, 200);
  const magic = extract();
  assert.equal(user.magicLinkHash, digest(magic));
  assert.equal((await request('auth/email/verify', { token: magic })).status, 200);
  assert.equal((await request('auth/email/verify', { token: magic })).status, 400);
  assert.equal((await request('auth/forgot-password', { email: address })).status, 200);
  const reset = extract();
  assert.equal(user.resetPasswordToken, digest(reset));
  const change = () => request('auth/reset-password', { token: reset, password: 'new-fixture-password' });
  assert.equal((await change()).status, 200);
  assert.equal((await change()).status, 400);
  assert.deepEqual(user.sessionIds, []);
  assert.equal((await request('auth/me', null, cookie)).status, 401);
  assert.equal((await request('auth/login', creds)).status, 401);
  for (const secret of [verification, magic, reset, password, address]) {
    assert.equal(JSON.stringify(logs).includes(secret), false);
  }
});

test('only opted-in AI reviews pass prior conversation to analysis, including earlier extension versions', async t => {
  const request = await fixture(t);
  const user = new User({ email: address, name: 'Member', isEmailVerified: true });
  const token = signToken(user.id, address);
  const cookie = 'token=' + token;
  user.sessionIds = [verifyToken(token).jti];
  const sent = [];
  t.mock.method(User, 'findById', () => ({ select: async () => user }));
  t.mock.method(User, 'findOneAndUpdate', async () => user);
  t.mock.method(User, 'updateOne', async () => ({ modifiedCount: 1 }));
  t.mock.method(AnalysisService.prototype, 'analyze', async (_prompt, _platform, _answers, history) => {
    sent.push(history);
    return { analysis: { needsClarification: true } };
  });
  const prompt = 'Please shorten this';
  const prior = Array.from({ length: 6 }, (_, index) => ({ role: 'user', content: 'context ' + index }));
  const post = (platform, history) => request('analyze', { prompt, platform, history }, cookie);
  assert.equal((await post('chatgpt', prior)).status, 200);
  user.styleVersion = 'enabled';
  assert.equal((await post('gmail', prior)).status, 200);
  assert.equal((await post('linkedin', prior)).status, 200);
  assert.equal((await post('claude', [...prior, { role: 'user', content: prompt }])).status, 200);
  assert.equal((await post('gemini', [...prior, ...prior.slice(0, 1)])).status, 400);
  assert.deepEqual(sent, [[], [], [], prior]);
});

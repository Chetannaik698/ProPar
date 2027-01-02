import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';

process.env.GEMINI_API_KEY = 'fixture-only';
process.env.JWT_SECRET = 'propar-private-fixture-secret';
process.env.NODE_ENV = 'test';
process.env.GOOGLE_CLIENT_ID = 'fixture.apps.googleusercontent.com';
const { createApp } = await import('../dist/app.js');
const { User } = await import('../dist/models/User.js');
const { AnalysisService } = await import('../dist/services/analysis.service.js');
const { summarizeUsage } = await import('../dist/services/credits.service.js');
const { signToken, verifyToken } = await import('../dist/utils/jwt.js');
const { AuthWindow } = await import('../dist/middleware/authLimit.js');

test('the daily balance resets at Pacific midnight in winter and summer while scores persist', () => {
  for (const midnight of ['2027-01-02T08:00:00Z', '2027-07-02T07:00:00Z']) {
    const today = new Date(midnight);
    const yesterday = new Date(today.getTime() - 1);
    const reviews = [{ requestId: randomUUID(), platform: 'gmail', completedAt: yesterday, score: 60 }];
    assert.equal(summarizeUsage(reviews, undefined, yesterday).remaining, 4);
    const fresh = summarizeUsage(reviews, undefined, today);
    assert.equal(fresh.remaining, 5);
    assert.equal(fresh.used, 0);
    assert.equal(fresh.activity.length, 1);
    assert.equal(fresh.averageScore, 60);
    // Legacy reviews have no creditDay. Charge a review that spans midnight to its reservation day.
    reviews.push({ requestId: randomUUID(), platform: 'gemini', completedAt: today, score: 90 },
      { requestId: randomUUID(), platform: 'claude', creditDay: midnight.slice(0, 8) + '01', completedAt: today, score: 90 });
    const usage = summarizeUsage(reviews, undefined, today);
    assert.equal(usage.used, 1);
    assert.equal(usage.remaining, 4);
    assert.equal(usage.averageScore, 80);
    assert.equal(usage.activity.length, 3);
  }
});

test('Google sign-in refreshes the photo and shares the existing balance with the extension cookie', async t => {
  t.mock.method(AuthWindow, 'findOneAndUpdate', async () => ({ count: 1 }));
  const { OAuth2Client } = await import('google-auth-library');
  const account = new User({
    name: 'Sam', email: 'sam@example.test', provider: 'google', providerId: 'google-id',
    avatarUrl: 'https://lh3.googleusercontent.com/old',
    reviews: [{ requestId: randomUUID(), platform: 'gemini', score: 92, completedAt: new Date() }],
  }).toObject();
  const picture = 'https://lh3.googleusercontent.com/current';
  t.mock.method(OAuth2Client.prototype, 'verifyIdToken', async ({ audience }) => {
    assert.equal(audience, process.env.GOOGLE_CLIENT_ID);
    return { getPayload: () => ({ sub: 'google-id', email_verified: true, email: account.email, name: account.name, picture }) };
  });
  t.mock.method(User.collection, 'findOne', async () => ({ ...account }));
  t.mock.method(User.collection, 'updateOne', async (_filter, update) => {
    Object.assign(account, update.$set);
    if (update.$push?.sessionIds) account.sessionIds.push(...update.$push.sessionIds.$each);
    if (update.$pull?.sessionIds) account.sessionIds = account.sessionIds.filter(id => id !== update.$pull.sessionIds);
    return { matchedCount: 1, modifiedCount: 1 };
  });
  const server = createApp().listen(0, '127.0.0.1');
  t.after(() => new Promise(resolve => server.close(resolve)));
  await once(server, 'listening');
  const url = 'http://127.0.0.1:' + server.address().port + '/api/v1/auth/';
  const login = await fetch(url + 'google', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken: 'fixture' }),
  });
  assert.equal(login.status, 200);
  const cookie = login.headers.get('set-cookie');
  assert.match(cookie, /HttpOnly/);
  const response = await login.json();
  assert.equal(response.token, undefined);
  const user = response.user;
  assert.equal(user.usage.remaining, 4);
  assert.equal(user.avatarUrl, picture);
  const headers = { cookie: cookie.split(';')[0] };
  const profile = await fetch(url + 'me', { headers });
  assert.equal(profile.headers.get('cache-control'), 'no-store');
  const data = (await profile.json()).user;
  assert.equal(data.id, user.id);
  assert.equal(data.avatarUrl, picture);
  assert.equal(data.usage.remaining, 4);
  const logout = await fetch(url + 'logout', { method: 'POST', headers });
  assert.match(logout.headers.get('set-cookie'), /Max-Age=0/);
  assert.equal((await fetch(url + 'me', { headers })).status, 401);
});

test('five daily credits are shared across installs and concurrent reviews', async t => {
  const account = new User({ name: 'Sam', email: 'sam@example.test', provider: 'google', avatarUrl: 'https://lh3.googleusercontent.com/example' });
  const token = signToken(account.id, account.email);
  account.isEmailVerified = true;
  account.sessionIds = [verifyToken(token).jti];
  const reviews = [];
  // Exercise the real schema and Mongoose casting against an isolated fixture collection.
  const data = () => ({ ...account.toObject(), reviews: structuredClone(reviews) });
  t.mock.method(User.collection, 'findOne', async () => data());
  t.mock.method(User.collection, 'updateOne', async (filter, update) => {
    assert.equal(String(filter._id), account.id);
    if (update.$pull) {
      const criteria = update.$pull.reviews;
      const index = reviews.findIndex(r => !r.completedAt && (criteria.requestId
        ? r.requestId === criteria.requestId : r.expiresAt <= criteria.expiresAt.$lte));
      if (index >= 0) reviews.splice(index, 1);
      return { modifiedCount: Number(index >= 0) };
    }
    throw new Error('Unexpected update');
  });
  t.mock.method(User.collection, 'findOneAndUpdate', async (filter, update) => {
    if (update.$push) {
      const record = update.$push.reviews;
      const [count, limit] = filter.$expr.$lt;
      assert.equal(limit, 5);
      assert.match(record.creditDay, /^\d{4}-\d{2}-\d{2}$/);
      assert.deepEqual(count.$size.$filter.input, { $ifNull: ['$reviews', []] });
      const [day, today] = count.$size.$filter.cond.$eq;
      assert.equal(day.$ifNull[0], '$$review.creditDay');
      assert.equal(day.$ifNull[1].$dateToString.timezone, 'America/Los_Angeles');
      assert.equal(today, record.creditDay);
      assert.equal(filter['reviews.requestId'].$ne, record.requestId);
      if (reviews.filter(r => r.creditDay === today).length >= limit || reviews.some(r => r.requestId === record.requestId)) return null;
      reviews.push(record.toObject?.() ?? record);
      return data();
    }
    const r = reviews.find(row => row.requestId === filter.reviews.$elemMatch.requestId && !row.completedAt);
    if (!r) return null;
    r.score = update.$set['reviews.$.score'];
    r.completedAt = update.$set['reviews.$.completedAt'];
    delete r.expiresAt;
    return data();
  });
  let calls = 0;
  t.mock.method(AnalysisService.prototype, 'analyze', async (prompt) => {
    calls++;
    if (prompt === 'fail') throw new Error('fixture provider offline');
    await new Promise(resolve => setTimeout(resolve, 15));
    return { analysis: { thinkingScore: prompt === 'first' ? 60 : 80, improvedPrompt: 'Updated', needsClarification: prompt === 'clarify' } };
  });
  const server = createApp().listen(0, '127.0.0.1');
  t.after(() => new Promise(resolve => server.close(resolve)));
  await once(server, 'listening');
  const api = 'http://127.0.0.1:' + server.address().port + '/api/v1/';
  const auth = { cookie: 'token=' + token };
  const me = async () => (await (await fetch(api + 'auth/me', { headers: auth })).json()).user;
  const post = (prompt, id = randomUUID(), headers = auth) => fetch(api + 'analyze', {
    method: 'POST', headers: { ...headers, 'Content-Type': 'application/json', 'X-Request-Id': id },
    body: JSON.stringify({ prompt, platform: 'claude', userId: 'someone-else' }),
  });
  assert.equal((await post('draft', undefined, {})).status, 401);
  assert.equal((await post('draft', undefined, { cookie: 'token=invalid' })).status, 401);
  assert.equal((await post('  ')).status, 400);
  assert.equal(calls, 0);
  assert.equal((await post('fail')).status, 500);
  assert.equal((await post('clarify')).status, 200);
  assert.equal(reviews.length, 0);
  assert.deepEqual((await me()).usage, { total: 5, remaining: 5, used: 0, averageScore: null, activity: [] });
  const id = randomUUID();
  assert.equal((await (await post('first', id)).json()).meta.creditsRemaining, 4);
  assert.equal((await post('first', id)).status, 409);
  reviews.push({ requestId: randomUUID(), expiresAt: new Date(0) });
  const responses = await Promise.all(Array.from({ length: 12 }, () => post('private draft')));
  assert.equal(responses.filter(response => response.ok).length, 4);
  const exhausted = await post('sixth', undefined, { Authorization: 'Bearer ' + token });
  assert.equal(exhausted.status, 403);
  assert.equal((await exhausted.json()).error.code, 'CREDITS_EXHAUSTED');
  assert.equal(calls, 7);
  const user = await me();
  assert.equal(user.avatarUrl, account.avatarUrl);
  assert.equal(user.usage.remaining, 0);
  assert.equal(user.usage.used, 5);
  assert.equal(user.usage.averageScore, 76);
  assert.equal(user.usage.activity[0].platform, 'claude');
  assert.doesNotMatch(JSON.stringify([reviews, user]), /private draft|someone-else/);
  for (const review of reviews) {
    review.creditDay = '2020-01-01';
    review.completedAt = new Date('2020-01-01T12:00:00Z');
  }
  const renewed = await me();
  assert.equal(renewed.usage.remaining, 5);
  assert.equal(renewed.usage.activity.length, 5);
  assert.equal((await post('first', id)).status, 409);
  assert.equal((await (await post('new day')).json()).meta.creditsRemaining, 4);
  assert.equal((await me()).usage.activity.length, 6);
});

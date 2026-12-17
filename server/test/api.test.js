// Integration tests. Requires a running MongoDB (uses MONGODB_URI, default: local "personal-todo-test" db).
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const app = require('../src/app');

let server, base;
const call = async (path, { method = 'GET', body, token } = {}) => {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, data: await res.json() };
};
const hour = 3600 * 1000;
const iso = (offsetHours) => new Date(Date.now() + offsetHours * hour).toISOString();

before(async () => {
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/personal-todo-test');
  await mongoose.connection.dropDatabase();
  await new Promise((r) => (server = app.listen(0, r)));
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  server.close();
});

const register = async (name) =>
  (await call('/auth/register', { method: 'POST', body: { name, email: `${name}@example.com`, password: 'secret123' } })).data;

test('auth: register, duplicate, login, bad password, validation', async () => {
  const r = await call('/auth/register', { method: 'POST', body: { name: 'Zed', email: 'Zed@Example.com', password: 'secret123' } });
  assert.equal(r.status, 201);
  assert.ok(r.data.token);
  assert.equal(r.data.user.password, undefined);

  const dup = await call('/auth/register', { method: 'POST', body: { name: 'Zed', email: 'zed@example.com', password: 'secret123' } });
  assert.equal(dup.status, 409);

  assert.equal((await call('/auth/register', { method: 'POST', body: { name: 'X', email: 'bad', password: 'secret123' } })).status, 400);
  assert.equal((await call('/auth/register', { method: 'POST', body: { name: 'X', email: 'x@y.com', password: '123' } })).status, 400);

  assert.equal((await call('/auth/login', { method: 'POST', body: { email: 'zed@example.com', password: 'secret123' } })).status, 200);
  assert.equal((await call('/auth/login', { method: 'POST', body: { email: 'zed@example.com', password: 'wrong' } })).status, 401);
});

test('task routes require authentication', async () => {
  assert.equal((await call('/tasks')).status, 401);
  assert.equal((await call('/tasks', { token: 'garbage' })).status, 401);
  assert.equal((await call('/profile')).status, 401);
});

test('task CRUD, toggle, validation', async () => {
  const { token } = await register('crud');
  const bad = await call('/tasks', { method: 'POST', token, body: { title: '', dueDate: iso(1) } });
  assert.equal(bad.status, 400);
  assert.equal((await call('/tasks', { method: 'POST', token, body: { title: 'x', dueDate: 'nope' } })).status, 400);
  assert.equal((await call('/tasks', { method: 'POST', token, body: { title: 'x', dueDate: iso(1), priority: 'urgent' } })).status, 400);

  const created = await call('/tasks', { method: 'POST', token, body: { title: 'Write report', description: 'Q4', priority: 'high', dueDate: iso(5) } });
  assert.equal(created.status, 201);
  const id = created.data._id;

  const edited = await call(`/tasks/${id}`, { method: 'PUT', token, body: { title: 'Write final report', description: 'Q4', priority: 'low', dueDate: iso(6) } });
  assert.equal(edited.data.title, 'Write final report');
  assert.equal(edited.data.priority, 'low');

  const done = await call(`/tasks/${id}/toggle`, { method: 'PATCH', token });
  assert.equal(done.data.completed, true);
  assert.ok(done.data.completedAt);
  const reopened = await call(`/tasks/${id}/toggle`, { method: 'PATCH', token });
  assert.equal(reopened.data.completed, false);
  assert.equal(reopened.data.completedAt, null);

  assert.equal((await call(`/tasks/${id}`, { method: 'DELETE', token })).status, 200);
  assert.equal((await call(`/tasks/${id}`, { token })).status, 404);
});

test('overview: pending / completed / overdue / upcoming, search and filters', async () => {
  const { token } = await register('overview');
  const mk = (body) => call('/tasks', { method: 'POST', token, body });
  await mk({ title: 'Late invoice', priority: 'high', dueDate: iso(-48) });          // overdue
  await mk({ title: 'Buy milk (100% organic)', priority: 'low', dueDate: iso(24) }); // upcoming
  await mk({ title: 'Plan trip', description: 'Book flights', priority: 'medium', dueDate: iso(72) }); // upcoming
  const finished = (await mk({ title: 'Old chore', priority: 'low', dueDate: iso(-5) })).data;
  await call(`/tasks/${finished._id}/toggle`, { method: 'PATCH', token });          // completed

  const titles = async (qs) => (await call(`/tasks?${qs}`, { token })).data.map((t) => t.title);
  assert.equal((await titles('status=all')).length, 4);
  assert.deepEqual(await titles('status=overdue'), ['Late invoice']);
  assert.deepEqual(await titles('status=completed'), ['Old chore']);
  assert.equal((await titles('status=pending')).length, 3);
  assert.deepEqual(await titles('status=upcoming'), ['Buy milk (100% organic)', 'Plan trip']);
  assert.deepEqual(await titles('priority=high'), ['Late invoice']);
  assert.deepEqual(await titles('search=flights'), ['Plan trip']);
  assert.deepEqual(await titles('search=' + encodeURIComponent('100% organic')), ['Buy milk (100% organic)']); // regex chars are escaped
  assert.equal((await call('/tasks?status=bogus', { token })).status, 400);

  const summary = (await call('/tasks/summary', { token })).data;
  assert.deepEqual(summary, { all: 4, pending: 3, completed: 1, overdue: 1, upcoming: 2 });
});

test('privacy: a user can never view, edit, complete or delete another user\'s task', async () => {
  const alice = await register('alice');
  const bob = await register('bob');
  const task = (await call('/tasks', { method: 'POST', token: alice.token, body: { title: 'Alice secret', dueDate: iso(3) } })).data;
  const body = { title: 'Hacked', dueDate: iso(3) };

  // Bob cannot read it directly, edit it, toggle it or delete it.
  assert.equal((await call(`/tasks/${task._id}`, { token: bob.token })).status, 404);
  assert.equal((await call(`/tasks/${task._id}`, { method: 'PUT', token: bob.token, body })).status, 404);
  assert.equal((await call(`/tasks/${task._id}/toggle`, { method: 'PATCH', token: bob.token })).status, 404);
  assert.equal((await call(`/tasks/${task._id}`, { method: 'DELETE', token: bob.token })).status, 404);

  // It does not appear in Bob's list, search or counts.
  assert.equal((await call('/tasks', { token: bob.token })).data.length, 0);
  assert.equal((await call('/tasks?search=secret', { token: bob.token })).data.length, 0);
  assert.equal((await call('/tasks/summary', { token: bob.token })).data.all, 0);

  // Bob cannot create a task owned by Alice by passing a user id.
  const spoof = await call('/tasks', { method: 'POST', token: bob.token, body: { ...body, user: alice.user.id } });
  assert.equal(spoof.status, 201);
  assert.notEqual(spoof.data.user, alice.user.id);
  assert.equal((await call('/tasks', { token: alice.token })).data.length, 1);

  // Alice's task is untouched.
  const still = (await call(`/tasks/${task._id}`, { token: alice.token })).data;
  assert.equal(still.title, 'Alice secret');
  assert.equal(still.completed, false);

  // Malformed ids are handled safely.
  assert.equal((await call('/tasks/not-an-id', { token: alice.token })).status, 404);
});

test('profile: update details, email clash, change password', async () => {
  const carol = await register('carol');
  await register('dave');
  const { token } = carol;

  const upd = await call('/profile', { method: 'PUT', token, body: { name: 'Carol B', email: 'carol.b@example.com' } });
  assert.equal(upd.data.name, 'Carol B');
  assert.equal((await call('/profile', { method: 'PUT', token, body: { name: 'Carol', email: 'dave@example.com' } })).status, 409);

  assert.equal((await call('/profile/password', { method: 'PUT', token, body: { currentPassword: 'wrong', newPassword: 'newsecret1' } })).status, 400);
  assert.equal((await call('/profile/password', { method: 'PUT', token, body: { currentPassword: 'secret123', newPassword: '123' } })).status, 400);
  assert.equal((await call('/profile/password', { method: 'PUT', token, body: { currentPassword: 'secret123', newPassword: 'newsecret1' } })).status, 200);

  assert.equal((await call('/auth/login', { method: 'POST', body: { email: 'carol.b@example.com', password: 'secret123' } })).status, 401);
  assert.equal((await call('/auth/login', { method: 'POST', body: { email: 'carol.b@example.com', password: 'newsecret1' } })).status, 200);
});

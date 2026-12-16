// Smoke test: runs the whole monolith (backend + database) and checks the main flow
process.env.DB_FILE = ':memory:';
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const app = require('../server');

let server, base, token;
const call = async (path, method = 'GET', body, auth = true) => {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(auth && token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, data: await res.json() };
};

before(() => new Promise(resolve => {
  server = app.listen(0, () => { base = `http://localhost:${server.address().port}`; resolve(); });
}));
after(() => server.close());

test('lists restaurants and filters by category', async () => {
  const all = await call('/api/restaurants');
  assert.ok(all.data.length >= 6);
  const pizza = await call('/api/restaurants?category=Pizza');
  assert.strictEqual(pizza.data.length, 1);
});

test('sorts restaurants by rating', async () => {
  const { data } = await call('/api/restaurants?sort=rating');
  assert.ok(data[0].rating >= data[1].rating);
});

test('signup, order and track', async () => {
  const s = await call('/api/auth/signup', 'POST', { name: 'Test', email: 'test@example.com', password: 'secret1' }, false);
  assert.strictEqual(s.status, 201);
  token = s.data.token;

  const r = await call('/api/restaurants/1');
  const item = r.data.menu[0];
  const o = await call('/api/orders', 'POST', {
    restaurantId: 1, items: [{ id: item.id, qty: 2 }], address: '12 Main Road', phone: '9999999999', payment: 'UPI',
  });
  assert.strictEqual(o.status, 201);

  const tracked = await call('/api/orders/' + o.data.id);
  assert.strictEqual(tracked.data.status, 'Placed');
  assert.strictEqual(tracked.data.subtotal, item.price * 2);
  assert.strictEqual(tracked.data.total, item.price * 2 + Math.round(item.price * 2 * 0.05) + 30);
});

test('orders need login', async () => {
  const res = await call('/api/orders', 'GET', null, false);
  assert.strictEqual(res.status, 401);
});

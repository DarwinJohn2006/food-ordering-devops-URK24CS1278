// Frontend: plain JavaScript single page app. Talks to the backend at /api.
const app = document.getElementById('app');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => '₹' + n;

let token = localStorage.getItem('token');
let user = JSON.parse(localStorage.getItem('user') || 'null');
let cart = JSON.parse(localStorage.getItem('cart') || '{"restaurantId":null,"restaurantName":"","items":{}}');
let filters = { category: '', sort: '', veg: false, rating: false, fast: false };
let menuCache = null;
let pollTimer = null;

function saveCart() { localStorage.setItem('cart', JSON.stringify(cart)); renderNav(); }
function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 1800);
}
async function api(path, method = 'GET', body) {
  const res = await fetch('/api' + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong');
  return data;
}
function setUser(data) {
  token = data.token; user = data.user;
  localStorage.setItem('token', token); localStorage.setItem('user', JSON.stringify(user));
}
function logout() {
  token = null; user = null;
  localStorage.removeItem('token'); localStorage.removeItem('user');
  renderNav(); location.hash = '#/login';
}
const cartCount = () => Object.values(cart.items).reduce((s, i) => s + i.qty, 0);
const cartTotal = () => Object.values(cart.items).reduce((s, i) => s + i.qty * i.price, 0);

function renderNav() {
  document.getElementById('nav').innerHTML = user
    ? `<a href="#/">Home</a><a href="#/orders">My Orders</a><a href="#/cart">Cart (${cartCount()})</a><a id="out">Logout (${esc(user.name)})</a>`
    : `<a href="#/">Home</a><a href="#/cart">Cart (${cartCount()})</a><a href="#/login">Login</a><a href="#/signup">Sign up</a>`;
  const out = document.getElementById('out');
  if (out) out.onclick = logout;
}

// ---------- Auth pages ----------
function authPage(mode) {
  const signup = mode === 'signup';
  app.innerHTML = `<div class="card form"><h2>${signup ? 'Create account' : 'Login'}</h2>
    ${signup ? '<label>Name</label><input id="name">' : ''}
    <label>Email</label><input id="email" type="email">
    <label>Password</label><input id="password" type="password">
    <p class="error" id="err"></p>
    <button id="go" style="width:100%">${signup ? 'Sign up' : 'Login'}</button>
    <p class="muted">${signup ? 'Already have an account? <a href="#/login">Login</a>' : 'New here? <a href="#/signup">Create an account</a>'}</p></div>`;
  document.getElementById('go').onclick = async () => {
    try {
      const body = { email: email.value, password: password.value };
      if (signup) body.name = document.getElementById('name').value;
      setUser(await api(signup ? '/auth/signup' : '/auth/login', 'POST', body));
      renderNav(); location.hash = '#/';
    } catch (e) { document.getElementById('err').textContent = e.message; }
  };
}

// ---------- Home ----------
async function homePage() {
  const cats = await api('/categories');
  app.innerHTML = `<h2>Hungry? Order food 🍴</h2>
    <div class="chips" id="chips"></div>
    <div class="bar">
      <select id="sort"><option value="">Sort: Default</option><option value="rating">Rating (high to low)</option>
        <option value="price_low">Price (low to high)</option><option value="price_high">Price (high to low)</option></select>
      <label class="check"><input type="checkbox" id="veg"> Veg only</label>
      <label class="check"><input type="checkbox" id="rating"> Rating 4.0+</label>
      <label class="check"><input type="checkbox" id="fast"> Fast delivery</label>
    </div><div class="grid" id="list"></div>`;
  const chips = document.getElementById('chips');
  chips.innerHTML = ['All', ...cats].map(c => `<span class="chip ${(filters.category || 'All') === c ? 'on' : ''}" data-c="${esc(c)}">${esc(c)}</span>`).join('');
  chips.onclick = e => { if (e.target.dataset.c) { filters.category = e.target.dataset.c === 'All' ? '' : e.target.dataset.c; homePage(); } };
  sort.value = filters.sort; veg.checked = filters.veg; rating.checked = filters.rating; fast.checked = filters.fast;
  sort.onchange = () => { filters.sort = sort.value; loadList(); };
  veg.onchange = () => { filters.veg = veg.checked; loadList(); };
  rating.onchange = () => { filters.rating = rating.checked; loadList(); };
  fast.onchange = () => { filters.fast = fast.checked; loadList(); };
  loadList();
}
async function loadList() {
  const q = new URLSearchParams();
  if (filters.category) q.set('category', filters.category);
  if (filters.sort) q.set('sort', filters.sort);
  if (filters.veg) q.set('veg', '1');
  if (filters.rating) q.set('rating', '1');
  if (filters.fast) q.set('fast', '1');
  const list = await api('/restaurants?' + q);
  document.getElementById('list').innerHTML = list.length ? list.map(r => `
    <div class="card rest" onclick="location.hash='#/restaurant/${r.id}'">
      <div class="emoji">${r.emoji}</div><h3>${esc(r.name)}</h3>
      <div class="muted">${esc(r.cuisine)}</div>
      <p><span class="badge">★ ${r.rating}</span> &nbsp; ${r.delivery_mins} mins &nbsp; • &nbsp; ${money(r.price_for_two)} for two</p>
    </div>`).join('') : '<p class="muted">No restaurants match these filters.</p>';
}

// ---------- Restaurant menu ----------
async function restaurantPage(id) {
  const r = menuCache = await api('/restaurants/' + id);
  const groups = {};
  r.menu.forEach(m => (groups[m.category] = groups[m.category] || []).push(m));
  app.innerHTML = `<a href="#/">← Back</a>
    <h2>${r.emoji} ${esc(r.name)}</h2><p class="muted">${esc(r.cuisine)} • ★ ${r.rating} • ${r.delivery_mins} mins</p>
    ${Object.entries(groups).map(([cat, items]) => `<div class="card" style="margin-bottom:14px"><h3>${esc(cat)}</h3>
      ${items.map(m => `<div class="row"><div><span class="${m.is_veg ? 'veg' : 'nonveg'}"></span>${esc(m.name)}<div class="muted">${money(m.price)}</div></div>
      <button class="small" onclick="addItem(${m.id})">Add</button></div>`).join('')}</div>`).join('')}`;
}
function addItem(itemId) {
  const r = menuCache, m = r.menu.find(x => x.id === itemId);
  if (cart.restaurantId && cart.restaurantId !== r.id) {
    if (!confirm('Your cart has items from another restaurant. Clear it and start a new cart?')) return;
    cart = { restaurantId: null, restaurantName: '', items: {} };
  }
  cart.restaurantId = r.id; cart.restaurantName = r.name;
  cart.items[m.id] = cart.items[m.id] || { id: m.id, name: m.name, price: m.price, qty: 0 };
  cart.items[m.id].qty++;
  saveCart(); toast(m.name + ' added');
}

// ---------- Cart ----------
function changeQty(id, d) {
  cart.items[id].qty += d;
  if (cart.items[id].qty <= 0) delete cart.items[id];
  if (!Object.keys(cart.items).length) cart = { restaurantId: null, restaurantName: '', items: {} };
  saveCart(); cartPage();
}
function totals() {
  const sub = cartTotal(), tax = Math.round(sub * 0.05), fee = 30;
  return { sub, tax, fee, total: sub + tax + fee };
}
function totalsHtml(t) {
  return `<div class="totals"><div><span>Item total</span><span>${money(t.sub)}</span></div>
    <div><span>Tax (5%)</span><span>${money(t.tax)}</span></div>
    <div><span>Delivery fee</span><span>${money(t.fee)}</span></div>
    <div class="grand"><span>Grand total</span><span>${money(t.total)}</span></div></div>`;
}
function cartPage() {
  const items = Object.values(cart.items);
  if (!items.length) { app.innerHTML = '<h2>Your cart</h2><p class="muted">Your cart is empty. <a href="#/">Browse restaurants</a></p>'; return; }
  app.innerHTML = `<h2>Your cart – ${esc(cart.restaurantName)}</h2><div class="card">
    ${items.map(i => `<div class="row"><div>${esc(i.name)}<div class="muted">${money(i.price)}</div></div>
      <div class="qty"><button class="light small" onclick="changeQty(${i.id},-1)">−</button><b>${i.qty}</b>
      <button class="light small" onclick="changeQty(${i.id},1)">+</button></div><b>${money(i.price * i.qty)}</b></div>`).join('')}
    ${totalsHtml(totals())}</div><p><button onclick="location.hash='#/checkout'">Proceed to checkout</button></p>`;
}

// ---------- Checkout ----------
function checkoutPage() {
  if (!user) { toast('Please log in to checkout'); location.hash = '#/login'; return; }
  if (!cartCount()) { location.hash = '#/cart'; return; }
  app.innerHTML = `<h2>Checkout</h2><div class="card form" style="margin:0 auto 20px">
    <label>Delivery address</label><textarea id="address" rows="3"></textarea>
    <label>Phone number</label><input id="phone" type="tel">
    <label>Payment</label><select id="payment"><option>Cash on Delivery</option><option>UPI</option><option>Card</option></select>
    <p class="muted" style="margin-top:14px">Estimated delivery: 30–40 minutes</p>${totalsHtml(totals())}
    <p class="error" id="err"></p><button id="place" style="width:100%">Place order</button></div>`;
  document.getElementById('place').onclick = async () => {
    try {
      const res = await api('/orders', 'POST', {
        restaurantId: cart.restaurantId,
        items: Object.values(cart.items).map(i => ({ id: i.id, qty: i.qty })),
        address: address.value, phone: phone.value, payment: payment.value,
      });
      cart = { restaurantId: null, restaurantName: '', items: {} }; saveCart();
      location.hash = '#/order/' + res.id;
    } catch (e) { document.getElementById('err').textContent = e.message; }
  };
}

// ---------- Order tracking ----------
async function orderPage(id) {
  if (!user) { location.hash = '#/login'; return; }
  const o = await api('/orders/' + id);
  app.innerHTML = `<h2>Order #${o.id} – ${o.emoji} ${esc(o.restaurant_name)}</h2><div class="card">
    <h3 style="margin-top:0">Status: ${esc(o.status)}</h3>
    <div class="steps">${o.stages.map((s, i) => `<div class="step ${i < o.stage ? 'done' : ''} ${i === o.stage ? 'now' : ''}">
      <div class="dot">${i < o.stage || o.status === 'Delivered' ? '✓' : i + 1}</div>${esc(s)}</div>`).join('')}</div>
    <p class="muted">${o.status === 'Delivered' ? 'Your order has been delivered. Enjoy your meal!' : 'Estimated delivery: about ' + o.delivery_mins + ' minutes. This page updates by itself.'}</p>
    ${o.status === 'Delivered' ? `<p>Need help? Support: <a href="tel:+911800000000">1800 000 000</a> • Restaurant: <a href="tel:${esc(o.restaurant_phone.replace(/\s/g, ''))}">${esc(o.restaurant_phone)}</a></p>` : ''}
  </div><div class="card" style="margin-top:14px"><h3 style="margin-top:0">Order details</h3>
    ${o.items.map(i => `<div class="row"><span>${esc(i.name)} × ${i.qty}</span><span>${money(i.price * i.qty)}</span></div>`).join('')}
    ${totalsHtml({ sub: o.subtotal, tax: o.tax, fee: o.delivery_fee, total: o.total })}
    <p class="muted">Deliver to: ${esc(o.address)}<br>Phone: ${esc(o.phone)} • Payment: ${esc(o.payment)}</p></div>`;
  if (o.status !== 'Delivered') pollTimer = setTimeout(() => orderPage(id).catch(() => {}), 3000);
}
async function ordersPage() {
  if (!user) { location.hash = '#/login'; return; }
  const list = await api('/orders');
  app.innerHTML = '<h2>My orders</h2>' + (list.length ? list.map(o => `
    <div class="card rest" style="margin-bottom:12px" onclick="location.hash='#/order/${o.id}'">
      <b>${o.emoji} ${esc(o.restaurant_name)}</b> <span class="badge">${esc(o.status)}</span>
      <div class="muted">Order #${o.id} • ${money(o.total)} • ${new Date(o.created_at * 1000).toLocaleString()}</div></div>`).join('')
    : '<p class="muted">No orders yet. <a href="#/">Order something tasty</a></p>');
}

// ---------- Router ----------
async function route() {
  clearTimeout(pollTimer);
  const [, page, arg] = (location.hash || '#/').split('/');
  try {
    if (page === 'login' || page === 'signup') authPage(page);
    else if (page === 'restaurant') await restaurantPage(arg);
    else if (page === 'cart') cartPage();
    else if (page === 'checkout') checkoutPage();
    else if (page === 'order') await orderPage(arg);
    else if (page === 'orders') await ordersPage();
    else await homePage();
  } catch (e) {
    if (e.message === 'Please log in first') { logout(); return; }
    app.innerHTML = `<p class="error">${esc(e.message)}</p>`;
  }
}
window.addEventListener('hashchange', route);
renderNav(); route();

const express = require('express');
const db = require('../db');
const { requireLogin } = require('./auth');

const router = express.Router();
router.use(requireLogin);

const TAX_RATE = 0.05;
const DELIVERY_FEE = 30;

// Demo delivery timeline (in seconds) so the status changes quickly while testing
const STAGES = [
  { status: 'Placed', until: 10 },
  { status: 'Preparing', until: 30 },
  { status: 'Picked up', until: 50 },
  { status: 'On the way', until: 80 },
  { status: 'Delivered', until: Infinity },
];

function withStatus(order) {
  const elapsed = Math.floor(Date.now() / 1000) - order.created_at;
  order.stage = STAGES.findIndex(s => elapsed < s.until);
  order.status = STAGES[order.stage].status;
  order.stages = STAGES.map(s => s.status);
  return order;
}

router.post('/', (req, res) => {
  const { restaurantId, items, address, phone, payment } = req.body || {};
  if (!address || !phone) return res.status(400).json({ error: 'Address and phone number are required' });
  if (!Array.isArray(items) || items.length === 0) return res.status(400).json({ error: 'Cart is empty' });

  const restaurant = db.prepare('SELECT * FROM restaurants WHERE id = ?').get(restaurantId);
  if (!restaurant) return res.status(404).json({ error: 'Restaurant not found' });

  // Prices are read from the database, never trusted from the browser
  const lines = [];
  for (const it of items) {
    const qty = Math.floor(Number(it.qty));
    const row = db.prepare('SELECT * FROM menu_items WHERE id = ? AND restaurant_id = ?').get(it.id, restaurant.id);
    if (!row || !(qty > 0) || qty > 20) return res.status(400).json({ error: 'Invalid item in cart' });
    lines.push({ name: row.name, price: row.price, qty });
  }

  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const tax = Math.round(subtotal * TAX_RATE);
  const total = subtotal + tax + DELIVERY_FEE;

  const orderId = db.transaction(() => {
    const id = db.prepare(
      `INSERT INTO orders (user_id,restaurant_id,address,phone,payment,subtotal,tax,delivery_fee,total,created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?)`
    ).run(req.user.id, restaurant.id, String(address).trim(), String(phone).trim(),
          String(payment || 'Cash on Delivery'), subtotal, tax, DELIVERY_FEE, total,
          Math.floor(Date.now() / 1000)).lastInsertRowid;
    const add = db.prepare('INSERT INTO order_items (order_id,name,price,qty) VALUES (?,?,?,?)');
    for (const l of lines) add.run(id, l.name, l.price, l.qty);
    return id;
  })();

  res.status(201).json({ id: orderId });
});

router.get('/', (req, res) => {
  const rows = db.prepare(
    `SELECT o.*, r.name AS restaurant_name, r.emoji FROM orders o
     JOIN restaurants r ON r.id = o.restaurant_id WHERE o.user_id = ? ORDER BY o.id DESC`
  ).all(req.user.id);
  res.json(rows.map(withStatus));
});

router.get('/:id', (req, res) => {
  const o = db.prepare(
    `SELECT o.*, r.name AS restaurant_name, r.emoji, r.phone AS restaurant_phone, r.delivery_mins
     FROM orders o JOIN restaurants r ON r.id = o.restaurant_id WHERE o.id = ? AND o.user_id = ?`
  ).get(req.params.id, req.user.id);
  if (!o) return res.status(404).json({ error: 'Order not found' });
  o.items = db.prepare('SELECT name,price,qty FROM order_items WHERE order_id = ?').all(o.id);
  res.json(withStatus(o));
});

module.exports = router;

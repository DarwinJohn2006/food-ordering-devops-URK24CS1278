const express = require('express');
const db = require('../db');

const router = express.Router();

// List categories (Pizza, Burger, Biryani ...)
router.get('/categories', (req, res) => {
  res.json(db.prepare('SELECT DISTINCT category FROM menu_items ORDER BY category').all().map(r => r.category));
});

// List restaurants with category, sort and filters
router.get('/restaurants', (req, res) => {
  const { category, sort, veg, rating, fast } = req.query;
  const where = [];
  const params = [];

  if (category) {
    where.push('r.id IN (SELECT restaurant_id FROM menu_items WHERE category = ?)');
    params.push(category);
  }
  if (veg === '1') where.push('r.id NOT IN (SELECT restaurant_id FROM menu_items WHERE is_veg = 0)');
  if (rating === '1') where.push('r.rating >= 4.0');
  if (fast === '1') where.push('r.delivery_mins <= 25');

  const orderBy = { rating: 'r.rating DESC', price_low: 'r.price_for_two ASC', price_high: 'r.price_for_two DESC' }[sort] || 'r.id ASC';
  const sql = `SELECT r.* FROM restaurants r ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY ${orderBy}`;
  res.json(db.prepare(sql).all(...params));
});

// One restaurant with its menu
router.get('/restaurants/:id', (req, res) => {
  const r = db.prepare('SELECT * FROM restaurants WHERE id = ?').get(req.params.id);
  if (!r) return res.status(404).json({ error: 'Restaurant not found' });
  r.menu = db.prepare('SELECT id,name,category,price,is_veg FROM menu_items WHERE restaurant_id = ? ORDER BY category, id').all(r.id);
  res.json(r);
});

module.exports = router;

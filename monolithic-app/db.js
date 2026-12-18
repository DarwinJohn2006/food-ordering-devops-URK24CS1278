// Database layer: SQLite file + tables + sample data (part of the same monolith)
const Database = require('better-sqlite3');
const path = require('path');

const db = new Database(process.env.DB_FILE || path.join(__dirname, 'food.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id)
);
CREATE TABLE IF NOT EXISTS restaurants (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  cuisine TEXT NOT NULL,
  emoji TEXT NOT NULL,
  rating REAL NOT NULL,
  price_for_two INTEGER NOT NULL,
  delivery_mins INTEGER NOT NULL,
  phone TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS menu_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  restaurant_id INTEGER NOT NULL REFERENCES restaurants(id),
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  price INTEGER NOT NULL,
  is_veg INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id),
  restaurant_id INTEGER NOT NULL REFERENCES restaurants(id),
  address TEXT NOT NULL,
  phone TEXT NOT NULL,
  payment TEXT NOT NULL,
  subtotal INTEGER NOT NULL,
  tax INTEGER NOT NULL,
  delivery_fee INTEGER NOT NULL,
  total INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS order_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id),
  name TEXT NOT NULL,
  price INTEGER NOT NULL,
  qty INTEGER NOT NULL
);
`);

// Sample data (added only when the database is empty)
function seed() {
  if (db.prepare('SELECT COUNT(*) AS n FROM restaurants').get().n > 0) return;

  const addR = db.prepare(
    'INSERT INTO restaurants (name,cuisine,emoji,rating,price_for_two,delivery_mins,phone) VALUES (?,?,?,?,?,?,?)'
  );
  const addM = db.prepare(
    'INSERT INTO menu_items (restaurant_id,name,category,price,is_veg) VALUES (?,?,?,?,?)'
  );

  const data = [
    ['Pizza Palace', 'Italian, Pizza', '🍕', 4.4, 500, 30, '+91 90000 11111', [
      ['Margherita Pizza', 'Pizza', 249, 1], ['Farmhouse Pizza', 'Pizza', 329, 1],
      ['Chicken Tikka Pizza', 'Pizza', 379, 0], ['Choco Lava Cake', 'Desserts', 99, 1],
      ['Cold Coffee', 'Drinks', 129, 1]]],
    ['Burger Barn', 'American, Fast Food', '🍔', 4.1, 350, 22, '+91 90000 22222', [
      ['Veg Burger', 'Burger', 129, 1], ['Cheese Burger', 'Burger', 169, 1],
      ['Chicken Burger', 'Burger', 189, 0], ['French Fries', 'Snacks', 99, 1],
      ['Chocolate Shake', 'Drinks', 149, 1]]],
    ['Biryani House', 'Hyderabadi, Biryani', '🍛', 4.6, 600, 40, '+91 90000 33333', [
      ['Chicken Biryani', 'Biryani', 289, 0], ['Mutton Biryani', 'Biryani', 359, 0],
      ['Veg Biryani', 'Biryani', 219, 1], ['Gulab Jamun', 'Desserts', 79, 1],
      ['Sweet Lassi', 'Drinks', 89, 1]]],
    ['Sweet Tooth', 'Desserts, Bakery', '🍰', 4.3, 300, 25, '+91 90000 44444', [
      ['Chocolate Brownie', 'Desserts', 119, 1], ['Red Velvet Slice', 'Desserts', 149, 1],
      ['Vanilla Ice Cream', 'Desserts', 89, 1], ['Filter Coffee', 'Drinks', 59, 1]]],
    ['Karunya Foodcourt', 'South Indian', '🥞', 3.9, 250, 18, '+91 90000 55555', [
      ['Masala Dosa', 'South Indian', 99, 1], ['Idli Sambar', 'South Indian', 69, 1],
      ['Medu Vada', 'Snacks', 59, 1], ['Filter Coffee', 'Drinks', 40, 1]]],
    ['Wok Express', 'Chinese, Asian', '🍜', 4.2, 450, 35, '+91 90000 66666', [
      ['Veg Noodles', 'Chinese', 169, 1], ['Chicken Fried Rice', 'Chinese', 219, 0],
      ['Gobi Manchurian', 'Snacks', 149, 1], ['Lemon Iced Tea', 'Drinks', 79, 1]]],
  ];

  db.transaction(() => {
    for (const [name, cuisine, emoji, rating, pfT, mins, phone, items] of data) {
      const id = addR.run(name, cuisine, emoji, rating, pfT, mins, phone).lastInsertRowid;
      for (const [iname, cat, price, veg] of items) addM.run(id, iname, cat, price, veg);
    }
  })();
}
seed();

module.exports = db;

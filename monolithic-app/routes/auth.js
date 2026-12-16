const express = require('express');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const db = require('../db');

const router = express.Router();

function makeSession(userId) {
  const token = crypto.randomBytes(24).toString('hex');
  db.prepare('INSERT INTO sessions (token,user_id) VALUES (?,?)').run(token, userId);
  return token;
}

// Middleware: checks the token and sets req.user
function requireLogin(req, res, next) {
  const token = (req.headers.authorization || '').replace('Bearer ', '');
  const row = token && db.prepare(
    'SELECT u.id, u.name, u.email FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?'
  ).get(token);
  if (!row) return res.status(401).json({ error: 'Please log in first' });
  req.user = row;
  next();
}

router.post('/signup', (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name || !email || !password) return res.status(400).json({ error: 'Name, email and password are required' });
  if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });
  const mail = String(email).trim().toLowerCase();
  if (db.prepare('SELECT id FROM users WHERE email = ?').get(mail))
    return res.status(409).json({ error: 'Email is already registered' });
  const id = db.prepare('INSERT INTO users (name,email,password_hash) VALUES (?,?,?)')
    .run(String(name).trim(), mail, bcrypt.hashSync(password, 10)).lastInsertRowid;
  res.status(201).json({ token: makeSession(id), user: { id, name: String(name).trim(), email: mail } });
});

router.post('/login', (req, res) => {
  const { email, password } = req.body || {};
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(String(email || '').trim().toLowerCase());
  if (!user || !bcrypt.compareSync(String(password || ''), user.password_hash))
    return res.status(401).json({ error: 'Wrong email or password' });
  res.json({ token: makeSession(user.id), user: { id: user.id, name: user.name, email: user.email } });
});

router.get('/me', requireLogin, (req, res) => res.json(req.user));

module.exports = { router, requireLogin };

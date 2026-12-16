// One server = backend API + frontend files + database (monolithic architecture)
const express = require('express');
const path = require('path');
require('./db'); // creates the tables and sample data

const { router: authRoutes } = require('./routes/auth');
const restaurantRoutes = require('./routes/restaurants');
const orderRoutes = require('./routes/orders');

const app = express();
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api', restaurantRoutes);
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

app.use(express.static(path.join(__dirname, 'public'))); // frontend

if (require.main === module) {
  const port = process.env.PORT || 3000;
  app.listen(port, () => console.log(`Food ordering app running at http://localhost:${port}`));
}

module.exports = app;

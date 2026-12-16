# Food Order & Delivery App (Monolithic Architecture)

A simple food ordering app like Swiggy or Zomato. The **frontend, backend and database are all in one project** and run as **one server**. This is a monolithic architecture.

## What the app can do

- Sign up and log in
- Browse restaurants, see menus
- Filter by food category (Pizza, Burger, Biryani, Desserts...)
- Sort by rating or price, and filter veg only, rating 4.0+, fast delivery
- Add items to the cart (one restaurant at a time), change quantity
- Checkout with address, phone and payment choice
- Track the order: Placed → Preparing → Picked up → On the way → Delivered
- See past orders; after delivery, see support and restaurant phone numbers

## Tech used

| Part | Tool |
|------|------|
| Frontend | HTML, CSS, plain JavaScript (in `public/`) |
| Backend | Node.js + Express (`server.js`, `routes/`) |
| Database | SQLite (`db.js`, file `food.db` is created automatically) |
| Login | bcryptjs password hash + session token |
| Tests | Node built-in test runner (`test/`) |
| CI | GitHub Actions (`.github/workflows/ci.yml`) |

## Folder structure

```
monolithic-app/
├── server.js            one server: API + frontend files
├── db.js                tables + sample restaurants and menus
├── routes/
│   ├── auth.js          signup, login, token check
│   ├── restaurants.js   categories, list, filters, menu
│   └── orders.js        place order, order status, history
├── public/              frontend (index.html, style.css, app.js)
├── test/api.test.js     smoke test
└── package.json
```

## How to run

You need **Node.js 18 or newer** (check with `node --version`).

```bash
cd monolithic-app
npm install
npm start
```

Open **http://localhost:3000** in your browser. Sign up, pick a restaurant, add food, and place an order.

Run the tests:

```bash
npm test
```

## Run it from GitHub

```bash
git clone https://github.com/DarwinJohn2006/food-ordering-devops-URK24CS1278.git
cd food-ordering-devops-URK24CS1278/monolithic-app
npm install
npm start
```

Or open the repository in **GitHub Codespaces** (Code → Codespaces → Create), then run the same `npm install` and `npm start` in its terminal. Codespaces shows a pop-up to open port 3000.

## DevOps workflow for this app

Source code → Git/GitHub → CI (integrate) → Build & test (`npm test`) → Package → CD (release) → Production

Every push to `main` runs the GitHub Actions workflow, which installs the app and runs the tests. GitHub only reads workflows from the **repository root**, so move the `.github` folder out of `monolithic-app` to the root of the repository.

## Notes

- Prices and totals are calculated on the server from the database, not trusted from the browser.
- Delivery status changes by time for demo (about 10s, 30s, 50s, 80s) so you can watch it quickly.
- To reset the data, stop the server and delete `food.db`.

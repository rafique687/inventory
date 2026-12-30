# Sobiz Designs Studio Management

A jewellery inventory and manufacturing application for **Sobiz Designs**. The separately maintained React client talks to a Laravel REST API; inventory and business information are stored in MySQL.

## What is included

- Secure, token-authenticated sign-in using Laravel Sanctum; sign-in tokens expire after 30 days. Administrators manage accounts and company settings; standard users can work with inventory, manufacturing, and the artist workshop.
- An overview of inventory, silver in grams, gemstone weight in carats, low-stock alerts, and active and completed orders.
- Searchable and filterable inventory for silver, gemstones, finished jewellery, and components, with SKU, material details, stock thresholds, and unit costs.
- A silver stock receipt action for existing silver items. Each receipt updates the warehouse balance and records its amount and optional supplier reference in stock activity.
- Manufacturing orders with piece quantities, linked silver and gemstone stock, material estimates, due dates, and a pending → in-production → completed workflow. Completion validates available raw materials, deducts them, and adds finished pieces to the selected jewellery item.
- An auditable stock-movement history for opening stock, inventory adjustments, and production materials and output. Inventory items with recorded movements cannot be deleted.
- An artist directory and workshop with a **pending → issued → in process → completed** job lifecycle. Pending jobs can record a gemstone selected from inventory, its manual size and item shape, design, piece count, and stone weight; stock changes only when materials are issued. Record the actual finished-piece count and silver grams received, and reconcile every issue as returned, included in finished items, or wasted. Only returned material is added back to warehouse stock; silver on hand, cumulative issues, returns, finished-item weight, waste, and outstanding amounts are summarized separately.
- Administrator-only user account management, including creating standard users and changing roles or account access. Public account registration is disabled.
- A separate company settings module for company name, address, contact phone, contact email, and GST number. It starts as **Sobiz Designs** and can be edited in the app.
- A first-admin setup command; there is no public account-registration endpoint.

## Requirements

- PHP 8.2 or newer, Composer, and MySQL 8 or compatible MariaDB.
- Node.js 20.19 or newer and npm.
- PHP extensions `pdo_mysql`, `openssl`, `mbstring`, `fileinfo`, and `zip`.

## Run locally with XAMPP on Windows

1. Start MySQL in the XAMPP Control Panel. Create a database named `sobiz_designs`.
2. Open a terminal in `backend` and configure the Laravel API:

   ```powershell
   Copy-Item .env.example .env
   ```

   Update `DB_DATABASE`, `DB_USERNAME`, and `DB_PASSWORD` in `backend\.env` for your MySQL installation. The local example uses the standard XAMPP MySQL username `root` with an empty password.
3. Install the backend and initialise the database:

   ```powershell
   composer install
   php artisan key:generate
   php artisan migrate --seed
   php artisan admin:create
   php artisan serve --host=127.0.0.1 --port=8000
   ```

   `admin:create` securely prompts for an administrator name, email, and password. Use a password with at least 12 characters.
4. Open a second terminal in `frontend`:

   ```powershell
   Copy-Item .env.example .env
   npm install
   npm run dev
   ```
5. Open the Vite URL (usually `http://localhost:5173`) and sign in with the administrator account you created.

For browser requests during local development, Vite forwards `/api` calls to `http://127.0.0.1:8000`. The Laravel CORS origin is configured by `FRONTEND_URL` in `backend\.env.example`; update it for another frontend origin.

## Project layout

```text
backend/     Laravel 12, REST API, Sanctum, MySQL migrations and tests
frontend/    Separate React, TypeScript, Vite, and Bootstrap application
  src/App.tsx                  App state, API orchestration, routing, and modal flows
  src/components/pages/        Dashboard, inventory, workshop, and admin pages
  src/components/shared.tsx    Reusable form, modal, metric, and empty-state UI
  src/constants.ts             Navigation, labels, and default form values
  src/types.ts                 Shared API and application types
  src/utils.ts                 Shared formatting and stock calculations
```

Laravel 11 could not be installed because Composer's security-advisory policy blocks its affected releases. The backend uses Laravel 12 and currently available non-advisory-blocked dependencies instead; no advisory protections have been disabled or ignored.

## Tests and production

Run backend tests from `backend` with `php artisan test`, and check the frontend with `npm run lint` followed by `npm run build`.

Before deploying, set `APP_ENV=production` and `APP_DEBUG=false`, use a secret application key and a dedicated MySQL account, serve the Laravel `public` directory, configure `FRONTEND_URL`/`VITE_API_URL` for the deployed client, and use HTTPS. Never deploy a local `.env`, a development administrator, or real credentials in source control.

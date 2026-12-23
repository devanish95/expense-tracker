# Expense Tracker

[Live demo](https://expense-tracker-chi-sage-39.vercel.app/) · [Local setup](#local-setup) · [Tests](#tests)

Track income and expenses in Indian rupees, compare six months of cash flow and see how much of this month’s budget is left. Each account has its own transactions and monthly budgets.

![Six months of income and expenses, category breakdown and progress toward a monthly budget](docs/screenshots/overview.png)

The screenshots use fictional records. In this example, spending ₹30,309 against a ₹45,000 budget leaves ₹14,691 for the month.

## Working with transactions

- Record income or expenses with a date, category, description and amount to two decimal places.
- Search descriptions and categories, then narrow the results by type or date range.
- Edit or delete individual entries. Export all matching pages to CSV.
- Switch between dark and light themes on desktop and mobile.

![Transaction form next to searchable history, date filters, pagination and CSV export](docs/screenshots/transactions.png)

## Sign-in and session controls

<p align="center">
  <img src="docs/screenshots/verification.png" width="36%" alt="Email code entry with optional browser trust">
  &nbsp;&nbsp;
  <img src="docs/screenshots/logout.png" width="36%" alt="Sign out here or turn on logout from all devices">
</p>

- **Email verification** — New accounts and untrusted browsers require a six-digit code that expires in five minutes. Google sign-in also uses this check on untrusted browsers.
- **Trusted browsers** — After verification, users can skip email codes on a personal browser for up to 30 days. A password or Google sign-in is still required.
- **Sessions** — Signed sessions use HttpOnly, SameSite=Strict cookies with Secure enabled in production. Normal logout preserves browser trust. Password reset and logout from all devices revoke sessions and browser trust across the account.
- **API controls** — The server checks transaction ownership, limits authentication requests by IP and applies same-origin checks to writes. Response headers include a Content Security Policy.
- **Diagnostics** — Failed transaction requests returning HTTP 500 log the operation, a fixed error category, status and request ID. Match the ID against the response’s X-Request-Id header. The transaction logger omits request bodies, raw exception messages and credentials.

## Architecture

| Layer | Implementation |
| --- | --- |
| Browser | HTML, CSS, JavaScript and Chart.js |
| API | Node.js and Express for authentication, transactions and budgets |
| Storage | MongoDB with Mongoose |
| Identity and mail | bcryptjs, JSON Web Tokens, Google Identity Services and Nodemailer |
| Deployment | Vercel routes the UI and API through `api/index.js` |

## Local setup

Use Node.js 22 or 24, npm, Git, a local or hosted MongoDB database and a Gmail account configured for app passwords. The commands below use PowerShell.

### 1. Install dependencies

```powershell
git clone https://github.com/devanish95/expense-tracker.git
Set-Location expense-tracker
npm ci
npm --prefix backend ci
```

### 2. Configure the server

On a fresh clone, create the local configuration file once. Keep existing configuration if you already have one.

```powershell
if (-not (Test-Path backend/.env)) {
  Copy-Item backend/.env.example backend/.env
}
```

Edit `backend/.env` privately. Keep credentials out of Git and screenshots.

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI` | Connection string for a development database |
| `JWT_SECRET` | Random signing secret unique to this environment |
| `EMAIL_USER` | Gmail address for verification codes and alerts |
| `EMAIL_PASS` | Gmail app password for the sending account |
| `GOOGLE_CLIENT_ID` | OAuth web client ID for Google sign-in |
| `PORT` | Optional local HTTP port, defaults to 5000 |

For Google sign-in, set the same public web client ID in the Google initialization block in `frontend/script.js` and authorize your local and deployed origins in Google Cloud. Keep private credentials on the server.

### 3. Start the app

```powershell
npm start
```

Open [localhost:5000](http://localhost:5000) and register with an inbox you control. Express serves the frontend and API from the same origin. If deploying to Vercel, configure the server variables in the project environment and verify email delivery on the deployment.

## Tests

Run both commands from the repository root.

```powershell
npm --prefix backend test
node --test backend/transaction-logging.test.js
```

The integration suite uses temporary MongoDB storage and simulated email and Google services. The first run may download a MongoDB binary. The suite deliberately triggers HTTP 429 and 503 responses to check rate limits and email failure handling.

The logging suite simulates database failures for listing, creating, updating, deleting and summarizing transactions. It verifies one sanitized event per failure and checks that the request ID matches the response.

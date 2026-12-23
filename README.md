# Expense Tracker

[Open the live app](https://expense-tracker-chi-sage-39.vercel.app/) · [Money planner](#money-planner) · [Local setup](#local-setup) · [Tests](#tests)

Expense Tracker helps you see where your money went, set spending limits and plan for upcoming expenses. It tracks amounts in Indian rupees and works on desktop and mobile in light and dark modes.

![Dashboard showing the balance, six months of income and expenses, and current spending by category](docs/screenshots/overview.png)

*All screenshots use a demo account with fictional transactions.*

## Budgets and savings

The demo account spent **₹30,850 of a ₹42,000 monthly budget** in December. That leaves **₹11,150** for the month, even though Shopping is already **₹300 over** its own limit.

![Category budgets showing Shopping over its limit and Food at 80 percent](docs/screenshots/limits.png)

Set an overall monthly budget and separate limits for individual categories. The wallet shows the sum of category limits, which can differ from the monthly budget. The planner flags spending at 80% of a limit and marks it as reached at 100%.

### Savings goals

Choose a target amount, month and cover. Record contributions as you save. Each goal shows how much is left and the monthly contribution needed to reach it. Recording savings leaves income, expenses and the transaction balance unchanged.

![A laptop goal with ₹33,250 saved toward ₹95,000 and a suggested monthly contribution](docs/screenshots/goals.png)

## Money planner

![Monthly comparison, top expense category, budget alerts and planner tools](docs/screenshots/planner.png)

| Tool | What you can do |
| --- | --- |
| Calendar | Browse months and select a day to see its transactions. |
| Recurring | Schedule monthly income or expenses. Stop future entries while keeping past transactions. |
| Categories | Create an expense category with a name, icon and colour. Use it for transactions and category budgets. |
| Reports | Export matching transactions across all pages to Excel or preview a statement and choose **Print / Save as PDF**. |

**When recurring entries appear.** The app checks for due entries when the planner syncs, including when you open the app. It uses India Standard Time. A schedule set for 31 January posts on the last day of February and returns to 31 March. If you skip a month, the next sync adds missed entries.

### Transactions and reports

Add, edit or delete transactions. Search descriptions and categories, then filter by type, category or date range. Download CSV from transaction history, or use **Money planner → Reports** for Excel and PDF.

<details>
<summary>View the report preview</summary>

![Report preview with income, expenses, net cash flow, category shares and transaction detail](docs/screenshots/statement.png)

</details>

## Account and data controls

- Edit your display name, check whether the browser is trusted and manage your password from **Profile**.
- New accounts and sign-ins on untrusted browsers require a six-digit email code. It expires after five minutes. This also applies to Google sign-in.
- Trust a personal browser for up to 30 days. Signing in still requires a password or Google account. Logging out locally keeps browser trust. Password resets and **Log out from all devices** revoke sessions and browser trust across the account.
- The server checks account ownership, limits authentication requests by IP and checks the origin of writes. It sets a Content Security Policy and uses HttpOnly, SameSite=Strict session cookies with Secure enabled in production.
- Transaction failures that return HTTP 500 include a request ID. Match the response's `X-Request-Id` to the server log without logging credentials, request bodies or raw database errors.

## Architecture

| Layer | Implementation |
| --- | --- |
| Frontend | HTML, CSS, JavaScript and Chart.js in `frontend/` |
| API | Node.js and Express with routes, controllers and middleware in `backend/` |
| Storage | MongoDB with Mongoose. Goal amounts and category limits use integer paise. |
| Authentication | bcryptjs, signed JWT sessions, Google Identity Services and Nodemailer |
| Hosting | Vercel routes the frontend and API through `api/index.js` |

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

Run both commands from the repository root after installing the backend development dependencies.

```powershell
npm --prefix backend test
node --test --test-concurrency=1 backend/categoryBudget.test.js backend/goals.test.js backend/planner.test.js backend/profile.test.js backend/transaction-logging.test.js
```

The first command checks authentication, sessions, transactions and monthly budgets. The second covers category limits, goal updates from multiple tabs, recurring schedules, profile changes and transaction error logging.

Tests use temporary MongoDB storage and simulated email and Google services. The first run may download a MongoDB binary. The suite deliberately triggers HTTP 429 and 503 responses to verify rate limiting and email failure handling. Check the final pass and fail counts.

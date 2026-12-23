# Expense Tracker

[Live demo](https://expense-tracker-chi-sage-39.vercel.app/) · [Features](#features) · [Setup and tests](#setup-and-tests)

Track income and expenses in Indian rupees, compare six months of cash flow and plan savings on desktop or mobile. Switch between light and dark themes.

![Dashboard with income, expenses, balance and a breakdown of spending by category](docs/screenshots/overview.png)

## Features

- **Transactions** — Add, edit and search entries. Filter by date, type or category.
- **Budgets** — Set monthly and category limits. Get alerts at 80% and when you reach a limit.
- **Savings goals** — Track contributions and see how much to save each month to meet a deadline.
- **Money planner** — Browse a daily calendar, create custom categories and schedule monthly transactions. Missed entries appear on the next sync.
- **Reports** — Export filtered transactions to CSV or Excel, or preview and print a PDF statement.

<details>
<summary>View budgets, savings goals, the planner and a sample report</summary>

![Category limits and spending progress](docs/screenshots/limits.png)

![Savings goals and monthly contribution estimates](docs/screenshots/goals.png)

![Money planner with budget alerts and monthly comparisons](docs/screenshots/planner.png)

![Statement preview with totals and transaction details](docs/screenshots/statement.png)

</details>

## Account security

Sign in with a password or Google. New accounts and untrusted browsers require email verification. Users can trust a browser for 30 days or revoke all sessions and browser trust from the logout menu.

The API checks record ownership, limits sign-in attempts and stores signed session tokens in HttpOnly cookies.

## Tech stack

| Layer | Tools |
| --- | --- |
| Frontend | HTML, CSS, JavaScript, Chart.js |
| Backend | Node.js, Express, MongoDB, Mongoose |
| Authentication and email | bcryptjs, JWT, Google Identity Services, Nodemailer |
| Deployment | Vercel |

## Setup and tests

<details>
<summary>Run locally with PowerShell</summary>

Use Node.js 22 or 24, npm, Git, MongoDB and a Gmail account with an app password.

```powershell
git clone https://github.com/devanish95/expense-tracker.git
Set-Location expense-tracker
npm ci
npm --prefix backend ci
if (-not (Test-Path backend/.env)) {
  Copy-Item backend/.env.example backend/.env
}
```

Configure `backend/.env` locally. Keep it out of Git.

| Variable | Value |
| --- | --- |
| `MONGODB_URI` | Development database connection string |
| `JWT_SECRET` | Random signing secret |
| `EMAIL_USER` | Gmail sender address |
| `EMAIL_PASS` | Gmail app password |
| `GOOGLE_CLIENT_ID` | Google OAuth web client ID |
| `PORT` | Optional, defaults to 5000 |

For Google sign-in, use the same public client ID in `frontend/script.js` and authorize the app’s origins in Google Cloud.

```powershell
npm start
```

Open [localhost:5000](http://localhost:5000) and register with an email address you can access.

</details>

<details>
<summary>Run backend tests</summary>

Run both commands from the repository root. The tests use a temporary database and simulated email and Google services. The first run may download MongoDB.

```powershell
npm --prefix backend test
node --test --test-concurrency=1 backend/categoryBudget.test.js backend/goals.test.js backend/planner.test.js backend/profile.test.js backend/transaction-logging.test.js
```

</details>

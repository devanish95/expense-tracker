const API_URL = "/api";

try { localStorage.removeItem("authToken"); } catch {}
const sessionChannel = typeof BroadcastChannel === "function" ? new BroadcastChannel("expense-access") : null;
if (sessionChannel) sessionChannel.onmessage = () => location.reload();
let currentUser = null;
let transactions = [];
let dashboardRows = [];
let currentTypeFilter = "all";
let currentCategoryFilter = "all";
let editingTransactionId = null;
let monthlyChart = null;
let categoryChart = null;

let budgetValue = 0;
let budgetPanel = null;
let budgetInput = null;
let budgetSpentElement = null;
let budgetRemainingElement = null;
let budgetProgress = null;
let budgetStatusElement = null;
let budgetMonthElement = null;

const $ = (id) => document.getElementById(id);

const authSection = $("authSection");
const dashboardSection = $("dashboardSection");

const tabLogin = $("tabLogin");
const tabRegister = $("tabRegister");

const loginForm = $("loginForm");
const registerForm = $("registerForm");

const loginSubmitBtn = $("loginSubmitBtn");
const registerSubmitBtn = $("registerSubmitBtn");

const loginError = $("loginError");

const googleSignInButton =
  $("googleSignInButton");

const googleClickLayer =
  $("googleClickLayer");

const otpLoginToggle =
  $("otpLoginToggle");

const forgotPasswordLink =
  document.querySelector(".forgot-link");

const otpLoginForm =
  $("otpLoginForm");

const otpEmail =
  $("otpEmail");

const otpError =
  $("otpError");

const sendOtpBtn =
  $("sendOtpBtn");

const otpCodeGroup =
  $("otpCodeGroup");

const otpCode =
  $("otpCode");

const verifyOtpBtn =
  $("verifyOtpBtn");

const otpBackBtn =
  $("otpBackBtn");

let otpVerifiedEmail = "";
let passwordResetPanel = null;
let passwordResetInput = null;
let passwordResetConfirmInput = null;
let passwordResetBtn = null;
let passwordResetError = null;

const userNav =
  $("userNav");

const userGreeting =
  $("userGreeting");

const logoutBtn =
  $("logoutBtn");

const transactionForm =
  $("transactionForm");

const formTitle =
  $("formTitle");

const cancelEditBtn =
  $("cancelEditBtn");

const txSubmitBtn =
  $("txSubmitBtn");

const txAmount =
  $("txAmount");

const txCategory =
  $("txCategory");

const txDescription =
  $("txDescription");

const txDate =
  $("txDate");

const totalBalance =
  $("totalBalance");

const totalIncome =
  $("totalIncome");

const totalExpenses =
  $("totalExpenses");

const txList =
  $("txList");

const emptyState =
  $("emptyState");

const txCountBadge =
  $("txCountBadge");

const categoryFilter =
  $("categoryFilter");

const toastContainer =
  $("toastContainer");

const typeExpenseLabel =
  $("typeExpenseLabel");

const typeIncomeLabel =
  $("typeIncomeLabel");

const monthlyChartCanvas =
  $("monthlyChart");

const categoryChartCanvas =
  $("categoryChart");

const categoryChartSubtitle =
  $("categoryChartSubtitle");

const monthlyIncomeElement =
  $("monthlyIncome");

const monthlyExpensesElement =
  $("monthlyExpenses");

const monthlySavingsElement =
  $("monthlySavings");

const monthlySavingsRateElement =
  $("monthlySavingsRate");

const themeToggleInput =
  $("themeToggleInput");

const filterButtons =
  document.querySelectorAll(
    "[data-type-filter]"
  );

const expenseCategories = [
  "Food",
  "Shopping",
  "Transport",
  "Bills",
  "Entertainment",
  "Other"
];

const incomeCategories = [
  "Salary",
  "Freelance",
  "Other"
];

function showToast(
  message,
  type = "success"
) {
  if (!toastContainer) return;

  const toast =
    document.createElement("div");

  toast.className =
    `toast ${type}`;

  toast.textContent =
    message;

  toastContainer.appendChild(
    toast
  );

  setTimeout(() => {
    toast.remove();
  }, 3000);
}

function setLoading(
  button,
  loading,
  text
) {
  if (!button) return;

  if (loading) {
    button.disabled = true;

    button.dataset.originalText =
      button.textContent;

    button.textContent =
      text;
  } else {
    button.disabled = false;

    button.textContent =
      button.dataset.originalText ||
      button.textContent;
  }
}

async function apiRequest(
  endpoint,
  options = {}
) {
  const headers = {
    "Content-Type":
      "application/json",
    ...(options.headers || {})
  };

  headers["X-Expense-Request"] = "1";

  const response =
    await fetch(
      `${API_URL}${endpoint}`,
      {
        ...options,
        headers
      }
    );

  let data = {};

  try {
    data =
      await response.json();
  } catch {
    data = {
      message:
        "The server returned an invalid response."
    };
  }

  if (response.status === 202 && data.challenge)
    return requestCode(endpoint, options, data.challenge);
  if (response.status === 401 && currentUser && !endpoint.startsWith("/auth/login")) {
    signOutPanel.close();
    logout();
  }
  if (!response.ok) {
    throw new Error(
      data.message ||
      "Something went wrong."
    );
  }

  return data;
}

function validNewPassword(value) {
  return value.length >= 12 && new TextEncoder().encode(value).length <= 72;
}

function showLoginForm() {
  tabLogin?.classList.add("active");
  tabRegister?.classList.remove("active");

  tabLogin?.setAttribute(
    "aria-selected",
    "true"
  );

  tabRegister?.setAttribute(
    "aria-selected",
    "false"
  );

  loginForm?.classList.remove(
    "hidden"
  );

  registerForm?.classList.add(
    "hidden"
  );

  otpLoginForm?.classList.add(
    "hidden"
  );
}

function showRegisterForm() {
  tabRegister?.classList.add(
    "active"
  );

  tabLogin?.classList.remove(
    "active"
  );

  tabRegister?.setAttribute(
    "aria-selected",
    "true"
  );

  tabLogin?.setAttribute(
    "aria-selected",
    "false"
  );

  registerForm?.classList.remove(
    "hidden"
  );

  loginForm?.classList.add(
    "hidden"
  );

  otpLoginForm?.classList.add(
    "hidden"
  );
}

function showOtpForm() {
  showLoginForm();
  loginForm?.classList.add(
    "hidden"
  );

  otpLoginForm?.classList.remove(
    "hidden"
  );

  otpVerifiedEmail = "";

  if (passwordResetPanel) {
    passwordResetPanel.classList.add(
      "hidden"
    );
  }

  if (otpError) {
    otpError.textContent = "";
    otpError.classList.add(
      "hidden"
    );
  }

  otpCodeGroup?.classList.add(
    "hidden"
  );

  verifyOtpBtn?.classList.add(
    "hidden"
  );

  sendOtpBtn?.classList.remove(
    "hidden"
  );

  if (otpEmail) {
    otpEmail.disabled = false;
  }

  if (otpCode) {
    otpCode.value = "";
  }

  const loginEmail =
    $("loginEmail");

  if (
    loginEmail &&
    otpEmail &&
    loginEmail.value.trim()
  ) {
    otpEmail.value =
      loginEmail.value.trim();
  }

  otpEmail?.focus();
}

function showPasswordLoginForm() {
  otpLoginForm?.classList.add(
    "hidden"
  );

  loginForm?.classList.remove(
    "hidden"
  );

  otpVerifiedEmail = "";

  if (passwordResetPanel) {
    passwordResetPanel.classList.add(
      "hidden"
    );
  }

  if (otpError) {
    otpError.textContent = "";
    otpError.classList.add(
      "hidden"
    );
  }
}

function ensurePasswordResetPanel() {
  if (!otpLoginForm) {
    return;
  }

  if (passwordResetPanel) {
    return;
  }

  passwordResetPanel =
    document.createElement("div");

  passwordResetPanel.id =
    "passwordResetPanel";

  passwordResetPanel.className =
    "hidden";

  passwordResetPanel.innerHTML = `
    <div class="form-group">
      <label for="newPasswordAfterOtp">
        New Password
      </label>
      <input
        type="password"
        id="newPasswordAfterOtp"
        class="form-control"
        placeholder="At least 12 characters"
        minlength="12"
        autocomplete="new-password"
      >
    </div>

    <div class="form-group">
      <label for="confirmPasswordAfterOtp">
        Confirm New Password
      </label>
      <input
        type="password"
        id="confirmPasswordAfterOtp"
        class="form-control"
        placeholder="Confirm new password"
        minlength="12"
        autocomplete="new-password"
      >
    </div>

    <p
      class="form-error hidden"
      id="passwordResetError"
      role="alert"
    ></p>

    <button
      type="button"
      class="btn btn-primary btn-block"
      id="passwordResetBtn"
    >
      Set New Password
    </button>

    <button
      type="button"
      class="otp-back-button"
      id="passwordResetBackBtn"
    >
      Back to OTP
    </button>
  `;

  otpLoginForm.appendChild(
    passwordResetPanel
  );

  passwordResetInput =
    $("newPasswordAfterOtp");

  passwordResetConfirmInput =
    $("confirmPasswordAfterOtp");

  passwordResetBtn =
    $("passwordResetBtn");

  passwordResetError =
    $("passwordResetError");

  const passwordResetBackBtn =
    $("passwordResetBackBtn");

  passwordResetBtn?.addEventListener(
    "click",
    submitPasswordReset
  );

  passwordResetBackBtn?.addEventListener("click", showOtpForm);
}

function showPasswordResetForm(email) {
  ensurePasswordResetPanel();

  otpVerifiedEmail =
    email.trim();

  otpCodeGroup?.classList.add(
    "hidden"
  );

  verifyOtpBtn?.classList.add(
    "hidden"
  );

  sendOtpBtn?.classList.add(
    "hidden"
  );

  if (otpEmail) {
    otpEmail.disabled = true;
  }

  if (otpCode) {
    otpCode.value = "";
  }

  if (passwordResetInput) {
    passwordResetInput.value = "";
  }

  if (passwordResetConfirmInput) {
    passwordResetConfirmInput.value = "";
  }

  if (passwordResetError) {
    passwordResetError.textContent = "";
    passwordResetError.classList.add(
      "hidden"
    );
  }

  passwordResetPanel?.classList.remove(
    "hidden"
  );

  passwordResetInput?.focus();
}

async function submitPasswordReset() {
  const email =
    otpVerifiedEmail.trim();

  const password =
    passwordResetInput?.value || "";

  const confirmPassword =
    passwordResetConfirmInput?.value || "";

  if (passwordResetError) {
    passwordResetError.textContent = "";
    passwordResetError.classList.add(
      "hidden"
    );
  }

  if (!email) {
    showPasswordLoginForm();
    return;
  }

  if (!validNewPassword(password)) {
    if (passwordResetError) {
      passwordResetError.textContent =
        "Use at least 12 characters and no more than 72 UTF-8 bytes.";
      passwordResetError.classList.remove(
        "hidden"
      );
    }
    return;
  }

  if (password !== confirmPassword) {
    if (passwordResetError) {
      passwordResetError.textContent =
        "Passwords do not match.";
      passwordResetError.classList.remove(
        "hidden"
      );
    }
    return;
  }

  try {
    setLoading(
      passwordResetBtn,
      true,
      "Updating..."
    );

    const data =
      await apiRequest(
        "/auth/reset-password",
        {
          method: "POST",
          body: JSON.stringify({
            identifier: email,
            password
          })
        }
      );

    showToast(
      data.message ||
      "Password updated successfully. Please log in."
    );

    otpVerifiedEmail = "";
    passwordResetPanel?.classList.add(
      "hidden"
    );
    otpLoginForm?.classList.add(
      "hidden"
    );
    loginForm?.classList.remove(
      "hidden"
    );

    const loginEmailInput =
      $("loginEmail");

    const loginPasswordInput =
      $("loginPassword");

    if (loginEmailInput) {
      loginEmailInput.value = email;
    }

    loginPasswordInput?.focus();
  } catch (error) {
    if (passwordResetError) {
      passwordResetError.textContent =
        error.message ||
        "Unable to update password.";
      passwordResetError.classList.remove(
        "hidden"
      );
    }
  } finally {
    setLoading(
      passwordResetBtn,
      false
    );
  }
}

function getBudgetStorageKey() {
  const userKey =
    currentUser?.email ||
    currentUser?._id ||
    "guest";

  const monthKey =
    getMonthKey(new Date()) ||
    new Date()
      .toISOString()
      .slice(0, 7);

  return `expenseTrackerBudget:${userKey}:${monthKey}`;
}

function getCurrentMonthExpenseTotal() {
  const currentMonth =
    getMonthKey(
      new Date()
    );

  return dashboardRows.reduce(
    (total, transaction) => {
      if (
        transaction.type !==
          "expense" ||
        transaction.month !== currentMonth
      ) {
        return total;
      }

      return (
        total +
        (Number(
          transaction.amount
        ) || 0)
      );
    },
    0
  );
}

function getBudgetStatus(
  spent,
  budget
) {
  if (
    !budget ||
    budget <= 0
  ) {
    return {
      text:
        "Set a monthly budget to start tracking.",
      className:
        "neutral"
    };
  }

  const percentage =
    (spent / budget) *
    100;

  if (
    percentage >=
    100
  ) {
    return {
      text:
        `Budget exceeded by ${formatCurrency(
          spent - budget
        )}.`,
      className:
        "danger"
    };
  }

  if (
    percentage >=
    80
  ) {
    return {
      text:
        `${percentage.toFixed(
          0
        )}% of your budget used.`,
      className:
        "warning"
    };
  }

  return {
    text:
      `${percentage.toFixed(
        0
      )}% of your budget used.`,
    className:
      "good"
  };
}

function ensureBudgetPanel() {
  if (budgetPanel) {
    return;
  }

  if (!dashboardSection) {
    return;
  }

  budgetPanel =
    document.createElement(
      "section"
    );

  budgetPanel.className =
    "panel budget-panel";

  budgetPanel.innerHTML = `
    <div class="budget-panel-header">
      <div>
        <h3 class="panel-title">
          Monthly Budget
        </h3>

        <p
          class="analytics-subtitle"
          id="budgetMonthElement"
        ></p>
      </div>

      <div class="budget-input-wrap">
        <span class="budget-currency">
          ₹
        </span>

        <input
          type="number"
          id="budgetInput"
          class="form-control budget-input"
          min="0.01"
          step="0.01"
          placeholder="Set budget"
          aria-label="Monthly budget"
        >

        <button
          type="button"
          class="btn btn-primary budget-save-btn"
          id="budgetSaveBtn"
        >
          Save Budget
        </button>
      </div>
    </div>

    <div class="budget-stats">
      <div>
        <span class="card-label">
          Spent
        </span>

        <strong id="budgetSpentElement">
          ₹0
        </strong>
      </div>

      <div>
        <span class="card-label">
          Remaining
        </span>

        <strong id="budgetRemainingElement">
          ₹0
        </strong>
      </div>
    </div>

    <div class="budget-progress-track">
      <div
        class="budget-progress"
        id="budgetProgress"
      ></div>
    </div>

    <p
      class="budget-status neutral"
      id="budgetStatusElement"
    >
      Set a monthly budget to start tracking.
    </p>
  `;

  const analytics =
    dashboardSection.querySelector(
      ".dashboard-analytics"
    );

  if (analytics) {
    analytics.insertAdjacentElement(
      "afterend",
      budgetPanel
    );
  } else {
    dashboardSection.prepend(
      budgetPanel
    );
  }

  budgetInput =
    budgetPanel.querySelector(
      "#budgetInput"
    );

  budgetSpentElement =
    budgetPanel.querySelector(
      "#budgetSpentElement"
    );

  budgetRemainingElement =
    budgetPanel.querySelector(
      "#budgetRemainingElement"
    );

  budgetProgress =
    budgetPanel.querySelector(
      "#budgetProgress"
    );

  budgetStatusElement =
    budgetPanel.querySelector(
      "#budgetStatusElement"
    );

  budgetMonthElement =
    budgetPanel.querySelector(
      "#budgetMonthElement"
    );

  const saveButton =
    budgetPanel.querySelector(
      "#budgetSaveBtn"
    );

  saveButton?.addEventListener(
    "click",
    saveBudget
  );

  budgetInput?.addEventListener(
    "keydown",
    (event) => {
      if (
        event.key ===
        "Enter"
      ) {
        event.preventDefault();
        saveBudget();
      }
    }
  );

  updateBudgetUI();
}

let budgetRequest = 0;
let budgetBusy = false;
let budgetMonth = "";
let budgetError = "";

function setBudgetBusy(busy, label) {
  budgetBusy = busy;
  const button = $("budgetSaveBtn");
  if (button) {
    button.disabled = busy;
    button.textContent = busy ? label : "Save Budget";
  }
  if (budgetInput) budgetInput.disabled = busy;
}

function checkBudgetResponse(data, month) {
  if (data.success !== true || data.month !== month ||
      !Number.isFinite(data.amount) || data.amount < 0) {
    throw new Error("Invalid budget response.");
  }
  return data.amount;
}

async function syncBudget(amount) {
  if (!currentUser) return;
  const saving = amount !== undefined;
  const month = getMonthKey(new Date());
  const id = ++budgetRequest;
  if (!saving) { categoryBudgets.load(); savingsGoals.load(); }
  const key = getBudgetStorageKey();
  const active = () => id === budgetRequest && !!currentUser;
  if (month !== budgetMonth) {
    budgetMonth = month;
    budgetValue = 0;
  }
  budgetError = "";
  setBudgetBusy(true, saving ? "Saving..." : "Loading...");
  updateBudgetUI();
  try {
    const put = (value, migrate) => apiRequest("/budget", {
      method: "PUT",
      body: JSON.stringify({ month, amount: value, migrate })
    });
    const data = saving
      ? await put(amount, false)
      : await apiRequest("/budget?month=" + month, { cache: "no-store" });
    if (!active()) return;
    let value = checkBudgetResponse(data, month);

    // Only import this user's current month. The server keeps any existing budget.
    const legacy = Number(localStorage.getItem(key));
    if (!saving && value === 0 && Number.isFinite(legacy) && legacy > 0) {
      const imported = await put(legacy, true);
      if (!active()) return;
      value = checkBudgetResponse(imported, month);
    }
    if (month !== getMonthKey(new Date())) return syncBudget();
    budgetValue = value;
    if (value > 0 && legacy === value) localStorage.removeItem(key);
    if (budgetInput) budgetInput.value = value || "";
    if (saving) showToast("Monthly budget saved successfully.");
  } catch (error) {
    if (!active()) return;
    budgetError = saving
      ? "Save not confirmed. Refresh to check your budget."
      : "Budget unavailable. Refresh to retry.";
    showToast(budgetError + " " + error.message, "error");
  } finally {
    if (active()) {
      setBudgetBusy(false);
      updateBudgetUI();
      if (saving && budgetError && budgetInput) budgetInput.value = amount;
    }
  }
}

function saveBudget() {
  if (budgetBusy) return;
  if (budgetMonth !== getMonthKey(new Date())) {
    showToast("New month. Please enter your budget again.");
    return syncBudget();
  }
  const amount = Number(budgetInput?.value);
  if (!Number.isFinite(amount) || amount <= 0 ||
      Math.round(amount * 100) / 100 !== amount) {
    showToast("Enter a positive amount with up to two decimal places.", "error");
    return;
  }
  return syncBudget(amount);
}

window.addEventListener("focus", () => {
  if (currentUser && !budgetBusy && budgetMonth !== getMonthKey(new Date())) {
    syncBudget();
  }
});

function updateBudgetUI() {
  planner.insights();
  categoryBudgets.refresh();
  if (!dashboardSection) {
    return;
  }

  ensureBudgetPanel();



  // Remaining budget needs both the month's expenses and the saved limit.
  const totals = dashboardSection.dataset.totals;
  const pending = budgetBusy || totals === "pending";
  budgetPanel.setAttribute("aria-busy", String(pending));
  const spent =
    getCurrentMonthExpenseTotal();

  const remaining =
    budgetValue -
    spent;

  const percentage =
    budgetValue > 0
      ? (spent /
          budgetValue) *
        100
      : 0;

  const visiblePercentage =
    Math.min(
      Math.max(
        percentage,
        0
      ),
      100
    );

  if (
    budgetInput &&
    !budgetBusy && !budgetError && document.activeElement !==
      budgetInput
  ) {
    budgetInput.value =
      budgetValue > 0
        ? budgetValue
        : "";
  }

  if (budgetMonthElement) {
    budgetMonthElement.textContent =
      new Date().toLocaleDateString(
        "en-IN",
        {
          month:
            "long",
          year:
            "numeric"
        }
      );
  }

  if (budgetSpentElement) {
    budgetSpentElement.textContent =
      formatCurrency(
        spent
      );
  }

  if (
    budgetRemainingElement
  ) {
    budgetRemainingElement.textContent =
      formatCurrency(
        Math.max(
          remaining,
          0
        )
      );

    budgetRemainingElement.classList.toggle(
      "negative",
      remaining < 0
    );
  }

  if (budgetProgress) {
    budgetProgress.style.width =
      `${visiblePercentage}%`;

    budgetProgress.classList.toggle(
      "warning",
      percentage >= 80 &&
        percentage < 100
    );

    budgetProgress.classList.toggle(
      "danger",
      percentage >= 100
    );
  }

  if (
    budgetStatusElement
  ) {
    const status =
      getBudgetStatus(
        spent,
        budgetValue
      );

    budgetStatusElement.textContent = budgetError ||
      (budgetBusy ? $("budgetSaveBtn")?.textContent : status.text);
    if (budgetError || budgetBusy) budgetRemainingElement.textContent = "—";

    budgetStatusElement.className =
      `budget-status ${status.className}`;
    if (totals === "error" || budgetError) {
      if (totals === "error") budgetSpentElement.textContent = "—";
      budgetRemainingElement.textContent = "—";
      budgetProgress.style.width = "0%";
      budgetStatusElement.className = "budget-status neutral";
      budgetStatusElement.textContent = budgetError || "Retry loading totals to see your remaining budget.";
    }
  }
}

const retryTotals = $("retryTotals");
retryTotals.addEventListener("click", () => loadDashboardSummary());

function displayTotals(state) {
  dashboardSection.dataset.totals = state;
  retryTotals.hidden = state !== "error";
  dashboardSection.querySelectorAll(".summary-grid, .monthly-summary-grid, .dashboard-analytics")
    .forEach(section => section.setAttribute("aria-busy", String(state === "pending")));
  if (state === "error") {
    dashboardSection.querySelectorAll(".card-amount, .monthly-summary-value")
      .forEach(value => value.textContent = "—");
    if (categoryChartSubtitle) categoryChartSubtitle.textContent = "This month";
  }
  updateBudgetUI();
}

function prepareDashboard() {
  ensureBudgetPanel();
  displayTotals("pending");
  updatePager(true);
}

function showDashboard() {
  prepareDashboard();
  dashboardSection.inert = false;
  document.documentElement.classList.remove("restoring-session");
  authSection?.classList.add(
    "hidden"
  );

  dashboardSection?.classList.remove(
    "hidden"
  );

  userNav?.classList.remove(
    "hidden"
  );

  if (authSection) {
    authSection.style.display =
      "none";
  }

  if (dashboardSection) {
    dashboardSection.style.display =
      "";
  }

  if (userNav) {
    userNav.style.display =
      "";
  }

  if (
    currentUser &&
    userGreeting
  ) {
    userGreeting.textContent =
      `Welcome, ${currentUser.name}`;
  }

  syncBudget();
}

function showAuth() {
  document.documentElement.classList.remove("restoring-session");
  dashboardSection.inert = true;
  authSection?.classList.remove(
    "hidden"
  );

  dashboardSection?.classList.add(
    "hidden"
  );

  userNav?.classList.add(
    "hidden"
  );

  if (authSection) {
    authSection.style.display =
      "";
  }

  if (dashboardSection) {
    dashboardSection.style.display =
      "none";
  }

  if (userNav) {
    userNav.style.display =
      "none";
  }
}

function getSelectedType() {
  const selected =
    document.querySelector(
      'input[name="txType"]:checked'
    );

  return selected?.value ||
    "expense";
}

function updateTypeStyles() {
  const type =
    getSelectedType();

  typeExpenseLabel?.classList.toggle(
    "expense-active",
    type === "expense"
  );

  typeIncomeLabel?.classList.toggle(
    "income-active",
    type === "income"
  );
}

function populateTransactionCategories(
  selectedCategory = ""
) {
  if (!txCategory) return;

  const categories =
    getSelectedType() === "income"
      ? incomeCategories
      : expenseCategories;

  txCategory.innerHTML = "";

  categories.forEach(
    (category) => {
      const option =
        document.createElement(
          "option"
        );

      option.value =
        category;

      option.textContent =
        category;

      if (
        category ===
        selectedCategory
      ) {
        option.selected =
          true;
      }

      txCategory.appendChild(
        option
      );
    }
  );

  if (
    !selectedCategory &&
    categories.length
  ) {
    txCategory.value =
      categories[0];
  }

  refreshCustomSelect(
    txCategory
  );
}

function formatCurrency(
  amount
) {
  return new Intl.NumberFormat(
    "en-IN",
    {
      style:
        "currency",
      currency:
        "INR",
      maximumFractionDigits:
        2
    }
  ).format(
    Number(amount) ||
      0
  );
}

function formatDate(
  value
) {
  if (!value) {
    return "-";
  }

  const date =
    new Date(value);

  if (
    Number.isNaN(
      date.getTime()
    )
  ) {
    return "-";
  }

  return date.toLocaleDateString(
    "en-IN",
    {
      day:
        "2-digit",
      month:
        "short",
      year:
        "numeric"
    }
  );
}

function getMonthKey(
  value
) {
  const date =
    new Date(value);

  if (
    Number.isNaN(
      date.getTime()
    )
  ) {
    return null;
  }

  return `${date.getFullYear()}-${String(
    date.getMonth() + 1
  ).padStart(
    2,
    "0"
  )}`;
}

function getMonthLabel(
  value
) {
  const [year, month] =
    value
      .split("-")
      .map(Number);

  return new Date(
    year,
    month - 1,
    1
  ).toLocaleDateString(
    "en-IN",
    {
      month:
        "short",
      year:
        "2-digit"
    }
  );
}

function getLastSixMonths() {
  const result = [];

  const now =
    new Date();

  now.setDate(1);

  for (
    let i = 5;
    i >= 0;
    i--
  ) {
    const date =
      new Date(
        now.getFullYear(),
        now.getMonth() -
          i,
        1
      );

    result.push(
      `${date.getFullYear()}-${String(
        date.getMonth() + 1
      ).padStart(
        2,
        "0"
      )}`
    );
  }

  return result;
}

function calculateMonthlyData() {
  const months =
    getLastSixMonths();

  const result =
    months.map(
      (month) => ({
        month,
        income:
          0,
        expense:
          0
      })
    );

  dashboardRows.forEach(
    (transaction) => {
      const month =
        transaction.month;

      const item =
        result.find(
          (entry) =>
            entry.month ===
            month
        );

      if (!item) {
        return;
      }

      const amount =
        Number(
          transaction.amount
        ) || 0;

      if (
        transaction.type ===
        "income"
      ) {
        item.income +=
          amount;
      }

      if (
        transaction.type ===
        "expense"
      ) {
        item.expense +=
          amount;
      }
    }
  );

  return result;
}

function updateMonthlySummary() {
  const currentMonth =
    getMonthKey(
      new Date()
    );

  let income =
    0;

  let expense =
    0;

  dashboardRows.forEach(
    (transaction) => {
      if (
        transaction.month !==
        currentMonth
      ) {
        return;
      }

      const amount =
        Number(
          transaction.amount
        ) || 0;

      if (
        transaction.type ===
        "income"
      ) {
        income +=
          amount;
      }

      if (
        transaction.type ===
        "expense"
      ) {
        expense +=
          amount;
      }
    }
  );

  const savings =
    income -
    expense;

  const rate =
    income > 0
      ? (savings /
          income) *
        100
      : 0;

  if (
    monthlyIncomeElement
  ) {
    monthlyIncomeElement.textContent =
      formatCurrency(
        income
      );
  }

  if (
    monthlyExpensesElement
  ) {
    monthlyExpensesElement.textContent =
      formatCurrency(
        expense
      );
  }

  if (
    monthlySavingsElement
  ) {
    monthlySavingsElement.textContent =
      formatCurrency(
        savings
      );
  }

  if (
    monthlySavingsRateElement
  ) {
    monthlySavingsRateElement.textContent =
      `${rate.toFixed(
        1
      )}%`;
  }
}

function getChartColors() {
  const isLight =
    themeToggleInput &&
    themeToggleInput.checked;

  return {
    text:
      isLight
        ? "#334155"
        : "#f2f5fa",

    muted:
      isLight
        ? "#64748b"
        : "#8d96a8",

    grid:
      isLight
        ? "rgba(15,23,42,.07)"
        : "rgba(255,255,255,.055)",

    border:
      isLight
        ? "rgba(15,23,42,.12)"
        : "rgba(255,255,255,.10)",

    tooltip:
      isLight
        ? "rgba(255,255,255,.98)"
        : "rgba(15,23,42,.98)"
  };
}

function renderMonthlyChart() {
  if (
    !monthlyChartCanvas ||
    typeof Chart ===
      "undefined"
  ) {
    return;
  }

  monthlyChart?.destroy();

  const colors =
    getChartColors();

  const data =
    calculateMonthlyData();

  const currentMonth =
    getMonthKey(
      new Date()
    );

  const ctx =
    monthlyChartCanvas.getContext(
      "2d"
    );

  const incomeGradient =
    ctx.createLinearGradient(
      0,
      0,
      0,
      360
    );

  incomeGradient.addColorStop(
    0,
    "rgba(52,211,153,1)"
  );

  incomeGradient.addColorStop(
    0.45,
    "rgba(52,211,153,.82)"
  );

  incomeGradient.addColorStop(
    1,
    "rgba(52,211,153,.30)"
  );

  const expenseGradient =
    ctx.createLinearGradient(
      0,
      0,
      0,
      360
    );

  expenseGradient.addColorStop(
    0,
    "rgba(251,113,102,1)"
  );

  expenseGradient.addColorStop(
    0.45,
    "rgba(251,113,102,.82)"
  );

  expenseGradient.addColorStop(
    1,
    "rgba(251,113,102,.30)"
  );

  const incomeBorders =
    data.map(
      (item) =>
        item.month ===
        currentMonth
          ? "rgba(52,211,153,1)"
          : "rgba(52,211,153,.72)"
    );

  const expenseBorders =
    data.map(
      (item) =>
        item.month ===
        currentMonth
          ? "rgba(251,113,102,1)"
          : "rgba(251,113,102,.72)"
    );

  monthlyChart =
    new Chart(
      monthlyChartCanvas,
      {
        type:
          "bar",

        data: {
          labels:
            data.map(
              (item) =>
                getMonthLabel(
                  item.month
                )
            ),

          datasets: [
            {
              label:
                "Income",

              data:
                data.map(
                  (item) =>
                    item.income
                ),

              backgroundColor:
                incomeGradient,

              borderColor:
                incomeBorders,

              borderWidth:
                data.map(
                  (item) =>
                    item.month ===
                    currentMonth
                      ? 2
                      : 1
                ),

              borderRadius: {
                topLeft:
                  11,
                topRight:
                  11,
                bottomLeft:
                  5,
                bottomRight:
                  5
              },

              borderSkipped:
                false,

              barPercentage:
                0.78,

              categoryPercentage:
                0.62,

              maxBarThickness:
                30
            },

            {
              label:
                "Expense",

              data:
                data.map(
                  (item) =>
                    item.expense
                ),

              backgroundColor:
                expenseGradient,

              borderColor:
                expenseBorders,

              borderWidth:
                data.map(
                  (item) =>
                    item.month ===
                    currentMonth
                      ? 2
                      : 1
                ),

              borderRadius: {
                topLeft:
                  11,
                topRight:
                  11,
                bottomLeft:
                  5,
                bottomRight:
                  5
              },

              borderSkipped:
                false,

              barPercentage:
                0.78,

              categoryPercentage:
                0.62,

              maxBarThickness:
                30
            }
          ]
        },

        options: {
          responsive:
            true,

          maintainAspectRatio:
            false,

          animation: {
            duration:
              850,

            easing:
              "easeOutQuart"
          },

          interaction: {
            mode:
              "nearest",

            intersect:
              true
          },

          layout: {
            padding: {
              top:
                8,
              left:
                4,
              right:
                8,
              bottom:
                2
            }
          },

          plugins: {
            legend: {
              position:
                "top",

              align:
                "center",

              labels: {
                color:
                  colors.text,

                usePointStyle:
                  true,

                pointStyle:
                  "circle",

                boxWidth:
                  9,

                boxHeight:
                  9,

                padding:
                  18,

                font: {
                  size:
                    12,

                  weight:
                    "600"
                }
              }
            },

            tooltip: {
              enabled:
                true,

              backgroundColor:
                colors.tooltip,

              titleColor:
                colors.text,

              bodyColor:
                colors.text,

              borderColor:
                colors.border,

              borderWidth:
                1,

              cornerRadius:
                12,

              padding:
                12,

              displayColors:
                true,

              caretPadding:
                8,

              callbacks: {
                title(
                  tooltipItems
                ) {
                  return (
                    tooltipItems[0]
                      ?.label ||
                    ""
                  );
                },

                label(
                  context
                ) {
                  return ` ${
                    context
                      .dataset
                      .label
                  }: ${formatCurrency(
                    context.parsed.y
                  )}`;
                }
              }
            }
          },

          scales: {
            x: {
              offset:
                true,

              grid: {
                display:
                  false
              },

              border: {
                display:
                  false
              },

              ticks: {
                color:
                  colors.muted,

                padding:
                  10,

                font: {
                  size:
                    11,

                  weight:
                    "500"
                },

                callback(
                  value,
                  index
                ) {
                  const month =
                    data[index];

                  const label =
                    getMonthLabel(
                      month.month
                    );

                  return label;
                }
              }
            },

            y: {
              beginAtZero:
                true,

              grace:
                "14%",

              grid: {
                color:
                  colors.grid,

                drawTicks:
                  false,

                lineWidth:
                  1
              },

              border: {
                display:
                  false
              },

              ticks: {
                color:
                  colors.muted,

                padding:
                  10,

                maxTicksLimit:
                  6,

                font: {
                  size:
                    10,

                  weight:
                    "500"
                },

                callback(value) {
                  const amount =
                    Number(
                      value
                    ) || 0;

                  if (
                    amount >=
                    100000
                  ) {
                    return `₹${(
                      amount /
                      100000
                    ).toFixed(
                      1
                    )}L`;
                  }

                  if (
                    amount >=
                    1000
                  ) {
                    return `₹${(
                      amount /
                      1000
                    ).toFixed(
                      0
                    )}K`;
                  }

                  return `₹${amount}`;
                }
              }
            }
          }
        }
      }
    );
}

function createCategoryTooltip(
  chart,
  transaction,
  value,
  percentage,
  colors
) {
  let tooltipEl =
    chart.canvas.parentNode.querySelector(
      ".expense-chart-tooltip"
    );

  if (!tooltipEl) {
    tooltipEl =
      document.createElement(
        "div"
      );

    tooltipEl.className =
      "expense-chart-tooltip";

    chart.canvas.parentNode.style.position =
      "relative";

    chart.canvas.parentNode.appendChild(
      tooltipEl
    );
  }

  Object.assign(
    tooltipEl.style,
    {
      position:
        "absolute",

      pointerEvents:
        "none",

      zIndex:
        "100",

      minWidth:
        "165px",

      maxWidth:
        "205px",

      padding:
        "10px 12px",

      borderRadius:
        "12px",

      opacity:
        "0",

      background:
        colors.tooltip,

      color:
        colors.text,

      border:
        `1px solid ${colors.border}`,

      boxShadow:
        themeToggleInput?.checked
          ? "0 12px 30px rgba(15,23,42,.14)"
          : "0 12px 30px rgba(0,0,0,.32)",

      fontFamily:
        "inherit"
    }
  );

  tooltipEl.innerHTML =
    `
    <div style="
      font-size:12px;
      font-weight:700;
      color:${colors.text};
      margin-bottom:6px;
    ">
      ${
        "Monthly category total"
      }
    </div>

    <div style="
      font-size:12px;
      line-height:1.6;
      color:${colors.muted};
    ">
      <div>
        <strong style="color:${colors.text}">
          Amount:
        </strong>
        ${formatCurrency(value)}
      </div>

      <div>
        <strong style="color:${colors.text}">
          Category:
        </strong>
        ${
          String(transaction.category || "Other").replaceAll("&", "&amp;").replaceAll("<", "&lt;")
        }
      </div>

      <div>
        <strong style="color:${colors.text}">
          Share:
        </strong>
        ${percentage}%
      </div>
    </div>
  `;

  return tooltipEl;
}

function renderCategoryChart() {
  if (
    !categoryChartCanvas ||
    typeof Chart ===
      "undefined"
  ) {
    return;
  }

  categoryChart?.destroy();

  const currentMonth =
    getMonthKey(
      new Date()
    );

  const expenseTransactions =
    dashboardRows.filter(
      (transaction) =>
        transaction.type ===
          "expense" &&
        transaction.month ===
          currentMonth
    );

  const colors =
    getChartColors();

  const isLight =
    themeToggleInput &&
    themeToggleInput.checked;

  if (
    !expenseTransactions.length
  ) {
    categoryChart =
      new Chart(
        categoryChartCanvas,
        {
          type:
            "doughnut",

          data: {
            labels: [
              "No expenses"
            ],

            datasets: [
              {
                data: [1],

                backgroundColor: [
                  isLight
                    ? "rgba(100,116,139,.12)"
                    : "rgba(148,163,184,.12)"
                ],

                borderWidth:
                  0
              }
            ]
          },

          options: {
            responsive:
              true,

            maintainAspectRatio:
              false,

            cutout:
              "68%",

            plugins: {
              legend: {
                display:
                  false
              },

              tooltip: {
                enabled:
                  false
              }
            }
          }
        }
      );

    if (
      categoryChartSubtitle
    ) {
      categoryChartSubtitle.textContent =
        "No expenses this month";
    }

    return;
  }

  const labels =
    expenseTransactions.map(
      (transaction) =>
        transaction.description ||
        transaction.category ||
        "Expense"
    );

  const values =
    expenseTransactions.map(
      (transaction) =>
        Number(
          transaction.amount
        ) || 0
    );

  const total =
    values.reduce(
      (sum, value) =>
        sum + value,
      0
    );

  const palette = [
    "#22c7e6",
    "#3b82f6",
    "#34d399",
    "#d9b26a",
    "#fb7166",
    "#a78bfa",
    "#f472b6",
    "#f59e0b",
    "#14b8a6",
    "#8b5cf6"
  ];

  const backgroundColors =
    labels.map(
      (_, index) =>
        palette[
          index %
            palette.length
        ]
    );

  const centerTextPlugin = {
    id:
      "expenseCenterText",

    afterDraw(chart) {
      const area =
        chart.chartArea;

      if (!area) return;

      const ctx =
        chart.ctx;

      const x =
        (area.left +
          area.right) /
        2;

      const y =
        (area.top +
          area.bottom) /
        2;

      ctx.save();

      ctx.textAlign =
        "center";

      ctx.textBaseline =
        "middle";

      ctx.fillStyle =
        colors.text;

      ctx.font =
        "600 20px 'Space Grotesk', sans-serif";

      ctx.fillText(
        formatCurrency(
          total
        ),
        x,
        y - 10
      );

      ctx.fillStyle =
        colors.muted;

      ctx.font =
        "500 11px Inter, sans-serif";

      ctx.fillText(
        `${expenseTransactions.length} ${
          expenseTransactions.length ===
          1
            ? "Category"
            : "Categories"
        }`,
        x,
        y + 17
      );

      ctx.restore();
    }
  };

  categoryChart =
    new Chart(
      categoryChartCanvas,
      {
        type:
          "doughnut",

        plugins: [
          centerTextPlugin
        ],

        data: {
          labels,

          datasets: [
            {
              data:
                values,

              backgroundColor:
                backgroundColors,

              borderColor:
                isLight
                  ? "rgba(15,23,42,.10)"
                  : "rgba(3,10,18,.60)",

              borderWidth:
                2,

              borderRadius:
                12,

              spacing:
                5,

              offset:
                labels.map(
                  () => 5
                ),

              hoverOffset:
                9,

              hoverBorderWidth:
                3,

              hoverBorderColor:
                isLight
                  ? "#ffffff"
                  : "#111827"
            }
          ]
        },

        options: {
          responsive:
            true,

          maintainAspectRatio:
            false,

          cutout:
            "62%",

          rotation:
            -90,

          animation: {
            animateRotate:
              true,

            animateScale:
              true,

            duration:
              850,

            easing:
              "easeOutQuart"
          },

          layout: {
            padding:
              8
          },

          plugins: {
            legend: {
              position:
                "bottom",

              labels: {
                color:
                  colors.text,

                usePointStyle:
                  true,

                pointStyle:
                  "circle",

                boxWidth:
                  9,

                boxHeight:
                  9,

                padding:
                  10,

                font: {
                  size:
                    10,

                  weight:
                    "600"
                }
              }
            },

            tooltip: {
              enabled:
                false,

              external(context) {
                const {
                  chart,
                  tooltip
                } = context;

                let tooltipEl =
                  chart.canvas.parentNode.querySelector(
                    ".expense-chart-tooltip"
                  );

                if (
                  tooltip.opacity ===
                  0
                ) {
                  if (tooltipEl) {
                    tooltipEl.style.opacity =
                      "0";
                  }

                  return;
                }

                const point =
                  tooltip.dataPoints?.[0];

                if (!point) {
                  return;
                }

                const index =
                  point.dataIndex;

                const transaction =
                  expenseTransactions[
                    index
                  ];

                if (!transaction) {
                  return;
                }

                const value =
                  Number(
                    transaction.amount
                  ) || 0;

                const percentage =
                  total > 0
                    ? (
                        (value /
                          total) *
                        100
                      ).toFixed(
                        1
                      )
                    : "0.0";

                tooltipEl =
                  createCategoryTooltip(
                    chart,
                    transaction,
                    value,
                    percentage,
                    colors
                  );

                const canvasWidth =
                  chart.canvas
                    .offsetWidth;

                const canvasHeight =
                  chart.canvas
                    .offsetHeight;

                const tooltipWidth =
                  tooltipEl
                    .offsetWidth ||
                  185;

                const tooltipHeight =
                  tooltipEl
                    .offsetHeight ||
                  90;

                const centerX =
                  canvasWidth / 2;

                const centerY =
                  canvasHeight / 2;

                let left;
                let top;

                const isLeft =
                  tooltip.caretX <
                  centerX;

                const nearCenter =
                  Math.abs(
                    tooltip.caretY -
                      centerY
                  ) <
                  tooltipHeight;

                if (isLeft) {
                  left =
                    10;
                } else {
                  left =
                    canvasWidth -
                    tooltipWidth -
                    10;
                }

                if (
                  nearCenter
                ) {
                  top =
                    tooltip.caretY <
                    centerY
                      ? 10
                      : canvasHeight -
                        tooltipHeight -
                        10;
                } else {
                  top =
                    tooltip.caretY -
                    tooltipHeight /
                      2;
                }

                left =
                  Math.max(
                    10,
                    Math.min(
                      left,
                      canvasWidth -
                        tooltipWidth -
                        10
                    )
                  );

                top =
                  Math.max(
                    10,
                    Math.min(
                      top,
                      canvasHeight -
                        tooltipHeight -
                        10
                    )
                  );

                tooltipEl.style.left =
                  `${left}px`;

                tooltipEl.style.top =
                  `${top}px`;

                tooltipEl.style.opacity =
                  "1";
              }
            }
          }
        }
      }
    );

  if (
    categoryChartSubtitle
  ) {
    categoryChartSubtitle.textContent =
      `${formatCurrency(
        total
      )} spent across ${
        expenseTransactions.length
      } ${
        expenseTransactions.length ===
        1
          ? "category"
          : "categories"
      } this month`;
  }
}

function updateChartTheme() {
  renderMonthlyChart();
  renderCategoryChart();
}

function updateSummary() {
  let income =
    0;

  let expenses =
    0;

  dashboardRows.forEach(
    (transaction) => {
      const amount =
        Number(
          transaction.amount
        ) || 0;

      if (
        transaction.type ===
        "income"
      ) {
        income +=
          amount;
      }

      if (
        transaction.type ===
        "expense"
      ) {
        expenses +=
          amount;
      }
    }
  );

  if (totalIncome) {
    totalIncome.textContent =
      `+${formatCurrency(
        income
      )}`;
  }

  if (totalExpenses) {
    totalExpenses.textContent =
      `-${formatCurrency(
        expenses
      )}`;
  }

  if (totalBalance) {
    totalBalance.textContent =
      formatCurrency(
        income -
          expenses
      );
  }

  updateMonthlySummary();
  renderMonthlyChart();
  renderCategoryChart();
}

function renderTransactions() {
  if (!txList) return;

  const filtered = transactions;

  txList.innerHTML =
    "";

  emptyState?.classList.toggle(
    "hidden",
    filtered.length > 0
  );

  if (txCountBadge) {
    txCountBadge.textContent =
      `${txTotal} ${
        txTotal ===
        1
          ? "record"
          : "records"
      }`;
  }

  filtered.forEach(
    (transaction) => {
      const item =
        document.createElement(
          "li"
        );

      item.className =
        "transaction-item";

      const info =
        document.createElement(
          "div"
        );

      info.className =
        "transaction-info";

      const description =
        document.createElement(
          "div"
        );

      description.className =
        "transaction-description";

      description.style.setProperty(
        "font-weight",
        "400",
        "important"
      );

      description.textContent =
        transaction.description;

      const meta =
        document.createElement(
          "div"
        );

      meta.className =
        "transaction-meta";

      const category =
        document.createElement(
          "span"
        );

      category.className =
        "transaction-category";

      category.style.setProperty(
        "font-weight",
        "400",
        "important"
      );

      category.style.fontSize =
        "11px";

      category.textContent =
        transaction.category;

      const date =
        document.createElement(
          "span"
        );

      date.className =
        "transaction-date";

      date.style.setProperty(
        "font-weight",
        "400",
        "important"
      );

      date.style.fontSize =
        "11px";

      date.textContent =
        formatDate(
          transaction.date
        );

      meta.append(
        category,
        date
      );

      info.append(
        description,
        meta
      );

      const amount =
        document.createElement(
          "span"
        );

      amount.className =
        `transaction-amount ${transaction.type}`;

      amount.textContent =
        transaction.type ===
        "income"
          ? `+${formatCurrency(
              transaction.amount
            )}`
          : `-${formatCurrency(
              transaction.amount
            )}`;

      const actions =
        document.createElement(
          "div"
        );

      actions.className =
        "transaction-actions";

      const editBtn =
        document.createElement(
          "button"
        );

      editBtn.type =
        "button";

      editBtn.textContent =
        "Edit";

      editBtn.addEventListener(
        "click",
        () =>
          startEditingTransaction(
            transaction
          )
      );

      const deleteBtn =
        document.createElement(
          "button"
        );

      deleteBtn.type =
        "button";

      deleteBtn.className =
        "delete-btn";

      deleteBtn.textContent =
        "Delete";

      deleteBtn.addEventListener(
        "click",
        () =>
          deleteTransaction(
            transaction._id
          )
      );

      actions.append(
        editBtn,
        deleteBtn
      );

      item.append(
        info,
        amount,
        actions
      );

      txList.appendChild(
        item
      );
    }
  );
}

function resetTransactionForm() {
  editingTransactionId =
    null;

  transactionForm?.reset();

  if (formTitle) {
    formTitle.textContent =
      "Add Transaction";
  }

  if (txSubmitBtn) {
    txSubmitBtn.textContent =
      "+ Add Transaction";
  }

  cancelEditBtn?.classList.add(
    "hidden"
  );

  const expenseRadio =
    document.querySelector(
      'input[name="txType"][value="expense"]'
    );

  if (expenseRadio) {
    expenseRadio.checked =
      true;
  }

  updateTypeStyles();

  populateTransactionCategories();

  if (txDate) {
    const today = new Date();
    const month = String(today.getMonth() + 1).padStart(2, "0");
    const day = String(today.getDate()).padStart(2, "0");
    txDate.value = `${today.getFullYear()}-${month}-${day}`;
  }
}

function startEditingTransaction(
  transaction
) {
  editingTransactionId =
    transaction._id;

  if (formTitle) {
    formTitle.textContent =
      "Edit Transaction";
  }

  if (txSubmitBtn) {
    txSubmitBtn.textContent =
      "Save Changes";
  }

  cancelEditBtn?.classList.remove(
    "hidden"
  );

  const radio =
    document.querySelector(
      `input[name="txType"][value="${transaction.type}"]`
    );

  if (radio) {
    radio.checked =
      true;
  }

  updateTypeStyles();

  populateTransactionCategories(
    transaction.category
  );

  if (txAmount) {
    txAmount.value =
      transaction.amount;
  }

  if (txDescription) {
    txDescription.value =
      transaction.description;
  }

  if (transaction.date) {
    const date =
      new Date(
        transaction.date
      );

    if (
      !Number.isNaN(
        date.getTime()
      ) &&
      txDate
    ) {
      txDate.value =
        date
          .toISOString()
          .split("T")[0];
    }
  }

  transactionForm?.scrollIntoView({
    behavior:
      "smooth",

    block:
      "start"
  });
}

async function saveTransaction(
  event
) {
  event.preventDefault();

  const payload = {
    type:
      getSelectedType(),

    amount:
      Number(
        txAmount.value
      ),

    category:
      txCategory.value.trim(),

    description:
      txDescription.value.trim(),

    date:
      txDate.value
  };

  if (
    !Number.isFinite(
      payload.amount
    ) ||
    payload.amount <=
      0
  ) {
    showToast(
      "Amount must be greater than 0.",
      "error"
    );

    return;
  }

  if (
    !payload.category ||
    !payload.description ||
    !payload.date
  ) {
    showToast(
      "Please fill in all transaction fields.",
      "error"
    );

    return;
  }

  try {
    setLoading(
      txSubmitBtn,
      true,
      editingTransactionId
        ? "Saving..."
        : "Adding..."
    );

    if (
      editingTransactionId
    ) {
      await apiRequest(
        `/transactions/${editingTransactionId}`,
        {
          method:
            "PUT",

          body:
            JSON.stringify(
              payload
            )
        }
      );

      showToast(
        "Transaction updated successfully."
      );
    } else {
      await apiRequest(
        "/transactions",
        {
          method:
            "POST",

          body:
            JSON.stringify(
              payload
            )
        }
      );

      showToast(
        "Transaction added successfully."
      );
    }

    const targetPage = editingTransactionId ? txPage : 1;
    resetTransactionForm();
    await loadTransactions(targetPage);
  } catch (error) {
    showToast(
      error.message,
      "error"
    );
  } finally {
    setLoading(txSubmitBtn, false);
    if (txSubmitBtn) {
      txSubmitBtn.textContent = editingTransactionId
        ? "Save Changes"
        : "+ Add Transaction";
    }
  }
}

async function deleteTransaction(
  id
) {
  if (!id) return;

  if (
    !confirm(
      "Are you sure you want to delete this transaction?"
    )
  ) {
    return;
  }

  try {
    await apiRequest(
      `/transactions/${id}`,
      {
        method:
          "DELETE"
      }
    );

    if (
      editingTransactionId ===
      id
    ) {
      resetTransactionForm();
    }

    showToast(
      "Transaction deleted successfully."
    );

    await loadTransactions(txPage);
  } catch (error) {
    showToast(
      error.message,
      "error"
    );
  }
}

let txPage = 1;
let txPages = 1;
let txTotal = 0;
let pageRequest = 0;
let summaryRequest = 0;
const txNav = $("txPagination");
const txPrevious = $("txPrevPage");
const txNext = $("txNextPage");
const txInfo = $("txPageInfo");

function updatePager(busy = false) {
  refreshFilterLabels();
  dashboardSection.dataset.page = busy ? "pending" : "ready";
  $("txListContainer").setAttribute("aria-busy", String(busy));
  updateExportButton();
  if (txNav) txNav.hidden = txPages <= 1;
  if (txPrevious) txPrevious.disabled = busy || txPage <= 1;
  if (txNext) txNext.disabled = busy || txPage >= txPages;
  if (txInfo) txInfo.textContent = busy ? "Loading…" : `Page ${txPage} of ${txPages}`;
  txList?.setAttribute("aria-busy", String(busy));
}

const txSearch = $("txSearch");
const txFrom = $("txFrom");
const txTo = $("txTo");
const txFeedback = $("txFeedback");
const downloadTx = $("downloadTx");
let searchTimer;
let exporting = false;
let exportEpoch = 0;
let appliedFilters = { search: "", from: "", to: "" };

function transactionQuery() {
  const query = new URLSearchParams();
  if (currentTypeFilter !== "all") query.set("type", currentTypeFilter);
  if (currentCategoryFilter !== "all") query.set("category", currentCategoryFilter);
  for (const [key, value] of Object.entries(appliedFilters)) {
    if (value) query.set(key, value);
  }
  return query;
}

function applyTransactionFilters() {
  clearTimeout(searchTimer);
  if (!txFrom.validity.valid || !txTo.validity.valid ||
      (txFrom.value && txTo.value && txFrom.value > txTo.value)) {
    txFeedback.textContent = "Check the dates. From must be on or before To.";
    downloadTx.disabled = true;
    return;
  }
  txFeedback.textContent = "";
  appliedFilters = { search: txSearch.value.trim(), from: txFrom.value, to: txTo.value };
  loadPage(1);
}

function resetReport() {
  clearTimeout(searchTimer);
  txSearch.value = txFrom.value = txTo.value = txFeedback.textContent = "";
  appliedFilters = { search: "", from: "", to: "" };
}

txSearch.addEventListener("input", () => {
  clearTimeout(searchTimer);
  downloadTx.disabled = true;
  searchTimer = setTimeout(applyTransactionFilters, 300);
});
txSearch.addEventListener("keydown", event => {
  if (event.key === "Enter") applyTransactionFilters();
});
for (const field of [txFrom, txTo]) field.addEventListener("change", applyTransactionFilters);
$("clearTxFilters").addEventListener("click", () => {
  resetReport();
  currentTypeFilter = currentCategoryFilter = "all";
  filterButtons.forEach(b => b.classList.toggle("active", b.dataset.typeFilter === "all"));
  populateCategoryFilter();
  loadPage(1);
});

function csvCell(value) {
  let text = String(value ?? "");
  // Keep user-entered labels as plain text in spreadsheets.
  if (/^\s*[=+@\-＝＋－＠]|^[\t\r\n]/u.test(text)) text = "'" + text;
  return '"' + text.replace(/"/g, '""') + '"';
}

downloadTx.addEventListener("click", async () => {
  if (!currentUser || exporting) return;
  const epoch = exportEpoch;
  const query = transactionQuery();
  exporting = downloadTx.disabled = true;
  try {
    // Omitting page returns all matches for the signed-in user.
    const data = await apiRequest("/transactions?" + query, { cache: "no-store" });
    if (epoch !== exportEpoch) return;
    if (!Array.isArray(data.transactions)) throw new Error();
    if (!data.transactions.length) return showToast("No matching transactions to export.");
    const lines = ["Date,Type,Category,Description,Amount (INR)"];
    for (const row of data.transactions) {
      lines.push([new Date(row.date).toISOString().slice(0, 10), row.type, row.category,
        row.description, Number(row.amount).toFixed(2)].map(csvCell).join(","));
    }
    const blob = new Blob(["\uFEFF", lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "transactions-" + new Date().toISOString().slice(0, 10) + ".csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  } catch {
    if (epoch === exportEpoch) showToast("CSV export failed. Try a shorter date range.", "error");
  } finally {
    if (epoch === exportEpoch) {
      exporting = false;
      updateExportButton();
    }
  }
});

function updateExportButton() {
  downloadTx.disabled = exporting || !!txFeedback.textContent || !txTotal ||
    dashboardSection.dataset.page === "pending" || txSearch.value.trim() !== appliedFilters.search;
}

async function loadPage(page) {
  const request = ++pageRequest;
  const query = transactionQuery();
  query.set("page", String(page));
  const filtered = query.size > 1;
  updatePager(true);
  try {
    const data = await apiRequest("/transactions?" + query, { cache: "no-store" });
    if (request !== pageRequest) return;
    if (!Array.isArray(data.transactions) || !Number.isInteger(data.page) ||
        !Number.isInteger(data.totalPages) || !Number.isInteger(data.total)) {
      throw new Error("Check the updated transaction controller and restart the server.");
    }
    txPage = data.page;
    txPages = data.totalPages;
    txTotal = data.total;
    emptyState.querySelector(".empty-text").textContent = filtered ? "No matching transactions." : "No transactions recorded yet.";
    emptyState.querySelector(".empty-subtext").textContent = filtered ? "Change or clear the filters." : "Add your first income or expense to start tracking!";
    transactions = data.transactions;
    renderTransactions();
    const container = $("txListContainer");
    if (container) container.scrollTop = 0;
  } catch (error) {
    if (request !== pageRequest) return;
    transactions = [];
    txTotal = 0;
    txPage = txPages = 1;
    renderTransactions();
    emptyState?.classList.add("hidden");
    const retry = document.createElement("button");
    retry.type = "button";
    retry.className = "btn btn-primary";
    if (txCountBadge) txCountBadge.textContent = "—";
    retry.textContent = "Retry loading transactions";
    retry.onclick = () => loadPage(page);
    txList?.replaceChildren(retry);
    showToast(error.message, "error");
  } finally {
    if (request === pageRequest) updatePager();
  }
}

// Fetch all-month totals only on sign-in and after changes, not on page turns.
async function loadDashboardSummary() {
  const request = ++summaryRequest;
  displayTotals("pending");
  try {
    const data = await apiRequest("/transactions/summary", { cache: "no-store" });
    if (request !== summaryRequest) return;
    if (!Array.isArray(data.summary)) throw new Error("Missing transaction summary.");
    dashboardRows = data.summary;
    updateSummary();
    displayTotals("ready");
  } catch (error) {
    if (request === summaryRequest) {
      displayTotals("error");
      showToast("Totals unavailable or outdated. Refresh to retry. " + error.message, "error");
    }
  }
}

async function loadTransactions(page = 1) {
  const activeUser=currentUser;
  if(activeUser) await planner.load();
  if(currentUser!==activeUser)return;
  if (!currentUser) return;
  populateCategoryFilter();
  await Promise.all([loadPage(page), loadDashboardSummary()]);
}

txPrevious?.addEventListener("click", () => {
  if (txPage > 1) loadPage(txPage - 1);
});
txNext?.addEventListener("click", () => {
  if (txPage < txPages) loadPage(txPage + 1);
});

function populateCategoryFilter() {
  if (!categoryFilter) {
    return;
  }

  const categories = [
    "Food",
    "Shopping",
    "Transport",
    "Bills",
    "Entertainment",
    "Salary",
    "Freelance",
    "Other",...expenseCategories.slice(6)
  ];

  categoryFilter.innerHTML =
    "";

  const all =
    document.createElement(
      "option"
    );

  all.value =
    "all";

  all.textContent =
    "All Categories";

  categoryFilter.appendChild(
    all
  );

  categories.forEach(
    (category) => {
      const option =
        document.createElement(
          "option"
        );

      option.value =
        category;

      option.textContent =
        category;

      categoryFilter.appendChild(
        option
      );
    }
  );

  categoryFilter.value =
    currentCategoryFilter;

  refreshCustomSelect(
    categoryFilter
  );
}

function setupCustomSelect(
  select
) {
  if (
    !select ||
    select.dataset.customReady ===
      "true"
  ) {
    return;
  }

  select.dataset.customReady =
    "true";

  const wrapper =
    document.createElement(
      "div"
    );

  wrapper.className =
    "custom-select";

  select.parentNode.insertBefore(
    wrapper,
    select
  );

  wrapper.appendChild(
    select
  );

  const button =
    document.createElement(
      "button"
    );

  button.type =
    "button";

  button.className =
    "custom-select-button";

  const label =
    document.createElement(
      "span"
    );

  const arrow =
    document.createElement(
      "span"
    );

  arrow.className =
    "custom-select-arrow";

  button.append(
    label,
    arrow
  );

  const menu =
    document.createElement(
      "div"
    );

  menu.className =
    "custom-select-menu";

  wrapper.append(
    button,
    menu
  );

  button.addEventListener(
    "click",
    (event) => {
      event.stopPropagation();

      document
        .querySelectorAll(
          ".custom-select.open"
        )
        .forEach(
          (other) => {
            if (
              other !==
              wrapper
            ) {
              other.classList.remove(
                "open"
              );
            }
          }
        );

      wrapper.classList.toggle(
        "open"
      );
    }
  );

  select.addEventListener(
    "change",
    () => {
      refreshCustomSelect(
        select
      );
    }
  );

  select._customRefresh =
    () => {
      menu.innerHTML =
        "";

      Array.from(
        select.options
      ).forEach(
        (option) => {
          const item =
            document.createElement(
              "button"
            );

          item.type =
            "button";

          item.className =
            "custom-select-option";

          item.textContent =
            option.textContent;

          if (
            option.value ===
            select.value
          ) {
            item.classList.add(
              "selected"
            );
          }

          item.addEventListener(
            "click",
            (event) => {
              event.stopPropagation();

              select.value =
                option.value;

              select.dispatchEvent(
                new Event(
                  "change",
                  {
                    bubbles:
                      true
                  }
                )
              );

              wrapper.classList.remove(
                "open"
              );
            }
          );

          menu.appendChild(
            item
          );
        }
      );

      const selected =
        select.options[
          select.selectedIndex
        ];

      label.textContent =
        selected
          ? selected.textContent
          : "";
    };

  select._customRefresh();
}

function refreshCustomSelect(
  select
) {
  if (
    select &&
    typeof select._customRefresh ===
      "function"
  ) {
    select._customRefresh();
  }
}

document.addEventListener(
  "click",
  () => {
    document
      .querySelectorAll(
        ".custom-select.open"
      )
      .forEach(
        (select) => {
          select.classList.remove(
            "open"
          );
        }
      );
  }
);

async function registerUser(
  event
) {
  event.preventDefault();

  const name =
    $("registerName")
      ?.value
      .trim();

  const email =
    $("registerEmail")
      ?.value
      .trim();

  const password =
    $("registerPassword")
      ?.value;

  if (
    !name ||
    !email ||
    !password
  ) {
    showToast(
      "Please fill in all fields.",
      "error"
    );

    return;
  }

  if (
    !validNewPassword(password)
  ) {
    showToast(
      "Use at least 12 characters and no more than 72 UTF-8 bytes.",
      "error"
    );

    return;
  }

  try {
    setLoading(
      registerSubmitBtn,
      true,
      "Creating Account..."
    );

    const data =
      await apiRequest(
        "/auth/register",
        {
          method:
            "POST",

          body:
            JSON.stringify({
              name,
              email,
              password
            })
        }
      );

    currentUser = data.user;
    sessionChannel?.postMessage("login");

    registerForm.reset();

    showDashboard();

    resetTransactionForm();

    await loadTransactions();

    showToast(
      data.message ||
      "Registration successful."
    );
  } catch (error) {
    showToast(
      error.message,
      "error"
    );
  } finally {
    setLoading(
      registerSubmitBtn,
      false
    );
  }
}

async function loginUser(
  event
) {
  event.preventDefault();

  const email =
    $("loginEmail")
      ?.value
      .trim();

  const password =
    $("loginPassword")
      ?.value;

  if (loginError) {
    loginError.textContent =
      "";

    loginError.classList.add(
      "hidden"
    );
  }

  if (
    !email ||
    !password
  ) {
    if (loginError) {
      loginError.textContent =
        "Please enter your email and password.";

      loginError.classList.remove(
        "hidden"
      );
    }

    return;
  }

  try {
    setLoading(
      loginSubmitBtn,
      true,
      "Signing In..."
    );

    const data =
      await apiRequest(
        "/auth/login",
        {
          method:
            "POST",

          body:
            JSON.stringify({
              email,
              password
            })
        }
      );

    currentUser = data.user;
    sessionChannel?.postMessage("login");

    loginForm.reset();

    showDashboard();

    resetTransactionForm();

    await loadTransactions();

    showToast(
      data.message ||
      "Login successful."
    );
  } catch (error) {
    if (loginError) {
      loginError.textContent =
        error.message ||
        "Invalid email or password.";

      loginError.classList.remove(
        "hidden"
      );
    }
  } finally {
    setLoading(
      loginSubmitBtn,
      false
    );
  }
}

async function sendOtp() {
  const email =
    otpEmail?.value.trim();

  if (otpError) {
    otpError.textContent =
      "";

    otpError.classList.add(
      "hidden"
    );
  }

  if (!email) {
    if (otpError) {
      otpError.textContent =
        "Please enter your email address.";

      otpError.classList.remove(
        "hidden"
      );
    }

    return;
  }

  try {
    setLoading(
      sendOtpBtn,
      true,
      "Sending OTP..."
    );

    const data =
      await apiRequest(
        "/auth/send-otp",
        {
          method:
            "POST",

          body:
            JSON.stringify({
              email
            })
        }
      );

    otpCodeGroup?.classList.remove(
      "hidden"
    );

    verifyOtpBtn?.classList.remove(
      "hidden"
    );

    if (otpCode) {
      otpCode.value =
        "";

      otpCode.focus();
    }

    showToast(
      data.message ||
      "OTP sent successfully."
    );
  } catch (error) {
    if (otpError) {
      otpError.textContent =
        error.message ||
        "Unable to send OTP.";

      otpError.classList.remove(
        "hidden"
      );
    }
  } finally {
    setLoading(
      sendOtpBtn,
      false
    );
  }
}

async function verifyOtp() {
  const email =
    otpEmail?.value.trim();

  const otp =
    otpCode?.value.trim();

  if (otpError) {
    otpError.textContent =
      "";

    otpError.classList.add(
      "hidden"
    );
  }

  if (
    !email ||
    !otp
  ) {
    if (otpError) {
      otpError.textContent =
        "Please enter your email and OTP.";

      otpError.classList.remove(
        "hidden"
      );
    }

    return;
  }

  if (
    !/^\d{6}$/.test(
      otp
    )
  ) {
    if (otpError) {
      otpError.textContent =
        "Please enter a valid 6-digit OTP.";

      otpError.classList.remove(
        "hidden"
      );
    }

    return;
  }

  try {
    setLoading(
      verifyOtpBtn,
      true,
      "Verifying..."
    );

    const data =
      await apiRequest(
        "/auth/verify-otp",
        {
          method:
            "POST",

          body:
            JSON.stringify({
              email,
              otp
            })
        }
      );

    void data;

    showPasswordResetForm(
      email
    );

    showToast(
      "OTP verified. Set your new password."
    );
  } catch (error) {
    if (otpError) {
      otpError.textContent =
        error.message ||
        "Invalid OTP.";

      otpError.classList.remove(
        "hidden"
      );
    }
  } finally {
    setLoading(
      verifyOtpBtn,
      false
    );
  }
}

function initializeGoogleSignIn() {
  if (
    !googleClickLayer ||
    !window.google ||
    !google.accounts ||
    !google.accounts.id
  ) {
    return false;
  }

  google.accounts.id.initialize({
    client_id:
      "448499935087-ee77v8eoka98h5k0hojiiev41fsjilsv.apps.googleusercontent.com",
    callback:
      handleGoogleCredentialResponse,
    auto_select: false,
    cancel_on_tap_outside: true
  });

  googleClickLayer.innerHTML = "";

  const width =
    Math.max(
      200,
      Math.floor(
        googleClickLayer.parentElement?.getBoundingClientRect().width || 355
      )
    );

  google.accounts.id.renderButton(
    googleClickLayer,
    {
      theme: "outline",
      size: "large",
      text: "continue_with",
      shape: "rectangular",
      width,
      logo_alignment: "left"
    }
  );

  return true;
}
function handleGoogleCredentialResponse(
  response
) {
  apiRequest(
    "/auth/google",
    {
      method:
        "POST",

      body:
        JSON.stringify({
          credential:
            response.credential
        })
    }
  )
    .then(
      (data) => {
        currentUser = data.user;
    sessionChannel?.postMessage("login");

        showDashboard();

        resetTransactionForm();

        return loadTransactions();
      }
    )
    .then(() => {
      showToast(
        "Google login successful."
      );
    })
    .catch((error) => {
      if (loginError) {
        loginError.textContent =
          error.message ||
          "Google login failed.";

        loginError.classList.remove(
          "hidden"
        );
      }
    });
}



function requestCode(endpoint, options, challenge) {
  const panel = $("securityCodePanel");
  const form = $("securityForm");
  const input = $("securityCode");
  const error = panel.querySelector(".access-error");
  const submit = panel.querySelector(".access-main");
  if (panel.open) throw new Error("Finish the open verification first.");
  return new Promise((resolve, reject) => {
    form.reset();
    $("rememberBrowser").checked = false;
    const cells = panel.querySelectorAll(".digits i");
    input.oninput = () => {
      input.value = input.value.replace(/[^0-9]/g, "").slice(0, 6);
      cells.forEach((cell, i) => {
        cell.textContent = input.value[i] || "";
        cell.classList.toggle("current", i === input.value.length);
      });
    };
    input.onpaste = event => {
      const digits = event.clipboardData?.getData("text").replace(/[^0-9]/g, "");
      if (digits?.length === 6 && !input.readOnly) {
        event.preventDefault();
        input.value = digits;
        input.oninput();
      }
    };
    input.onclick = () => input.select();
    input.oninput();
    error.textContent = "";
    let busy = false;
    function setBusy(state) {
      busy = state;
      input.readOnly = state;
      $("rememberBrowser").disabled = state;
      for (const button of panel.querySelectorAll("button")) button.disabled = state;
      submit.querySelector("span").textContent = state ? "Verifying…" : "Verify code";
    }
    function finish(result) {
      form.onsubmit = panel.oncancel = panel.querySelector(".access-back").onclick = null;
      panel.close();
      form.reset();
      if (result) resolve(result);
      else reject(new Error("Verification cancelled."));
    }
    panel.oncancel = e => { e.preventDefault(); if (!busy) finish(); };
    panel.querySelector(".access-back").onclick = () => finish();
    form.onsubmit = async e => {
      e.preventDefault();
      if (busy) return;
      setBusy(true);
      error.textContent = "";
      try {
        const body = JSON.stringify({...JSON.parse(options.body), challenge, code: input.value, rememberBrowser: $("rememberBrowser").checked});
        const result = await apiRequest(endpoint, {...options, body});
        finish(result);
      } catch (err) {
        error.textContent = err.message;
        input.select();
      } finally { setBusy(false); }
    };
    setBusy(false);
    panel.showModal();
  });
}

const signOutPanel = $("signOutPanel");
signOutPanel.querySelector(".access-back").onclick = () => signOutPanel.close();
signOutPanel.oncancel = e => { if ($("signOutHere").disabled) e.preventDefault(); };
const allDevices = $("signOutAll");
allDevices.onchange = () => {
  $("scopeNote").textContent = allDevices.checked
    ? "Every browser will need a new email code."
    : "You’ll stay signed in on other devices.";
  $("signOutHere").querySelector("span").textContent = allDevices.checked ? "Log out all" : "Log out";
};
$("signOutHere").onclick = () => endSession(allDevices.checked);
async function endSession(all) {
  const error = signOutPanel.querySelector(".access-error");
  const buttons = signOutPanel.querySelectorAll("button, input");
  error.textContent = "";
  buttons.forEach(b => b.disabled = true);
  $("signOutHere").querySelector("span").textContent = "Logging out…";
  try {
    await apiRequest(all ? "/auth/logout-all" : "/auth/logout", {method:"POST"});
    signOutPanel.close();
    sessionChannel?.postMessage("logout");
    logout();
  } catch (err) { error.textContent = err.message; }
  finally { buttons.forEach(b => b.disabled = false); allDevices.onchange(); }
}

function logout(message = "You have been logged out.") {
  categoryBudgets.clear();
  savingsGoals.clear();
  planner.clear();
  $("accountPanel")?.close();
  ++exportEpoch;
  exporting = false;
  resetReport();
  ++pageRequest;
  ++summaryRequest;
  dashboardRows = [];
  if (categoryChartSubtitle) categoryChartSubtitle.textContent = "This month";
  txPage = txPages = 1;
  txTotal = 0;
  updatePager();
  ++budgetRequest;
  budgetMonth = "";
  budgetError = "";
  setBudgetBusy(false);
  if (budgetInput) budgetInput.value = "";
  currentTypeFilter = "all";
  currentCategoryFilter = "all";
  filterButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.typeFilter === "all");
  });
  populateCategoryFilter();


  currentUser =
    null;

  transactions =
    [];

  editingTransactionId =
    null;

  budgetValue =
    0;


  monthlyChart?.destroy();

  categoryChart?.destroy();

  monthlyChart =
    null;

  categoryChart =
    null;

  showAuth();

  showLoginForm();

  if (txList) {
    txList.innerHTML =
      "";
  }

  resetTransactionForm();

  showToast(message);
}

// Other devices lose access on their next request. Refresh an idle visible
// screen too, including a tab restored from the browser's back/forward cache.
let checkingAccess = false;
async function refreshAccess() {
  if (!currentUser || document.hidden || checkingAccess) return;
  checkingAccess = true;
  try {
    const data = await apiRequest("/auth/me", {cache:"no-store"});
    if (currentUser && currentUser.id !== data.user.id) location.reload();
  } catch { /* apiRequest handles 401. Keep the current view on network loss. */ }
  finally { checkingAccess = false; }
}
window.addEventListener("pageshow", e => { if (e.persisted) refreshAccess(); });
document.addEventListener("visibilitychange", refreshAccess);
setInterval(refreshAccess, 60000);

async function checkExistingSession() {
  document.documentElement.classList.add("restoring-session");

  prepareDashboard();
  try {
    const data =
      await apiRequest(
        "/auth/me"
      );

    currentUser =
      data.user;

    showDashboard();

    resetTransactionForm();

    await loadTransactions();
  } catch {

    currentUser =
      null;


    showAuth();
  }
}

tabLogin?.addEventListener(
  "click",
  showLoginForm
);

tabRegister?.addEventListener(
  "click",
  showRegisterForm
);

loginForm?.addEventListener(
  "submit",
  loginUser
);

registerForm?.addEventListener(
  "submit",
  registerUser
);

otpLoginToggle?.addEventListener(
  "click",
  showOtpForm
);

forgotPasswordLink?.addEventListener(
  "click",
  (event) => {
    event.preventDefault();
    showOtpForm();
  }
);

otpBackBtn?.addEventListener(
  "click",
  showPasswordLoginForm
);

sendOtpBtn?.addEventListener(
  "click",
  sendOtp
);

verifyOtpBtn?.addEventListener(
  "click",
  verifyOtp
);

logoutBtn?.addEventListener(
  "click",
  () => {
    allDevices.checked = false;
    allDevices.onchange();
    signOutPanel.querySelector(".access-error").textContent = "";
    signOutPanel.showModal();
  }
);

transactionForm?.addEventListener(
  "submit",
  saveTransaction
);

cancelEditBtn?.addEventListener(
  "click",
  resetTransactionForm
);

document
  .querySelectorAll(
    'input[name="txType"]'
  )
  .forEach(
    (radio) => {
      radio.addEventListener(
        "change",
        () => {
          updateTypeStyles();

          populateTransactionCategories();
        }
      );
    }
  );

filterButtons.forEach(
  (button) => {
    button.addEventListener(
      "click",
      () => {
        currentTypeFilter =
          button.dataset.typeFilter;

        filterButtons.forEach(
          (item) => {
            item.classList.toggle(
              "active",
              item === button
            );
          }
        );

        applyTransactionFilters();
      }
    );
  }
);

categoryFilter?.addEventListener(
  "change",
  () => {
    currentCategoryFilter =
      categoryFilter.value;

    applyTransactionFilters();
  }
);

themeToggleInput?.addEventListener(
  "change",
  () => {
    setTimeout(
      () => {
        updateChartTheme();
        initializeGoogleSignIn();
        updateBudgetUI();
      },
      50
    );
  }
);

updateTypeStyles();

populateTransactionCategories();

setupCustomSelect(
  txCategory
);

setupCustomSelect(
  categoryFilter
);

ensurePasswordResetPanel();

otpLoginForm?.addEventListener("submit", (event) => {
  event.preventDefault();
  if (otpVerifiedEmail) passwordResetBtn?.click();
  else if (!otpCodeGroup.classList.contains("hidden")) verifyOtpBtn?.click();
  else sendOtpBtn?.click();
});

if (location.hash === "#recover") {
  history.replaceState(null, "", location.pathname + location.search);
  showAuth();
  showOtpForm();
} else {
  checkExistingSession();
}

// Handle both cached and slow Google scripts without polling.
if (!initializeGoogleSignIn()) {
  const googleScript = document.querySelector(
    'script[src="https://accounts.google.com/gsi/client"]'
  );
  googleScript?.addEventListener("load", initializeGoogleSignIn, { once: true });
}
// Keep the draft selection separate until Apply is pressed.
const sheet = $("dateSheet");
const dayGrid = $("rangeDays");
const dateKey = d => [d.getFullYear(), String(d.getMonth()+1).padStart(2,"0"), String(d.getDate()).padStart(2,"0")].join("-");
const localDay = key => new Date(key + "T12:00:00");
const prettyDay = (key, year = true) => localDay(key).toLocaleDateString("en-GB", {
  day:"numeric", month:"short", year: year ? "numeric" : undefined
});
function dateCaption(a, b) {
  if (!a) return "All dates";
  if (!b || a === b) return prettyDay(a);
  const first = a.slice(0,7) === b.slice(0,7) ? Number(a.slice(-2)) : prettyDay(a,a.slice(0,4)!==b.slice(0,4));
  return first + " – " + prettyDay(b);
}
function refreshFilterLabels() {
  $("rangeLabel").textContent = dateCaption(txFrom.value,txTo.value);
  $("datesBtn").classList.toggle("has-range", !!txFrom.value);
  $("clearTxFilters").hidden = !transactionQuery().toString();
}

let firstDay, lastDay, calendarMonth;
function drawDates() {
  const y = calendarMonth.getFullYear(), m = calendarMonth.getMonth();
  const offset = (calendarMonth.getDay()+6)%7;
  const count = new Date(y,m+1,0).getDate();
  const today = dateKey(new Date());
  $("monthTitle").textContent = calendarMonth.toLocaleDateString("en-GB",{month:"long",year:"numeric"});
  dayGrid.replaceChildren();
  for (let i=1;i<=count;i++) {
    const key = dateKey(new Date(y,m,i));
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.day = key;
    button.textContent = i;
    button.setAttribute("aria-label",prettyDay(key));
    if (i===1) button.style.gridColumnStart = offset+1;
    if (key===today) button.setAttribute("aria-current","date");
    const edge = key===firstDay || key===lastDay;
    button.classList.toggle("edge",edge);
    button.classList.toggle("middle",key>firstDay && key<lastDay);
    button.setAttribute("aria-pressed", String(edge || (key>firstDay && key<lastDay)));
    dayGrid.appendChild(button);
  }
  $("rangeSummary").textContent = !firstDay ? "Choose a start date" :
    lastDay ? dateCaption(firstDay,lastDay) : prettyDay(firstDay) + " · Choose end or apply one day";
  $("applyRange").disabled = !firstDay;
}
$("datesBtn").onclick = () => {
  firstDay = txFrom.value;
  lastDay = txTo.value;
  calendarMonth = firstDay ? localDay(firstDay) : new Date();
  calendarMonth.setDate(1);
  drawDates();
  sheet.showModal();
};
$("closeRange").onclick = () => sheet.close();
sheet.addEventListener("click", e => {
  if (e.target !== sheet) return;
  const box = sheet.getBoundingClientRect();
  if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) sheet.close();
});
for (const [id, step] of [["prevRange",-1],["nextRange",1]]) {
  $(id).onclick = () => {
    calendarMonth.setMonth(calendarMonth.getMonth()+step);
    drawDates();
  };
}
dayGrid.addEventListener("click", event => {
  const key = event.target.dataset.day;
  if (!key) return;
  if (!firstDay || lastDay) { firstDay = key; lastDay = ""; }
  else [firstDay,lastDay] = [firstDay,key].sort();
  drawDates();
  dayGrid.querySelector('[data-day="'+key+'"]').focus({preventScroll:true});
});
sheet.querySelectorAll("[data-period]").forEach(button => {
  button.onclick = () => {
    const now = new Date();
    lastDay = dateKey(now);
    const period = button.dataset.period;
    now.setDate(period==="month" ? 1 : now.getDate()-Number(period)+1);
    firstDay = dateKey(now);
    calendarMonth = localDay(lastDay);
    calendarMonth.setDate(1);
    drawDates();
  };
});
function commitDates(start, end) {
  txFrom.value = start;
  txTo.value = end;
  sheet.close();
  applyTransactionFilters();
}
$("clearRange").onclick = () => commitDates("","");
$("applyRange").onclick = () => commitDates(firstDay,lastDay || firstDay);

// Loaded after script.js, using the same session and request helpers.
(() => {
  const el = id => document.getElementById("acct-" + id);
  const panel = $("accountPanel");
  const edit = el("edit"), change = el("change"), name = el("input");
  let account, busy = false, generation = 0;
  const notice = (text = "", ok = false) => {
    el("alert").textContent = text;
    el("alert").classList.toggle("saved", ok);
  };
  function clearPasswords() {
    change.reset();
    change.querySelectorAll(".acct-eye").forEach(button => {
      button.previousElementSibling.type = "password";
      button.setAttribute("aria-pressed", "false");
    });
  }
  function view(password) {
    clearPasswords();
    notice();
    el("details").hidden = password;
    el("back").hidden = !password;
    change.hidden = !password;
    el("title").textContent = password ? "Change password" : "My profile";
    panel.scrollTop = 0;
    if (password) {
      el("username").value = account.email;
      el("current").focus();
    }
  }
  function render() {
    el("avatar").textContent = account.name.split(/\s+/).slice(0,2)
      .map(word => Array.from(word)[0]).join("").toUpperCase();
    el("name").textContent = name.value = account.name;
    el("email").textContent = account.email;
    el("since").textContent = account.joined
      ? new Date(account.joined).toLocaleDateString("en-IN",{month:"short",year:"numeric"}) : "—";
    el("trust").classList.toggle("is-trusted", Boolean(account.trusted));
    el("trust").textContent = account.trusted ? "Trusted" : "Not trusted";
    el("password").querySelector("span").textContent = account.hasPassword
      ? "Change password" : "Sign out & set password via email";
  }
  function lock(state) {
    busy = state;
    panel.querySelectorAll("input,button").forEach(node => node.disabled = state);
    panel.setAttribute("aria-busy", String(state));
  }
  $("accountBtn").onclick = async () => {
    if (!currentUser || panel.open) return;
    const ticket = ++generation;
    lock(false);
    view(false);
    el("details").hidden = true;
    el("loading").hidden = false;
    panel.showModal();
    try {
      const result = await apiRequest("/auth/profile", {cache:"no-store"});
      if (!panel.open || ticket !== generation) return;
      if (currentUser?.id !== result.user.id) return location.reload();
      account = result.user;
      render();
      el("details").hidden = false;
    } catch (error) {
      if (ticket === generation) notice(error.message);
    } finally {
      if (ticket === generation) el("loading").hidden = true;
    }
  };
  panel.oncancel = e => { if (busy) e.preventDefault(); };
  el("close").onclick = () => panel.close();
  panel.onclose = () => {
    generation++;
    clearPasswords();
    el("username").value = "";
    name.value = "";
    for (const id of ["name","email","avatar","trust","since"]) el(id).textContent = "";
    account = null;
  };
  el("back").onclick = () => { view(false); el("password").focus(); };
  el("password").onclick = () => {
    if (account.hasPassword) return view(true);
    // Google-only accounts must first prove mailbox ownership via recovery.
    const address = account.email;
    save("logout", {}, () => {
      sessionChannel?.postMessage("logout");
      logout("Verify your email to set a password.");
      showOtpForm();
      $("otpEmail").value = address;
    });
  };
  change.querySelectorAll(".acct-eye").forEach(button => {
    button.onclick = () => {
      const input = button.previousElementSibling;
      input.type = input.type === "password" ? "text" : "password";
      button.setAttribute("aria-pressed", String(input.type === "text"));
    };
  });
  name.oninput = () => notice();
  change.oninput = () => notice();
  async function save(path, body, done) {
    if (busy) return;
    const ticket = generation;
    notice();
    lock(true);
    try {
      const result = await apiRequest("/auth/" + path, {method:"POST", body:JSON.stringify(body)});
      if (ticket === generation && panel.open) done(result);
    } catch (error) {
      if (ticket === generation && panel.open) notice(error.message);
    } finally { if (ticket === generation) lock(false); }
  }
  edit.onsubmit = e => {
    e.preventDefault();
    const value = name.value.trim();
    if (value.length < 2) return notice("Enter at least two characters.");
    if (value === account.name) return notice("No changes to save.");
    save("profile", {name:value}, result => {
      Object.assign(account,result.user);
      currentUser = result.user;
      userGreeting.textContent = "Welcome, " + currentUser.name;
      render();
      notice("Display name saved.", true);
    });
  };
  change.onsubmit = e => {
    e.preventDefault();
    const currentPassword = el("current").value, newPassword = el("new").value;
    if (!validNewPassword(newPassword)) return notice("Use at least 12 characters and up to 72 UTF-8 bytes.");
    if (currentPassword === newPassword) return notice("Choose a different password.");
    if (el("confirm").value !== newPassword) return notice("New passwords don’t match.");
    save("change-password", {currentPassword,newPassword}, () => {
      clearPasswords();
      sessionChannel?.postMessage("logout");
      $("loginPassword").value = "";
      logout("Password updated. Sign in again with a new email code.");
    });
  };
})();

document.getElementById("accountPanel").addEventListener("click", function(e) {
  const rect = this.getBoundingClientRect();
  if (
    e.target === this &&
    this.getAttribute("aria-busy") !== "true" &&
    (e.clientX < rect.left || e.clientX > rect.right ||
     e.clientY < rect.top || e.clientY > rect.bottom)
  ) {
    this.close();
  }
});

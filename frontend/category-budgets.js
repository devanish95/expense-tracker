// Same dashboard summary as the monthly budget, independent of transaction pagination.
const categoryBudgets = (() => {
  const walletArt = `<svg class="cb-wallet" viewBox="0 0 340 220" aria-hidden="true">
<defs>
<linearGradient id="cbw-body" x2=".8" y2="1"><stop stop-color="#9df7fa"/><stop offset=".21" stop-color="#49cce9"/><stop offset=".63" stop-color="#1682d3"/><stop offset="1" stop-color="#18469d"/></linearGradient>
<linearGradient id="cbw-edge" x1="0" y1="0" x2=".3" y2="1"><stop stop-color="#75e4ff"/><stop offset=".6" stop-color="#284cc4"/><stop offset="1" stop-color="#10267b"/></linearGradient>
<linearGradient id="cbw-coin" x2=".9" y2="1"><stop stop-color="#fff6be"/><stop offset=".5" stop-color="#ffd153"/><stop offset="1" stop-color="#fc8f1f"/></linearGradient>
<linearGradient id="cbw-cash" x2=".6" y2="1"><stop stop-color="#aaffcb"/><stop offset="1" stop-color="#00ad85"/></linearGradient>
<radialGradient id="cbw-shade"><stop stop-color="#01051d" stop-opacity=".8"/><stop offset="1" stop-color="#021431" stop-opacity="0"/></radialGradient>
<g id="cbw-rupee"><circle cx="4" cy="3" r="26" fill="#c87027"/><circle r="26" fill="url(#cbw-coin)" stroke="#ffeb86" stroke-width="2"/><circle r="21" fill="none" stroke="#de8d20" stroke-width="2"/><path d="M-9-11H10M-9-4H9M-6-11C6-11 7 3-8 3L4 14" fill="none" stroke="#ae551b" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></g>
</defs>
<ellipse cx="169" cy="195" rx="125" ry="21" fill="url(#cbw-shade)"/>
<g class="cb-leather"><g transform="rotate(-8 170 120)">
<rect x="79" y="54" width="179" height="132" rx="22" fill="url(#cbw-edge)"/><rect x="85" y="60" width="165" height="79" rx="15" fill="#0a2b77"/>
<g transform="rotate(-16 148 88)"><rect x="112" y="22" width="84" height="114" rx="6" fill="url(#cbw-cash)"/><rect x="118" y="28" width="72" height="96" rx="5" fill="none" stroke="#23b79e" stroke-width="3"/><circle cx="154" cy="68" r="22" fill="#2acf99"/></g>
<g transform="rotate(19 190 92)"><rect x="148" y="27" width="80" height="102" rx="7" fill="url(#cbw-cash)"/><path d="M155 45Q166 45 166 34H210Q210 45 221 45V108H155Z" stroke="#13b689" stroke-width="3" fill="none"/><circle cx="188" cy="73" r="21" fill="#15be92"/><text x="188" y="82" text-anchor="middle" font-size="25" fill="#9afad2">₹</text></g>
<rect x="74" y="75" width="181" height="114" rx="21" fill="url(#cbw-edge)"/><rect x="74" y="74" width="176" height="108" rx="19" fill="url(#cbw-body)" stroke="#8cdefb"/>
<rect x="82" y="82" width="160" height="92" rx="14" fill="none" stroke="#b3f7ff" stroke-dasharray="4 4" opacity=".7"/>
<rect x="193" y="111" width="69" height="43" rx="17" fill="#143583"/><rect x="193" y="106" width="69" height="42" rx="17" fill="url(#cbw-body)" stroke="#aceeff"/><circle cx="214" cy="127" r="10" fill="#784512"/><circle cx="214" cy="125" r="9" fill="url(#cbw-coin)"/></g>
</g><g class="cb-coins"><use href="#cbw-rupee" transform="translate(62 76) rotate(-23) scale(.85 .98)"/><use href="#cbw-rupee" transform="translate(274 39) rotate(27) scale(.61 .72)"/></g>
<g class="cb-coins cb-front"><use href="#cbw-rupee" transform="translate(263 162) rotate(12) scale(1.09 1.18)"/></g>
<path fill="#adfffa" d="M71 21l2 7 7 2-7 2-2 7-2-7-7-2 7-2ZM302 90l2 9 9 2-9 2-2 9-2-9-9-2 9-2ZM44 146l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z"/>
</svg>`;
  const paths = {
    Food:"M4 3v6q0 3 3 3t3-3V3M7 3v18M19 21V3q-5 3-5 11h5",
    Shopping:"M4 7h16l1 14H3ZM8 10V6a4 4 0 0 1 8 0v4",
    Transport:"M3 16v-5l3-6h12l3 6v6H3ZM3 11h18M6 14h2m8 0h2M5 17v3m14-3v3",
    Bills:"M5 3h14v18l-4-2-3 2-3-2-4 2ZM9 8h6m-6 4h4",
    Entertainment:"M2 5h20v14H2ZM10 9l5 3-5 3Z",
    Other:"M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h7v7h-7Z"
  };
  const icon = path => `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${path}"/></svg>`;
  const money = new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",minimumFractionDigits:0,maximumFractionDigits:2});
  const fmt = paise => money.format(paise / 100);
  let section, dialog, form, input, month, limits, generation = 0, failed, editing, saving;
  const endpoint = () => "/budget/categories?month=" + month;
  function mount() {
    if (section) return;
    section = document.createElement("section");
    section.id = "cb-panel";
    section.className = "panel";
    section.innerHTML = `<div class="cb-header"><h2>Category budgets</h2>
      <p>${icon("M3 5h18v16H3ZM7 3v4m10-4v4M3 10h18")}<span></span></p></div>
      <div class="cb-layout"><div class="cb-hero" hidden></div><div class="cb-grid"></div></div>
      <div class="cb-feedback" role="status"></div>`;
    budgetPanel.after(section);
    dialog = document.createElement("dialog");
    dialog.id = "cb-editor";
    dialog.setAttribute("aria-labelledby","cb-title");
    dialog.innerHTML = `<form><button type="button" aria-label="Close" class="cb-close">×</button>
      <i class="cb-icon"></i><h2 id="cb-title"></h2><p></p><label for="cb-input">Monthly limit (₹)</label>
      <input id="cb-input" inputmode="decimal" required maxlength="12" placeholder="Enter amount" autocomplete="off">
      <div role="alert"></div><button class="cb-save" type="submit">Save limit</button>
      <button class="cb-remove" type="button">Remove limit</button></form>`;
    document.body.append(dialog);
    form = dialog.querySelector("form");
    input = form.querySelector("input");
    form.onsubmit = e => {e.preventDefault(); write(false);};
    form.querySelector(".cb-close").onclick = () => dialog.close();
    form.querySelector(".cb-remove").onclick = () => write(true);
    dialog.oncancel = e => {if (saving) e.preventDefault();};
    dialog.onclick = e => {
      const r = dialog.getBoundingClientRect();
      if (!saving && e.target === dialog && (e.clientX < r.left || e.clientX > r.right ||
          e.clientY < r.top || e.clientY > r.bottom)) dialog.close();
    };
  }
  function clear() {
    generation++;
    limits = month = editing = null;
    saving = failed = false;
    dialog?.close();
    form?.reset();
    if (section) {
      section.hidden = true;
      section.querySelector(".cb-hero").hidden = true;
      section.querySelector(".cb-hero").replaceChildren();
      section.querySelector(".cb-grid").replaceChildren();
      section.querySelector(".cb-feedback").textContent = "";
    }
  }
  async function load() {
    clear();
    if (!currentUser || !budgetPanel) return;
    mount();
    const id = generation;
    month = getMonthKey(new Date());
    refresh();
    try {
      const data = await apiRequest(endpoint(), {cache:"no-store"});
      if (id !== generation) return;
      if (data.month !== month || !Array.isArray(data.limits)) throw new Error();
      limits = new Map(data.limits.map(row => [row.category,row.paise]));
    } catch {
      if (id !== generation) return;
      failed = true;
    }
    refresh();
  }
  function refresh() {
    if (!month || !section || !currentUser) return;
    section.hidden = false;
    const grid = section.querySelector(".cb-grid");
    const feedback = section.querySelector(".cb-feedback");
    const header = section.querySelector(".cb-header");
    header.querySelector("p span").textContent = new Date(month+"-01T12:00:00").toLocaleDateString("en-IN",{month:"long",year:"numeric"});

    grid.replaceChildren();
    feedback.textContent = "";
    if (failed) {
      feedback.textContent = "Couldn’t load limits. ";
      const retry = document.createElement("button");
      retry.textContent = "Retry";
      retry.onclick = load;
      feedback.append(retry);
      return;
    }
    if (!limits) {feedback.textContent = "Loading limits…";return;}
    const ready = dashboardSection.dataset.totals === "ready";
    if (!ready) feedback.textContent = dashboardSection.dataset.totals === "error" ?
      "Spending unavailable. Retry dashboard totals." : "Updating spending…";
    const spent = new Map();
    for (const row of dashboardRows) {
      if (row.month !== month || row.type !== "expense") continue;
      spent.set(row.category,(spent.get(row.category)||0)+Math.round(row.amount*100));
    }
    const hero = section.querySelector(".cb-hero");
    hero.hidden = false;
    let planned = 0, used = 0;
    for (const [category, cap] of limits) {
      planned += cap;
      used += spent.get(category) || 0;
    }
    const difference = planned - used;
    const percent = planned ? Math.round(used*1000/planned)/10 : 0;
    // All expenses appear at the top. Only categories with limits count below.
    const total = [...spent.values()].reduce((a,b)=>a+b,0);
    const active = Boolean(ready && planned);
    hero.classList.toggle("cb-over",active && difference < 0);
    hero.innerHTML = `<div class="cb-wallet-head">Monthly spending
      <strong>${ready ? fmt(total) : "—"}</strong></div>
      ${walletArt}
      <div class="cb-wallet-foot">${active ?
        `<div class="cb-balance"><span>${difference < 0 ? "Over budget" : "Remaining budget"}</span>
          <b>${fmt(Math.abs(difference))}</b></div>
         <div class="cb-meter"><span></span></div>
         <div class="cb-tally"><span>${fmt(used)} of ${fmt(planned)}</span><b>${percent}%</b></div>
         <small>Across ${limits.size} ${limits.size === 1 ? "category" : "categories"} with limits</small>` :
        `<span>${ready ? "Choose a category to set your first limit." : "Waiting for spending totals…"}</span>`}
      </div>`;
    const meter = hero.querySelector(".cb-meter span");
    if (meter) {
      meter.style.width = Math.min(100,percent)+"%";
      if (difference < 0) meter.style.background = "#ff948c";
    }
    if(ready) planner.alerts(total,spent,limits);
    const priority = key => limits.has(key) ? (spent.get(key)||0)/limits.get(key) : -1;
    const ordered = [...expenseCategories];
    if (ready) ordered.sort((a,b) => priority(b)-priority(a));
    for (const category of ordered) {
      const amount = spent.get(category)||0, limit = limits.get(category);
      const button = document.createElement("button");
      button.type = "button";
      button.className = "cb-card";
      button.dataset.category = category;
      button.classList.toggle("cb-unset", !limit);
      const pct = ready && limit ? amount*100/limit : 0;
      const status = !ready ? "—" : !limit ? "No limit" : amount > limit ? fmt(amount-limit)+" over" :
        amount === limit ? "Limit reached" : fmt(limit-amount)+" left";
      button.dataset.state = pct>100 ? "over" : pct>=80 ? "near" : "normal";
      button.innerHTML = `<i class="cb-icon">${icon(paths[category] || paths.Other)}</i>
        <span class="cb-info"><b></b><span>${status}</span></span>
        <span class="cb-bar"><span class="cb-track"><span></span></span>
        <span>${ready && limit ? Math.round(pct*10)/10+"%":""}</span></span>
        <span class="cb-amount"><b>${ready?fmt(amount):"—"}</b><span>${limit?"of "+fmt(limit):"spent"}</span></span>
        <span class="cb-action">${limit ? icon("M4 16 16 4l4 4L8 20l-5 1ZM14 6l4 4") : icon("M12 5v14M5 12h14")}</span>`;
      button.querySelector(".cb-info b").textContent=category;
      planner.decorate(button,category);
      button.title = (limit ? "Edit " : "Set ") + category + " limit";
      button.querySelector(".cb-track span").style.width = Math.min(100,pct)+"%";
      button.onclick = () => {
        editing = category;
        dialog.dataset.category = category;
        form.querySelector("i").innerHTML = icon(paths[category] || paths.Other);
        form.querySelector("h2").textContent = category+" budget";
        form.querySelector("p").textContent = header.querySelector("p span").textContent+(ready?" · "+fmt(amount)+" spent":"");
        form.querySelector("[role=alert]").textContent = "";
        form.querySelector(".cb-remove").hidden = !limit;
        lock(false);
        input.value = limit ? String(limit/100) : "";
        dialog.showModal();
        input.select();
      };
      grid.append(button);
    }
  }
  function lock(state) {
    saving = state;
    for (const node of form.elements) node.disabled = state;
    form.querySelector(".cb-save").textContent = state ? "Updating…" : "Save limit";
  }
  async function write(remove) {
    if (saving || !editing) return;
    if (month !== getMonthKey(new Date())) {load();return;}
    const error = form.querySelector("[role=alert]");
    const text = input.value.trim();
    const paise = Math.round(Number(text)*100);
    if (!remove && (!/^\d{1,9}(\.\d{1,2})?$/.test(text) || paise < 1)) {
      error.textContent = "Enter ₹0.01 to ₹99,99,99,999.99.";
      return;
    }
    const id = generation;
    lock(true);
    try {
      await apiRequest(endpoint()+"&category="+encodeURIComponent(editing),
        remove ? {method:"DELETE"} : {method:"PUT",body:JSON.stringify({paise})});
      if (generation !== id) return;
      if (remove) limits.delete(editing);
      else limits.set(editing,paise);
      dialog.close();
      refresh();
      section.querySelector('[data-category="'+editing+'"]').focus({preventScroll:true});
      showToast(editing+(remove?" limit removed":" limit saved"));
    } catch (e) {
      if (id === generation) error.textContent = e.message;
    } finally {if(id===generation) lock(false);}
  }
  return {load,refresh,clear};
})();

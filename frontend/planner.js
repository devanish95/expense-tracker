// Calendar, insights and monthly automation share the current authenticated account.
const planner=(()=>{
 const panel=document.createElement("section"), dlg=document.createElement("dialog");
 panel.id="plan";dlg.id="plan-dialog";dlg.setAttribute("aria-label","Financial planner");
 dlg.addEventListener("close",()=>{if(dlg.classList.contains("rp-preview"))dlg.replaceChildren()});
 const url="/budget/planner/",month=()=>getMonthKey(new Date());
 const money=n=>"₹"+n.toLocaleString("en-IN",{maximumFractionDigits:2});
 const safe=s=>String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
 const svg=d=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
 const icons={
  Heart:"M12 21L4 13C-2 6 7-1 12 6C17-1 26 6 20 13Z",
  Home:"M3 10L12 3L21 10V21H15V14H9V21H3Z",
  Book:"M12 6Q7 3 2 5V19Q7 17 12 20Q17 17 22 19V5Q17 3 12 6V20",
  Gift:"M2 8H22V12H2ZM4 12V21H20V12M12 8V21M12 8C1 9 6-4 12 8C18-4 23 9 12 8",
  Work:"M2 7H22V21H2ZM8 7V3H16V7M2 12Q12 16 22 12M12 13V16"
 };
 const today=()=>new Date(Date.now()+19800000).toISOString().slice(0,10);
 let gen=0,state,pending,day,busy=false,timer,request=0;
 function clear(){
  document.querySelector("#rp-print")?.remove();gen++;request++;state=pending=day=null;busy=false;clearInterval(timer);
  expenseCategories.splice(6);dlg.close();dlg.replaceChildren();panel.remove();panel.replaceChildren();
  populateTransactionCategories();
 }
 function mount(){
  if(panel.isConnected)return;
  const anchor=document.querySelector("#sg")||document.querySelector("#cb-panel");
  if(!anchor)return;
  anchor.after(panel);document.body.append(dlg);
  panel.innerHTML=`<div class="pl-title"><h2>Money planner</h2><small>Monthly overview</small></div>
   <div id="pl-insight"></div><div id="pl-alert" role="status"></div>
   <div class="pl-tools">${["Calendar","Recurring","Categories","Reports"].map((v,i)=>`<button data-tool="${v}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${["M3 5H21V21H3ZM7 3V7M17 3V7M3 10H21M8 15H10","M4 10A8 8 0 0 1 18 6L21 9M21 4V9H16M20 14A8 8 0 0 1 6 18L3 15M3 20V15H8","M3 3H10V10H3ZM14 3H21V10H14ZM3 14H10V21H3ZM14 17H21M17.5 14V21","M4 3V21H21M9 15V10M14 15V5M19 15V8"][i]}"/></svg>${v}</button>`).join("")}</div>`;
  panel.querySelectorAll("button").forEach(b=>b.onclick=()=>open(b.dataset.tool));
  insights();
 }
 function apply(data){
  state=data;day=today();
  expenseCategories.splice(6,Infinity,...data.categories.map(c=>c.name));
  populateTransactionCategories(txCategory.value);populateCategoryFilter();categoryBudgets.refresh();
 }
 async function load(){
  mount();
  if(pending)return pending;
  if(state&&day===today())return;
  const id=gen;
  pending=(async()=>{
   try{
    const data=await apiRequest(url+"sync",{method:"POST",body:"{}"});
    if(id!==gen)return;
    apply(data);
    if(data.posted)showToast(data.posted+" scheduled entries added");
    if(!timer)timer=setInterval(()=>{if(day!==today()&&currentUser&&!document.hidden)loadTransactions()},60000);
   }catch(e){if(id===gen)showToast("Planner unavailable. Refresh to retry.","error")}
   finally{if(id===gen)pending=null}
  })();
  return pending;
 }
 function decorate(button,name){
  const c=state?.categories.find(c=>c.name===name);
  if(!c)return;
  const node=button.querySelector(".cb-icon");
  node.innerHTML=svg(icons[c.icon]);node.style.color=c.color;node.style.background=c.color+"20";node.title=c.icon;
 }
 function alerts(total,spent,limits){
  const box=panel.querySelector("#pl-alert");if(!box)return;
  const lines=[];
  function check(name,used,cap){
   if(cap>0&&used>=cap*.8)lines.push(name+" · "+Math.floor(used*100/cap)+"% "+(used>=cap?"— limit reached":"used"));
  }
  if(!budgetBusy&&!budgetError)check("Monthly budget",total,Math.round(budgetValue*100));
  for(const [name,cap] of limits)check(name,spent.get(name)||0,cap);
  box.textContent=lines.length?"Budget alerts   ·   "+lines.join("   /   "):"";
 }
 function insights(){
  const box=panel.querySelector("#pl-insight");if(!box)return;
  if(dashboardSection.dataset.totals!=="ready"){box.textContent="Waiting for spending totals…";return}
  const d=new Date(),last=getMonthKey(new Date(d.getFullYear(),d.getMonth()-1,1));
  const rows=m=>dashboardRows.filter(r=>r.type==="expense"&&r.month===m);
  const total=m=>rows(m).reduce((n,r)=>n+Math.round(r.amount*100),0)/100;
  const a=total(month()),b=total(last),top=rows(month()).sort((x,y)=>y.amount-x.amount)[0];
  box.innerHTML=`<div><small>Spent this month</small><strong>${money(a)}</strong></div>
   <div><small>Last month · ${money(b)}</small><strong>${b?(a===b?"No change":(Math.abs(a-b)*100/b).toFixed(1)+"% "+(a>b?"higher":"lower")):"No comparison"}</strong></div>
   <div><small>Top expense category</small><strong>${top?safe(top.category)+" · "+money(top.amount):"No spending yet"}</strong></div>`;
 }
 let current;
 function open(title){
  if(busy)return;
  current=title;request++;dlg.classList.remove("rp-preview","rp-menu","pl-editor");
  dlg.innerHTML=`<div class="pl-title"><h2>${title}</h2><button aria-label="Close">×</button></div><section></section><p role="alert"></p>`;
  dlg.querySelector("button").onclick=()=>{if(!busy)dlg.close()};
  if(!dlg.open)dlg.showModal();
  const box=dlg.querySelector("section");
  if(title==="Calendar"){calendar(month());return}
  if(title==="Reports"){
   dlg.classList.add("rp-menu");
   dlg.querySelector("h2").textContent="Export report";
   const query=transactionQuery().toString();
   const sym=path=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
   box.innerHTML=`<p>${query?"All pages matching the current filters":"All transactions"} · ${txTotal.toLocaleString("en-IN")} ${txTotal===1?"entry":"entries"}</p>
    <button class="rp-option rp-pdf"><span class="rp-file">${sym("M5 2H14L19 7V22H5ZM14 2V8H19M8 12H16M8 16H14")}</span>
     <span>PDF statement<small>Preview, print or save as PDF</small></span>${sym("M9 5L16 12L9 19")}</button>
    <button class="rp-option rp-xls"><span class="rp-file">${sym("M3 3H21V21H3ZM3 9H21M3 15H21M10 9V21")}</span>
     <span>Excel workbook<small>Download transactions as .xlsx</small></span>${sym("M12 3V16M7 11L12 16L17 11M4 16V21H20V16")}</button><div role="status"></div>`;
   box.querySelectorAll("button").forEach((b,i)=>b.onclick=()=>run(async id=>{
    const status=box.querySelector("[role=status]");
    status.textContent="Preparing report…";
    try{
     const {transactions}=await apiRequest("/transactions?"+query,{cache:"no-store"});
     if(gen!==id)return;
     const html=exportReport(transactions,i===0);
     if(i===1){status.textContent="Excel download started.";return}
     dlg.classList.replace("rp-menu","rp-preview");
     dlg.querySelector("h2").textContent="Report preview";
     box.innerHTML=`<div class="rp-actions"><button class="rp-back">‹ Formats</button><button class="go">Print / Save as PDF</button></div>${html}`;
     box.querySelector(".rp-back").onclick=()=>open("Reports");
     box.querySelector(".go").onclick=()=>{
       const copy=box.querySelector(".rp-sheet").cloneNode(true);
       copy.id="rp-print";
       document.querySelector("#rp-print")?.remove();
       document.body.append(copy);
       const cleanup=()=>copy.remove();
       window.addEventListener("afterprint",cleanup,{once:true});
       dlg.addEventListener("close",cleanup,{once:true});
       window.print();
     };
     dlg.scrollTop=0;box.querySelector(".go").focus({preventScroll:true});
    }catch(e){status.textContent="";throw e}
   }));return;
  }
  if(!state){box.textContent="Planner unavailable. Refresh to retry.";return}
  const isCat=title==="Categories";
  dlg.classList.add("pl-editor");
  dlg.querySelector("h2").textContent=isCat?"New category":"Recurring transaction";
  dlg.scrollTop=0;
  const pick=(name,val,label,on)=>`<label class="pl-pick"><input type="radio" name="${name}" value="${safe(val)}" ${on?"checked":""}><span>${label}</span></label>`;
  const palette=["#079b92","#2583ed","#8259ed","#dd4597","#e05259","#ef8025","#d49b07","#45993e"];
  const plus=svg("M12 5V19M5 12H19"),repeat=svg("M3 11A9 9 0 0 1 19 6L21 9M21 4V9H16M21 13A9 9 0 0 1 5 18L3 15M3 20V15H8");
  box.innerHTML=isCat?`
   <form>
    <div class="pl-preview"><i></i><div><small>Category preview</small><strong></strong></div></div>
    <label>Category name<input name="title" placeholder="e.g. Health" required maxlength="24"></label>
    <fieldset><legend>Icon</legend><div class="pl-symbols">${Object.keys(icons).map((k,i)=>pick("icon",k,svg(icons[k])+k,!i)).join("")}</div></fieldset>
    <fieldset><legend>Colour</legend><div class="pl-colours">
     ${palette.map((c,i)=>`<button type="button" data-hue="${c}" aria-label="${["Teal","Blue","Purple","Pink","Red","Orange","Gold","Green"][i]}">${svg("M5 12L10 17L19 7")}</button>`).join("")}
     <label class="pl-custom" title="Custom colour">${plus}<input aria-label="Custom colour" type="color" name="color" value="${palette[0]}"></label>
    </div></fieldset>
    <button class="go">${plus} Create category</button></form>
    ${state.categories.length?`<h3>My categories · ${state.categories.length}</h3>`:""}
    <div class="pl-saved">${state.categories.map(c=>`<span>${svg(icons[c.icon])}${safe(c.name)}</span>`).join("")}</div>`:
   `<form>
    <fieldset><legend class="pl-sr">Transaction type</legend><div class="pl-types">${pick("kind","expense",svg("M5 19L19 5M6 5H19V18")+"Expense",true)}${pick("kind","income",svg("M5 19L19 5M5 6V19H18")+"Income",false)}</div></fieldset>
    <label>Description<input required maxlength="100" name="description" placeholder="e.g. Monthly rent"></label>
    <div class="pair"><label>Amount (₹)<input type="number" min=".01" max="999999999.99" step=".01" placeholder="0.00" required name="amount"></label><label>First entry<input type="date" required name="start" min="${today()}" value="${today()}"></label></div>
    <fieldset><legend>Category</legend><div class="pl-chips"></div></fieldset>
    <div class="pl-note">${repeat}<div><b></b><small>Missed entries are added when you open the app. Short months use the last day.</small></div></div>
    <button class="go">${plus} Schedule monthly</button></form>
    ${state.rules.length?`<h3>Active schedules · ${state.rules.length}</h3>`:""}
    ${state.rules.map(r=>`<div class="entry"><span>${safe(r.description)} · ${money(r.amount)}<br><small>${r.type} · Next ${r.next}</small></span><button data-stop="${r._id}">Stop</button></div>`).join("")}`;
  const form=box.querySelector("form"),v=form.elements;
  if(isCat){
   const preview=form.querySelector(".pl-preview");
   const colours=[...form.querySelectorAll("[data-hue]")];
   function refresh(){
    const c=v.color.value;
    preview.style.setProperty("--hue",c);
    preview.querySelector("i").innerHTML=svg(icons[v.icon.value]);
    preview.querySelector("strong").textContent=v.namedItem("title").value.trim()||"Category name";
    for(const b of colours)b.setAttribute("aria-pressed",String(c===b.dataset.hue));
    const custom=form.querySelector(".pl-custom");
    custom.style.backgroundColor=palette.includes(c)?"":c;
    custom.classList.toggle("chosen",!palette.includes(c));
   }
   colours.forEach(b=>{
    b.style.backgroundColor=b.dataset.hue;
    b.onclick=()=>{v.color.value=b.dataset.hue;refresh()};
   });
   box.querySelectorAll(".pl-saved svg").forEach((s,i)=>s.style.color=state.categories[i].color);
   form.oninput=refresh;refresh();
  }else{
   const update=()=>{
    const income=v.kind.value==="income";
    form.querySelector(".pl-chips").innerHTML=(income?incomeCategories:expenseCategories).map((x,i)=>pick("category",x,safe(x),!i)).join("");
    v.description.placeholder=income?"e.g. Monthly salary":"e.g. Monthly rent";
   };
   form.querySelectorAll("[name=kind]").forEach(el=>el.onchange=update);
   update();
   v.start.oninput=()=>form.querySelector(".pl-note b").textContent=v.start.value?
    "Monthly from "+new Date(v.start.value+"T00:00:00Z").toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"})+" (IST)":"Choose a start date";
   v.start.oninput();
  }
  form.onsubmit=e=>{
   e.preventDefault();
   const body=isCat?{name:v.namedItem("title").value.trim(),icon:v.icon.value,color:v.color.value}:
    {description:v.description.value,type:v.kind.value,category:v.category.value,paise:Math.round(v.amount.value*100),start:v.start.value};
   write(isCat?"category":"schedule",body);
  };
  box.querySelectorAll("[data-stop]").forEach(b=>b.onclick=()=>{
   if(b.textContent==="Stop"){b.textContent="Confirm stop";return}
   write("schedule/"+b.dataset.stop);
  });
 }
 async function run(fn){
  if(busy)return;busy=true;
  const id=gen,err=dlg.querySelector("[role=alert]");err.textContent="";
  const buttons=dlg.querySelectorAll("button");buttons.forEach(b=>b.disabled=true);
  try{await fn(id)}catch(e){if(id===gen)err.textContent=e.message}
  finally{if(id===gen){busy=false;buttons.forEach(b=>b.disabled=false)}}
 }
 function write(path,body){
  run(async id=>{
   const result=await apiRequest(url+path,body?{method:"POST",body:JSON.stringify(body)}:{method:"DELETE"});
   if(id!==gen)return;
   apply(result);
   if(result.posted)await loadTransactions();
   if(id!==gen)return;
   busy=false;open(current);
   showToast(path==="category"?"Category created":body?"Monthly schedule saved":"Schedule stopped");
  });
 }
 async function calendar(key){
  const id=++request,box=dlg.querySelector("section");
  const [y,m]=key.split("-").map(Number),end=new Date(y,m,0).getDate();
  box.textContent="Loading calendar…";
  try{
   const {transactions}=await apiRequest("/transactions?from="+key+"-01&to="+key+"-"+end);
   if(id!==request)return;
   const groups=new Map();
   for(const t of transactions){
    const n=new Date(t.date).getUTCDate();
    if(!groups.has(n))groups.set(n,[]);groups.get(n).push(t);
   }
   box.innerHTML=`<div class="pl-title"><button aria-label="Previous month">‹</button><b>${new Date(y,m-1,1).toLocaleDateString("en-IN",{month:"long",year:"numeric"})}</b><button aria-label="Next month">›</button></div>
    <div class="days">${["Su","Mo","Tu","We","Th","Fr","Sa"].map(x=>"<small>"+x+"</small>").join("")}</div><p>Green · income &nbsp; Coral · expense</p><div class="details"></div>`;
   box.querySelectorAll("button").forEach((b,i)=>b.onclick=()=>calendar(getMonthKey(new Date(y,m-1+(i?1:-1),1))));
   let first;
   for(let n=1;n<=end;n++){
    const b=document.createElement("button"),rows=groups.get(n)||[];
    b.textContent=n;
    if(n===1)b.style.gridColumnStart=new Date(y,m-1,1).getDay()+1;
    for(const type of ["income","expense"])if(rows.some(r=>r.type===type))b.classList.add(type);
    b.onclick=()=>{
     box.querySelectorAll(".days button").forEach(x=>x.classList.toggle("picked",x===b));
     box.querySelector(".details").innerHTML=rows.map(t=>`<div class="entry"><span>${safe(t.description)}<br><small>${safe(t.category)}</small></span><b>${t.type==="income"?"+":"−"}${money(t.amount)}</b></div>`).join("")||"<p>No transactions for this date.</p>";
    };
    box.querySelector(".days").append(b);
    if(n===1||rows.length)first=b;
   }
   first.click();
  }catch(e){if(id===request)box.textContent=e.message}
 }
 dlg.oncancel=e=>{if(busy)e.preventDefault()};
 dlg.onclick=e=>{const r=dlg.getBoundingClientRect();if(e.target===dlg&&!busy&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))dlg.close()};
 document.addEventListener("visibilitychange",()=>{if(!document.hidden&&currentUser&&day&&day!==today())loadTransactions()});
 return {load,clear,decorate,alerts,insights};
})();

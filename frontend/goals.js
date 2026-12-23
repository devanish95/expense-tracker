// All saved amounts are in paise. Goals track progress without moving money.
const savingsGoals = (() => {
  const url = "/budget/goals";
  const money = new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",minimumFractionDigits:0});
  const fmt = n => money.format(n/100);
  const el = document.createElement("section"), dialog = document.createElement("dialog");
  el.id="sg";
  el.hidden=true;
  dialog.id="sg-dialog";
  dialog.setAttribute("aria-labelledby","sg-title");
  const defs=`<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<radialGradient id="sp-pink" cx=".34" cy=".2" r=".82"><stop stop-color="#fff1f2"/><stop offset=".34" stop-color="#ffaebe"/><stop offset=".72" stop-color="#fa709c"/><stop offset="1" stop-color="#ad3679"/></radialGradient>
<linearGradient id="sp-gold" x2=".5" y2="1"><stop stop-color="#fffddb"/><stop offset=".45" stop-color="#ffda55"/><stop offset="1" stop-color="#ff8c1a"/></linearGradient>
<linearGradient id="sp-metal" x2=".7" y2="1"><stop stop-color="#fff"/><stop offset=".5" stop-color="#acc1e6"/><stop offset="1" stop-color="#586c98"/></linearGradient>
<linearGradient id="sp-screen" x2=".8" y2="1"><stop stop-color="#141558"/><stop offset=".45" stop-color="#774dfb"/><stop offset=".8" stop-color="#ff8dc8"/><stop offset="1" stop-color="#ffca8d"/></linearGradient>
<radialGradient id="sp-shade"><stop stop-color="#020622" stop-opacity=".69"/><stop offset="1" stop-color="#020622" stop-opacity="0"/></radialGradient>
<g id="sp-money"><circle cx="3" cy="3" r="22" fill="#c57118"/><circle r="22" fill="url(#sp-gold)" stroke="#ffe68a" stroke-width="2"/><circle r="17.5" fill="none" stroke="#df8d21" stroke-width="1.6"/><path d="M-7-10H8M-7-4H8M-4-10C7-10 7 2-7 2L3 12" fill="none" stroke="#a45115" stroke-width="3.1" stroke-linecap="round"/></g></defs></svg>
`;
const paths=['M21 3q-2-2-5 1l-4 5-9-2-2 2 8 4-3 5-4-1-1 1 5 4 2-1-1-2 5-4 4 7 2-2-2-9 5-5Z','M12 2 3 6v6q1 7 9 10 8-3 9-10V6ZM8 12l3 3 5-6','M4 5h16v12H4ZM2 19h20','M3 15l2-7h14l2 7v4H3ZM6 15h1m10 0h1M4 12h16','M8 16a3 3 0 1 1-6 0 3 3 0 1 1 6 0m14 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0M5 16l5-8 4 8H5m9 0 4-8h-3m-7 0h4'];
paths.push("M12 2L22 12L12 22L2 12ZM12 8V16M8 12H16");
const icon=i=>'<span class="icon"><svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="'+paths[i]+'"/></svg></span>';
const pig=`<svg class="pig" viewBox="0 0 300 222" aria-hidden="true"><ellipse cx="151" cy="204" rx="112" ry="16" fill="url(#sp-shade)"/>
<g class="floating"><path d="M226 111q36 6 32-15c-2-13-18-6-11 3q14 14 26-6" fill="none" stroke="#ff8fac" stroke-width="6" stroke-linecap="round"/>
<g fill="url(#sp-pink)"><rect x="91" y="152" width="30" height="46" rx="12"/><rect x="184" y="154" width="32" height="44" rx="12"/>
<path d="M100 79 Q67 26 92 41 Q122 50 128 83Z"/>
<ellipse cx="153" cy="120" rx="91" ry="66"/>
<path d="M137 72 Q179 24 179 54 L169 91Z"/></g>
<path d="M144 70Q171 44 171 58L165 82Z" fill="#d14377"/>
<path d="M121 66q12-5 29-6" stroke="#7d2c63" stroke-width="5" stroke-linecap="round"/>
<ellipse cx="68" cy="128" rx="26" ry="22" fill="url(#sp-pink)"/><ellipse cx="59" cy="126" rx="19" ry="21" fill="#ffadc3" stroke="#ffdae0" stroke-width="2"/>
<g fill="#a13766"><ellipse cx="52" cy="126" rx="3" ry="7"/><ellipse cx="65" cy="126" rx="3" ry="7"/></g>
<ellipse cx="111" cy="106" rx="6" ry="8" fill="#331631"/><circle cx="113" cy="103" r="2" fill="white"/><ellipse cx="121" cy="124" rx="12" ry="6" fill="#ff6280" opacity=".5"/>
<path d="M93 145q9 6 18-2" stroke="#96355c" stroke-width="3" stroke-linecap="round" fill="none"/></g>
<g class="coin"><use href="#sp-money" transform="translate(132 25) rotate(12) scale(.84 .93)"/><use href="#sp-money" transform="translate(252 172) rotate(20) scale(.72 .86)"/></g>
<g class="coin2"><use href="#sp-money" transform="translate(39 67) rotate(-26) scale(.6 .73)"/><use href="#sp-money" transform="translate(227 44) rotate(25) scale(.48 .6)"/></g>
<path fill="#b2fdfd" d="M55 172l2 8 8 2-8 2-2 8-2-8-8-2 8-2ZM275 49l2 7 7 2-7 2-2 7-2-7-7-2 7-2Z"/></svg>`;
const laptop=`<svg viewBox="0 0 360 242"><ellipse cx="180" cy="207" rx="157" ry="24" fill="url(#sp-shade)"/><g class="floating"><g transform="rotate(-9 180 128)"><rect x="67" y="36" width="227" height="148" rx="12" fill="#12152c" stroke="url(#sp-metal)" stroke-width="4"/><rect x="75" y="44" width="211" height="131" rx="5" fill="url(#sp-screen)"/>
<path fill="#4123a6" d="M75 164Q153 158 178 98T286 63V175H75Z"/><path fill="url(#sp-screen)" d="M75 175Q159 157 200 111T286 89V175Z"/><path fill="#221862" d="M75 175Q222 178 286 120V175Z"/><path fill="url(#sp-metal)" d="M66 182H295L334 204Q333 211 320 211H40Q27 211 26 204Z"/><path fill="#4f597a" d="M79 185H282L297 195H62Z"/><path fill="#aabadd" d="M152 197H210L218 203H143Z"/></g></g><g class="coin"><use href="#sp-money" transform="translate(55 115) rotate(-20) scale(.78 .95)"/><use href="#sp-money" transform="translate(297 51) rotate(23)"/></g></svg>`;

  function illustration(scene){
    if(scene==="Laptop")return laptop;
    const wheels=[95,265].map(x=>`<circle cx="${x}" cy="160" r="35" fill="#172039" stroke="#314460" stroke-width="5"/><circle cx="${x}" cy="160" r="22" fill="url(#sp-metal)"/><circle cx="${x}" cy="160" r="11" fill="#23314a"/>`).join("");
    const scenes={
      Travel:`<g transform="rotate(-19 180 120)">
        <path d="M109 119L72 51Q79 46 89 50L169 114M174 107L134 27L156 25L238 112" fill="#178baa"/>
        <path d="M50 104L100 109L254 97Q292 96 314 119Q321 128 290 135L139 143Q91 142 50 104" fill="url(#sp-metal)"/>
        <path d="M48 103L40 48L58 47L105 110Z" fill="#27ccb9"/><path d="M250 106L277 105L294 114L260 115Z" fill="#143458"/>
        ${Array.from({length:8},(_,i)=>`<circle cx="${123+i*15}" cy="116" r="4" fill="#244975"/>`).join("")}
        <path d="M173 127L96 193L131 193L245 126Z" fill="url(#sp-metal)" stroke="#8ba5c2"/>
        <rect x="165" y="149" width="57" height="20" rx="10" fill="#16acac"/><ellipse cx="214" cy="159" rx="6" ry="9" fill="#1f4057"/></g>`,
      Emergency:`<g transform="rotate(8 180 120)"><path d="M180 23L255 51V110Q252 172 180 206Q108 172 105 110V51Z" fill="url(#sp-metal)"/>
        <path d="M180 36L242 60V110Q238 161 180 192Q122 161 118 110V60Z" fill="url(#sp-screen)"/>
        <path d="M180 36V192Q122 161 118 110V60Z" fill="#b6caff" opacity=".25"/>
        <path d="M149 108L172 130L214 82" stroke="white" stroke-width="14" stroke-linecap="round" stroke-linejoin="round" fill="none"/></g>`,
      Car:`<path d="M31 141Q34 115 58 112L91 105L133 66Q151 55 212 64L256 103L308 115Q335 117 330 159L316 168H41Z" fill="url(#sp-metal)"/>
        <path d="M107 105L143 73H169V105ZM178 73H208L244 105H178Z" fill="#193658"/>
        <path d="M37 139H327V158H37Z" fill="#1b859b"/><path d="M291 119L319 124L323 131H301Z" fill="#fffddd"/>${wheels}`,
      Bike:`${wheels}<path d="M95 160L166 155L196 117L122 111Z" fill="#435572" stroke="#b6ceeb" stroke-width="6"/>
        <path d="M265 160L220 65L197 59" fill="none" stroke="url(#sp-metal)" stroke-width="10" stroke-linecap="round"/>
        <path d="M64 86L153 99Q187 65 219 96L180 131L132 122Z" fill="url(#sp-screen)"/>
        <path d="M76 86L151 96" stroke="#20385a" stroke-width="13" stroke-linecap="round"/><circle cx="238" cy="84" r="15" fill="url(#sp-gold)"/>`
    };
    if(!Object.hasOwn(scenes,scene))return pig;
    return `<svg viewBox="0 0 360 240" aria-hidden="true"><ellipse cx="180" cy="210" rx="145" ry="17" fill="url(#sp-shade)"/><g class="floating">${scenes[scene]}</g><g class="coin"><use href="#sp-money" transform="translate(79 47) rotate(-20) scale(.7 .8)"/><use href="#sp-money" transform="translate(298 54) rotate(18) scale(.88 1)"/></g></svg>`;
  }
  const kinds=["Travel","Emergency","Laptop","Car","Bike","Other"];
  const kind=g=>Math.max(0,kinds.indexOf(g.scene));
  const escapeName=x=>x.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
  let selected;
  let items=[], version=0, busy=false;
  function clear(){
    version++; selected=null; items=[]; busy=false;
    dialog.close(); dialog.replaceChildren(); el.replaceChildren(); el.hidden=true;
  }
  async function load(){
    if(!currentUser || !document.querySelector("#cb-panel")) return;
    if(el.isConnected && !el.hidden) return;
    document.querySelector("#cb-panel").after(el);
    document.body.append(dialog);
    const id=++version;
    el.hidden=false; el.textContent="Loading savings goals…";
    try{
      const data=await apiRequest(url,{cache:"no-store"});
      if(version!==id)return;
      items=data.goals; render();
    }catch{
      if(version!==id)return;
      el.innerHTML='Could not load goals. <button>Retry</button>';
      el.querySelector("button").onclick=()=>{clear();load()};
    }
  }
  function render(){
    const sum=k=>items.reduce((n,g)=>n+g[k],0);
    if(!items.length){
      el.innerHTML=defs+`<div class="sg-welcome"><div class="sg-copy">
        <div class="sg-eyebrow"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="13" r="9"/><circle cx="11" cy="13" r="5"/><path d="M11 13L22 2M17 3v4h4"/></svg>Savings goals</div>
        <h2>What are you saving for?</h2>
        <p>Pick a goal and a date to see how much to save each month.</p>
        <button type="button" class="sg-main sg-first"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>Create first goal</button></div>
        <div class="sp-art" aria-hidden="true">${laptop}</div></div>`;
      el.querySelector(".sg-first").onclick=()=>open("new");return;
    }
    el.innerHTML=`<div class="sg-top"><div><h2>Savings goals</h2><p>${items.length?fmt(sum("saved"))+" saved of "+fmt(sum("target")):"Set a target and track each contribution."}</p></div>
      <button class="sg-main">＋ New goal</button></div><div class="sg-grid"></div>`;
    el.querySelector("button").onclick=()=>open("new");

    const grid=el.querySelector(".sg-grid");
    grid.insertAdjacentHTML("beforebegin",defs);
    const g=items.find(x=>x._id===selected)||items.at(-1);
    for(const item of items){
      const tab=document.createElement("button");
      tab.setAttribute("aria-pressed",String(item===g));
      tab.style.setProperty("--tone","var(--sp"+kind(item)%3+")");
      tab.innerHTML=`${icon(kind(item))}<span>${escapeName(item.name)}<small>${percent(item)}% saved</small></span>`;
      tab.onclick=()=>{selected=item._id;render();grid.querySelector('[aria-pressed=true]').focus({preventScroll:true})};
      grid.append(tab);
    }
    const panel=document.createElement("article");
    panel.className="sp-feature";
    panel.style.setProperty("--tone","var(--sp"+kind(g)%3+")");
    const now=new Date(),date=g.due?new Date(g.due+"-01T12:00:00"):null;
    const months=date?(date.getFullYear()-now.getFullYear())*12+date.getMonth()-now.getMonth():0;
    const left=g.target-g.saved;
    const rate=fmt(Math.ceil(left/Math.max(months,1)));
    const label=!left?"✓ Goal reached":!date?"Edit to set a target month.":months<0?"Target date passed · Edit to reschedule":months===0?"Save "+rate+" this month.":"Save "+rate+" per month from next month.";
    panel.innerHTML=`<div class="sp-art">${illustration(g.scene)}</div>
      <div class="sp-content"><div class="sg-row"><h3>${escapeName(g.name)}</h3><small>${date?"Target · "+date.toLocaleDateString("en-IN",{month:"short",year:"numeric"}):""}</small></div>
      <div class="sg-money"><strong>${fmt(g.saved)}</strong> of ${fmt(g.target)}</div>
      <div class="sg-track"><i style="width:${percent(g)}%"></i></div>
      <div class="sg-row"><p>${fmt(left)} left</p><b>${percent(g)}%</b></div>
      <p class="sp-plan">${label}</p><div class="sp-buttons">${left?'<button class="sg-main">＋ Add savings</button>':""}<button class="sp-edit">Edit goal</button></div></div>`;
    grid.after(panel);
    panel.querySelector(".sp-edit").onclick=()=>open("edit",g);
    if(left)panel.querySelector(".sg-main").onclick=()=>open("add",g);
  }
  function percent(g){return g.saved===g.target?100:Math.min(99.9,Math.round(g.saved*1000/g.target)/10)}
  dialog.oncancel=e=>{if(busy)e.preventDefault()};
  dialog.onclick=e=>{
    const r=dialog.getBoundingClientRect();
    if(!busy && e.target===dialog && (e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))dialog.close();
  };
  function open(mode,g={}){
    const remove=mode==="delete",add=mode==="add",edit=mode==="edit";
    const field=(name,label)=>`<label>${label}<input name="${name}" required autocomplete="off" ${name==="title"?'maxlength="40" placeholder="e.g. Bali trip"':'maxlength="12" inputmode="decimal" placeholder="0.00"'}></label>`;
    dialog.innerHTML=`<form><div class="sg-row"><h2 id="sg-title">${remove?"Delete goal?":add?"Add savings":edit?"Edit goal":"New savings goal"}</h2><button type="button" class="sg-close" aria-label="Close">×</button></div>
      <p class="sg-desc"></p>
      ${remove?"":add?field("amount","Amount to add (₹)"):`
        <fieldset class="sg-types"><legend>Goal type</legend>
        ${kinds.map((name,i)=>`<label><input type="radio" name="scene" value="${name}">${icon(i)}<span>${name}</span></label>`).join("")}</fieldset>
        ${field("title","Goal name")}
        <div class="sg-pair">${field("target","Target (₹)")}${field("saved","Already saved (₹)")}</div>
        <label>Target month<input type="month" required name="due" min="2000-01" max="2099-12"></label>
        <div class="sg-estimate" hidden aria-live="polite"></div>`}
      <p role="alert"></p><button type="submit" class="sg-main ${remove?"sg-danger":""}">${remove?"Delete goal":add?"Add savings":edit?"Save changes":"Create goal"}</button>
      ${edit||remove?'<button type="button" class="sg-alt">'+(edit?"Delete goal":"Cancel")+'</button>':""}</form>`;
    const f=dialog.querySelector("form"),v=f.elements;
    f.querySelector(".sg-desc").textContent=remove?g.name+" and its saved progress will be removed. Transactions stay unchanged.":add?g.name+" · "+fmt(g.target-g.saved)+" left. This won’t change your balance.":"Savings won’t change your account balance.";
    f.querySelector(".sg-close").onclick=()=>dialog.close();
    if(edit||remove)f.querySelector(".sg-alt").onclick=()=>open(edit?"delete":"edit",g);
    if(!add&&!remove){
      v.namedItem("title").value=g.name||"";
      v.target.value=edit?g.target/100:"";
      v.saved.value=edit?g.saved/100:"";
      v.scene.value=kinds.includes(g.scene)?g.scene:"Travel";
      const n=new Date();v.due.value=g.due||getMonthKey(new Date(n.getFullYear(),n.getMonth()+6,1));
    }
    if(!add&&!remove){
      v.saved.required=false;
      const estimate=f.querySelector(".sg-estimate");
      f.oninput=()=>{
        v.namedItem("title").placeholder="e.g. "+["Bali trip","Rainy day fund","New laptop","First car","New bike","Home studio"][kinds.indexOf(v.scene.value)];
        const a=Number(v.target.value),b=Number(v.saved.value),n=new Date(),[y,m]=v.due.value.split("-").map(Number);
        const months=(y-n.getFullYear())*12+m-1-n.getMonth();
        estimate.hidden=!(a>0 && b>=0 && b<=a && months>=0);
        if(!estimate.hidden)estimate.textContent=a===b?"Target reached":months===0?"Save "+fmt(Math.round((a-b)*100))+" this month":fmt(Math.ceil(Math.round((a-b)*100)/months))+" per month from next month";
      };
      f.oninput();
    }
    if(!dialog.open)dialog.showModal();
    (f.querySelector("input:not([type=radio])")||f.querySelector(".sg-alt")).focus();
    const amount=x=>/^\d{1,9}(\.\d{1,2})?$/.test(x.value.trim())?Math.round(Number(x.value)*100):NaN;
    f.onsubmit=async e=>{
      e.preventDefault();
      if(busy)return;
      const err=f.querySelector("[role=alert]");
      const delta=add?amount(v.amount):0;
      const body=remove?{revision:g.revision}:add?{...g,saved:g.saved+delta}:{
        name:v.namedItem("title").value.trim(),due:v.due.value,scene:v.scene.value,target:amount(v.target),saved:v.saved.value.trim()?amount(v.saved):0,revision:g.revision};
      if(!remove && (!body.name || !(body.target>0 && body.saved>=0 && body.saved<=body.target) || (add && !(delta>0)))){
        err.textContent=add?"Enter ₹0.01 to "+fmt(g.target-g.saved)+".":"Enter a name and a positive target. Savings cannot exceed the target. Use up to two decimal places.";return;
      }
      const id=version;
      busy=true;err.textContent="";
      const submit=f.querySelector(".sg-main"),label=submit.textContent;
      submit.textContent="Saving…";
      for(const n of v)n.disabled=true;
      try{
        const result=await apiRequest(url+(g._id?"/"+g._id:""),{method:remove?"DELETE":g._id?"PUT":"POST",body:JSON.stringify(body)});
        if(version!==id)return;
        if(remove)items=items.filter(x=>x!==g);
        else if(g._id)items[items.indexOf(g)]=result.goal;
        else items.push(result.goal);
        selected=result.goal?._id;dialog.close();render();
        showToast(remove?"Goal deleted":body.saved===body.target?"Goal reached!":"Savings updated");
      }catch(error){err.textContent=error.message}
      finally{if(version===id){busy=false;submit.textContent=label;for(const n of v)n.disabled=false}}
    };
  }
  return {load,clear};
})();

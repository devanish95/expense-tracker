// Generate a small, dependency-free Open XML workbook. Text stays literal, never a formula.
function exportReport(rows,printMode){
 if(!rows.length)throw Error("No matching transactions.");
 const header=["Date","Type","Category","Description","Amount (INR)"];
 const values=rows.map(t=>[new Date(t.date).toISOString().slice(0,10),t.type,t.category,t.description,t.amount]);
 const sum=type=>rows.reduce((n,r)=>n+(r.type===type?Math.round(r.amount*100):0),0)/100;
 const income=sum("income"),spent=sum("expense");
 const clean=x=>String(x).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
 if(printMode){
  const fmt=new Intl.NumberFormat("en-IN",{minimumFractionDigits:2,maximumFractionDigits:2});
  const cash=x=>(x<0?"−":"")+"₹"+fmt.format(Math.abs(x));
  const day=x=>new Date(x+"T00:00:00Z").toLocaleDateString("en-GB",{day:"2-digit",month:"short",year:"numeric",timeZone:"UTC"});
  const dates=values.map(r=>r[0]).sort();
  const breakdown=new Map();
  for(const [,type,category,,amount] of values)if(type==="expense")
    breakdown.set(category,(breakdown.get(category)||0)+Math.round(amount*100));
  const groups=Array.from(breakdown).sort((a,b)=>b[1]-a[1]);
  if(groups.length>4)groups.splice(3,groups.length-3,["Remaining",groups.slice(3).reduce((sum,r)=>sum+r[1],0)]);
  const colors=["#00887e","#4a73d3","#9461cd","#e69938"];
  const categories=groups.map(([name,value],i)=>({name:clean(name),pct:value/spent,color:colors[i]}));
  return `<article class="rp-sheet">
    <div class="rp-brand"><span>₹</span>Expense Tracker<b>INR</b></div>
    <div class="rp-head"><h1>Transaction statement</h1><span>${day(dates[0])}${dates.at(-1)!==dates[0]?" – "+day(dates.at(-1)):""}</span></div>
    <div class="rp-sums">${[["Income",income,"in"],["Expenses",spent,"out"],["Net cash flow",income-spent,"net"]].map(([key,val,c])=>`<div class="rp-${c}"><span>${key}</span><strong>${cash(val)}</strong></div>`).join("")}</div>
    ${spent>0?`<div class="rp-dist"><h2>Spending by category</h2>
      <div class="rp-bar">${categories.map(c=>`<i style="width:${c.pct}%;background:${c.color}"></i>`).join("")}</div>
      <div class="rp-key">${categories.map(c=>`<span><i style="background:${c.color}"></i>${c.name} <b>${+c.pct.toFixed(1)}%</b></span>`).join("")}</div></div>`:""}
    <h2>Transactions <span>· ${rows.length}</span></h2>
    <table><thead><tr><th>Date</th><th>Description</th><th>Category</th><th>Type</th><th>Amount (₹)</th></tr></thead>
    <tbody>${values.map(([date,type,cat,desc,value])=>`<tr class="rp-${type==="income"?"in":"out"}"><td>${day(date)}</td><td>${clean(desc)}</td><td>${clean(cat)}</td><td><span>${type==="income"?"Income":"Expense"}</span></td><td>${type==="income"?"+":"−"}${fmt.format(value)}</td></tr>`).join("")}</tbody></table>
    <div class="rp-foot">Expense Tracker <span>Generated ${day(new Date(Date.now()+19800000).toISOString().slice(0,10))} · IST</span></div>
   </article>`;
 }
 const ns="http://schemas.openxmlformats.org/",sheet=ns+"spreadsheetml/2006/main",rel=ns+"officeDocument/2006/relationships";
 const link=(type,target)=>`<Relationships xmlns="${ns}package/2006/relationships"><Relationship Id="rId1" Type="${rel}/${type}" Target="${target}"/></Relationships>`;
 const data=[header,...values,...[["Income",income],["Expenses",spent],["Net",+(income-spent).toFixed(2)]].map(([x,v])=>["","","",x,v])];
 const files={
 "[Content_Types].xml":`<Types xmlns="${ns}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`,
 "_rels/.rels":link("officeDocument","xl/workbook.xml"),
 "xl/workbook.xml":`<workbook xmlns="${sheet}" xmlns:r="${rel}"><sheets><sheet name="Transactions" sheetId="1" r:id="rId1"/></sheets></workbook>`,
 "xl/_rels/workbook.xml.rels":link("worksheet","worksheets/sheet1.xml"),
 "xl/worksheets/sheet1.xml":`<worksheet xmlns="${sheet}"><cols>${[16,14,25,45,22].map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join("")}</cols><sheetData>${data.map(r=>"<row>"+r.map(x=>typeof x==="number"?`<c><v>${x}</v></c>`:`<c t="inlineStr"><is><t xml:space="preserve">${clean(x)}</t></is></c>`).join("")+"</row>").join("")}</sheetData><autoFilter ref="A1:E${rows.length+1}"/></worksheet>`
 };
 // ZIP store mode. CRC and offsets are little endian.
 const head=[],dir=[],enc=new TextEncoder(),u=n=>[n&255,n>>>8&255],v=n=>[...u(n),...u(n>>>16)];
 let offset=0;
 for(const [name,s] of Object.entries(files)){
  const bytes=enc.encode(s),key=enc.encode(name);
  let crc=-1;
  for(const x of bytes){crc^=x;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}
  const common=[20,0,0,0,0,0,0,0,33,0,...v(~crc),...v(bytes.length),...v(bytes.length),...u(key.length),0,0];
  const record=Uint8Array.from([80,75,3,4,...common,...key]);head.push(record,bytes);
  dir.push(80,75,1,2,20,0,...common,...Array(10).fill(0),...v(offset),...key);
  offset+=record.length+bytes.length;
 }
 const count=Object.keys(files).length;
 const end=[80,75,5,6,0,0,0,0,...u(count),...u(count),...v(dir.length),...v(offset),0,0];
 const a=document.createElement("a");
 a.href=URL.createObjectURL(new Blob([...head,Uint8Array.from([...dir,...end])],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}));
 a.download="Expense-Tracker.xlsx";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}

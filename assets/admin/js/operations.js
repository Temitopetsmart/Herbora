/* Herbora Phase 5 operations. Local preview only; never treat this as production access control. */
(async () => {
  "use strict";
  if (sessionStorage.getItem("herbora_admin_preview_session") !== "active") {
    location.replace("login.html"); return;
  }
  const body=document.body;
  const reportsPage=body.classList.contains("admin-reports-view");
  const settingsPage=body.classList.contains("admin-settings-view");
  const accessPage=body.classList.contains("admin-access-view");
  if(!reportsPage&&!settingsPage&&!accessPage)return;
  const $=id=>document.getElementById(id);
  const arr=x=>Array.isArray(x)?x:[];
  try { await HerboraApi.bootstrap(); }
  catch(error) { const main=document.querySelector("main")||document.body;main.textContent=error.message||"Admin data is temporarily unavailable. Please refresh and try again.";return; }
  const cache=new Map();
  const keys=["herbora_orders","herbora_bookings","herbora_categories","herbora_products","herbora_users","herbora_store_settings","herbora_admin_team","herbora_launch_checklist","herbora_reviews","herbora_reports"];
  try { const values=await Promise.all(keys.map(key=>HerboraApi.admin.read(key,key==="herbora_store_settings"?{}:[])));keys.forEach((key,index)=>cache.set(key,values[index])); }
  catch(error) { const main=document.querySelector("main")||document.body;main.textContent=error.message||"Admin records could not be loaded. Please refresh and try again.";return; }
  const read=(key,fallback=[])=>cache.has(key)?cache.get(key):fallback;
  const save=async(key,value)=>{try{cache.set(key,await HerboraApi.admin.write(key,value));return true;}catch(error){toast(error.message||"The browser could not save this change.");return false;}};
  const esc=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const money=value=>new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN",maximumFractionDigits:0}).format(Number(value)||0);
  const date=value=>{if(!value)return "—";const d=new Date(value);return Number.isNaN(d.getTime())?String(value):new Intl.DateTimeFormat("en-NG",{day:"numeric",month:"short",year:"numeric",timeZone:"Africa/Lagos"}).format(d);};
  function toast(message){const el=$("adminToast");if(!el)return;el.textContent=message;el.classList.add("is-visible");clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove("is-visible"),3000);}
  const open=id=>$(id)?.showModal?.();
  const close=id=>{if($(id)?.open)$(id).close();};
  const defaultSettings=()=>({
    storeName:"Herbora",email:"",phone:"",whatsapp:"",
    address:"Store address to be supplied",consultDays:[1,2,3,4,5],
    consultTimes:["09:00","10:00","11:00","13:00","14:00","15:00"],
    paidFee:5000,daysAhead:30
  });
  const settings=()=>({...defaultSettings(),...(read("herbora_store_settings",{})||{})});
  const products=()=>arr(HERBORA.products);

  /* ===== Reports ===== */
  function reportData(){
    const allOrders=arr(read("herbora_orders"));
    const from=$("reportFrom").value,to=$("reportTo").value;
    const start=from?Date.parse(from+"T00:00:00+01:00"):null;
    const end=to?Date.parse(to+"T23:59:59.999+01:00"):null;
    if(from&&to&&from>to){toast("The start date cannot be after the end date.");return null;}
    const orders=allOrders.filter(order=>{
      if(!from&&!to)return true;
      const timestamp=Date.parse(order.created||"");
      if(!Number.isFinite(timestamp))return false;
      return (start===null||timestamp>=start)&&(end===null||timestamp<=end);
    }).sort((a,b)=>new Date(b.created||0)-new Date(a.created||0));
    return {orders,from,to};
  }
  function statusName(order){
    if(order.status==="Cancelled")return "Cancelled";
    if(order.paymentStatus!=="paid")return "Awaiting payment";
    return order.status||"Confirmed";
  }
  function orderCustomer(order,users){
    const linked=users.find(user=>user.id===order.userId);
    return {name:order.contact?.name||linked?.name||order.customerName||"Customer",
      email:order.contact?.email||linked?.email||"",phone:order.contact?.phone||linked?.phone||""};
  }
  function renderBreakdown(targetId,items){
    const target=$(targetId),max=Math.max(1,...items.map(x=>x.value));
    target.innerHTML=items.map(item=>'<div class="admin-report-breakdown-row"><div><span>'+esc(item.label)+'</span><strong>'+esc(item.value)+'</strong></div><div class="admin-report-track"><span style="width:'+Math.round(item.value/max*100)+'%"></span></div></div>').join("")||'<p class="admin-detail-muted">No records to display.</p>';
  }
  function renderReports(){
    const data=reportData();if(!data)return;
    const {orders,from,to}=data,users=arr(read("herbora_users")),bookings=arr(read("herbora_bookings")),reviews=arr(read("herbora_reviews"));
    const paid=orders.filter(x=>x.paymentStatus==="paid");
    const revenue=paid.reduce((sum,x)=>sum+(Number(x.total)||0),0);
    const customerIds=new Set(orders.map(x=>x.userId).filter(Boolean));
    $("reportRevenue").textContent=money(revenue);
    $("reportOrders").textContent=String(orders.length);
    $("reportAverage").textContent=money(paid.length?revenue/paid.length:0);
    $("reportCustomers").textContent=String(customerIds.size);
    $("reportOrderCount").textContent=orders.length+" records";
    $("reportPeriodLabel").textContent=from||to
      ?"Showing orders "+(from?"from "+from:"from the beginning")+(to?" to "+to:" to the latest record")+"."
      :"Showing all recorded orders.";

    const top=new Map();
    paid.filter(order=>order.status!=="Cancelled").forEach(order=>arr(order.items).forEach(item=>{
      const id=String(item.id??item.productId??item.name??"unknown");
      const quantity=Math.max(0,Number(item.qty??item.quantity)||0);
      const price=Number(item.price??item.unitPrice)||0;
      const subtotal=Number(item.subtotal??item.total)||price*quantity;
      const prior=top.get(id)||{name:item.name||products().find(p=>String(p.id)===id)?.name||"Product",quantity:0,revenue:0};
      prior.quantity+=quantity;prior.revenue+=subtotal;top.set(id,prior);
    }));
    const ranked=[...top.values()].sort((a,b)=>b.revenue-a.revenue).slice(0,6);
    const topMax=Math.max(1,...ranked.map(x=>x.revenue));
    $("reportTopProducts").innerHTML=ranked.length?ranked.map((item,i)=>'<div class="admin-report-product"><div class="admin-report-product-heading"><span><b>'+String(i+1).padStart(2,"0")+'</b>'+esc(item.name)+'</span><strong>'+esc(money(item.revenue))+'</strong></div><div class="admin-report-track"><span style="width:'+Math.round(item.revenue/topMax*100)+'%"></span></div><small>'+item.quantity+' items sold</small></div>').join(""):'<p class="admin-detail-muted">Product sales will appear after orders have been placed.</p>';

    const statuses=["Awaiting payment","Confirmed","Processing","Packed","Dispatched","Out for delivery","Ready for pickup","Collected","Delivered","Cancelled"];
    renderBreakdown("reportOrderBreakdown",statuses.map(label=>({label,value:orders.filter(x=>statusName(x)===label).length})).filter(x=>x.value));
    const delivery=orders.filter(x=>(x.method||"delivery")==="delivery").length;
    const pickup=orders.filter(x=>x.method==="pickup").length;
    renderBreakdown("reportFulfilment",[{label:"Home delivery",value:delivery},{label:"Store pickup",value:pickup}]);
    renderBreakdown("reportServiceStats",[
      {label:"Consultations confirmed",value:bookings.filter(x=>x.status==="Confirmed").length},
      {label:"Consultations awaiting payment",value:bookings.filter(x=>x.status==="Awaiting payment").length},
      {label:"Consultations completed",value:bookings.filter(x=>x.status==="Completed").length},
      {label:"Reviews awaiting moderation",value:reviews.filter(x=>(x.status||"pending")==="pending").length},
      {label:"Published reviews",value:reviews.filter(x=>x.status==="published").length}
    ].filter(x=>x.value));

    $("reportOrdersBody").innerHTML=orders.length?orders.map(order=>{
      const customer=orderCustomer(order,users);
      const items=arr(order.items).map(item=>(item.name||"Item")+" × "+(item.qty??item.quantity??1)).join("; ");
      const method=order.method==="pickup"?"Store pickup":"Delivery";
      return '<tr><td><strong class="admin-order-ref">'+esc(order.ref||"—")+'</strong><small class="admin-order-subref">'+esc(items)+'</small></td>'+
        '<td>'+esc(date(order.created))+'</td><td><span class="admin-order-customer">'+esc(customer.name)+'</span><small class="admin-order-subref">'+esc(customer.email)+'</small></td>'+
        '<td>'+esc(method)+'</td><td>'+esc(order.status||"—")+'</td><td>'+esc(order.paymentStatus||"—")+'</td><td class="text-end">'+esc(money(order.total))+'</td></tr>';
    }).join(""):'<tr><td colspan="7" class="admin-empty-cell">No orders in this date range.</td></tr>';
    return data;
  }
  function csvCell(value){let s=String(value??"");if(/^[\u0000-\u0020]*[=+\-@]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';}
  function exportReport(){
    const data=reportData();if(!data)return;
    if(!data.orders.length)return toast("There are no orders to export for this date range.");
    const users=arr(read("herbora_users"));
    const rows=[["Order reference","Created","Customer","Email","Phone","Fulfilment method","Order status","Payment status","Items","Subtotal","Delivery fee","Total"]];
    data.orders.forEach(order=>{
      const customer=orderCustomer(order,users);
      const items=arr(order.items).map(item=>(item.name||"Item")+" x "+(item.qty??item.quantity??1)).join("; ");
      rows.push([order.ref,date(order.created),customer.name,customer.email,customer.phone,
        order.method==="pickup"?"Store pickup":"Delivery",order.status,order.paymentStatus,items,
        order.subtotal,order.fee,order.total]);
    });
    const csv="\uFEFF"+rows.map(row=>row.map(csvCell).join(",")).join("\r\n");
    const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8;"}));
    const link=document.createElement("a");
    link.href=url;link.download="herbora-orders-report.csv";document.body.appendChild(link);link.click();link.remove();URL.revokeObjectURL(url);
    toast("CSV report exported.");
  }

  /* ===== Store settings ===== */
  function applySettingsToForm(){
    const s=settings();
    $("settingName").value=s.storeName||"Herbora";$("settingEmail").value=s.email||"";
    $("settingPhone").value=s.phone||"";$("settingWhatsapp").value=s.whatsapp||"";
    $("settingAddress").value=s.address||"";$("settingTimes").value=arr(s.consultTimes).join(", ");
    $("settingPaidFee").value=Number(s.paidFee)||0;$("settingDaysAhead").value=Number(s.daysAhead)||30;
    document.querySelectorAll('input[name="consultDays"]').forEach(input=>input.checked=arr(s.consultDays).includes(Number(input.value)));
  }
  function normaliseWhatsapp(value){
    let digits=String(value||"").replace(/\D/g,"");
    if(digits.length===11&&digits.startsWith("0"))digits="234"+digits.slice(1);
    return digits;
  }
  async function saveSettings(event){
    event.preventDefault();
    const form=$("storeSettingsForm");if(!form.checkValidity()){form.reportValidity();return;}
    const storeName=$("settingName").value.trim(),email=$("settingEmail").value.trim();
    const phone=$("settingPhone").value.trim(),whatsapp=normaliseWhatsapp($("settingWhatsapp").value);
    const address=$("settingAddress").value.trim();
    if(!storeName)return toast("Enter the store display name.");
    if(whatsapp&&(!/^\d{10,15}$/.test(whatsapp)))return toast("Enter a valid WhatsApp number with country code.");
    const rawTimes=$("settingTimes").value.split(",").map(x=>x.trim()).filter(Boolean);
    if(!rawTimes.length||rawTimes.some(x=>!/^([01]\d|2[0-3]):[0-5]\d$/.test(x)))return toast("Enter valid 24-hour time slots, separated by commas.");
    const times=[...new Set(rawTimes)].sort();
    const days=[...document.querySelectorAll('input[name="consultDays"]:checked')].map(x=>Number(x.value));
    if(!days.length)return toast("Choose at least one consultation day.");
    const fee=Number($("settingPaidFee").value),daysAhead=Number($("settingDaysAhead").value);
    if(!Number.isFinite(fee)||fee<0||!Number.isInteger(daysAhead)||daysAhead<1||daysAhead>90)return toast("Check the consultation fee and booking window.");
    const value={storeName,email,phone,whatsapp,address,consultDays:days,consultTimes:times,paidFee:fee,daysAhead};
    if(await save("herbora_store_settings",value)){
      Object.assign(HERBORA.config,HerboraContracts.settingsViewModel(value),{name:storeName});
      toast("Store settings saved for this browser.");
    }
  }
  async function resetSettings(){
    if(!confirm("Restore the sample store settings in this browser?"))return;
    if(!await save("herbora_store_settings",{}))return;
    Object.assign(HERBORA.config,HerboraContracts.settingsViewModel({}),{name:"Herbora"});
    applySettingsToForm();toast("Demo settings restored.");
  }

  /* ===== Team roster, permission reference and launch checklist ===== */
  const roleRules=[
    {role:"Owner",description:"Full business control and accountability",permissions:[1,1,1,1,1,1,1,1,1,1]},
    {role:"Administrator",description:"Day-to-day administration and configuration",permissions:[1,1,1,1,1,1,1,0,1,0]},
    {role:"Store manager",description:"Catalogue, orders and customer operations",permissions:[1,1,1,1,1,1,0,0,0,0]},
    {role:"Fulfilment",description:"Order preparation and delivery coordination",permissions:[0,0,1,1,1,0,0,0,0,0]},
    {role:"Support",description:"Customer care, consultations and review moderation",permissions:[0,0,0,0,1,1,1,0,0,0]}
  ];
  const capabilities=["View sales reports","Manage products and categories","View customer records","Update order fulfilment","View order details and payment status","Manage consultations","Moderate customer reviews","Configure store settings","Manage team roster and roles","Configure payment provider"];
  const checklist=[
    "Confirm legal business name, ownership and registration details.",
    "Approve final product names, descriptions, images, prices and stock.",
    "Confirm business contact details, WhatsApp and pickup address.",
    "Approve delivery areas, fees, timelines and collection process.",
    "Review privacy, terms, returns, delivery and consultation policies.",
    "Deploy to PHP/MySQL hosting with HTTPS, backups and restore testing.",
    "Implement server-side admin login, secure sessions and role enforcement.",
    "Add server-side validation, CSRF protection, rate limits and audit logs.",
    "Integrate a verified payment provider with webhook verification and reconciliation.",
    "Test checkout, order tracking, delivery, pickup and booking flows on mobile and desktop."
  ];
  function renderTeam(){
    const team=arr(read("herbora_admin_team"));
    $("teamTotal").textContent=team.length;$("teamActive").textContent=team.length;
    $("teamCount").textContent=team.length+(team.length===1?" entry":" entries");
    $("teamTableBody").innerHTML=team.length?team.map(member=>'<tr><td><strong>'+esc(member.name)+'</strong></td><td>'+esc(member.email)+'</td><td>'+esc(member.role)+'</td><td><span class="admin-service-badge service-pending">Planned only</span></td><td class="text-end"><button class="admin-icon-action is-danger" type="button" data-remove-team="'+esc(member.id)+'" aria-label="Remove '+esc(member.name)+'"><i class="fa-regular fa-trash-can"></i></button></td></tr>').join(""):'<tr><td colspan="5"><div class="admin-table-empty"><span><i class="fa-solid fa-users"></i></span><strong>No team entries yet</strong><p>Add proposed team members and roles here. No sign-in access is created.</p></div></td></tr>';
  }
  function renderPermissions(){
    $("permissionMatrix").innerHTML=capabilities.map((cap,index)=>'<tr><td>'+esc(cap)+'</td>'+roleRules.map(role=>'<td class="admin-permission-cell">'+(role.permissions[index]?'<i class="fa-solid fa-check" aria-label="Included"></i>':'<span aria-label="Not included">—</span>')+'</td>').join("")+'</tr>').join("");
    $("permissionMatrix").parentElement.querySelector("thead tr").innerHTML="<th>Capability</th>"+roleRules.map(role=>"<th>"+esc(role.role)+"</th>").join("");
  }
  function renderChecklist(){
    const saved=read("herbora_launch_checklist",{});
    $("launchChecklist").innerHTML=checklist.map((label,index)=>'<label class="admin-launch-item"><input type="checkbox" data-launch-check="'+index+'" '+(saved[index]?"checked":"")+'><span>'+esc(label)+'</span></label>').join("");
    const count=checklist.filter((_,index)=>Boolean(saved[index])).length,total=checklist.length;
    $("launchProgress").textContent=count+"/"+total;$("launchSummary").textContent=count===0?"No launch checks completed.":count+" of "+total+" checks marked complete.";
    $("launchStatus").textContent=count===total?"Checklist marked complete":"Not verified";
  }
  async function addTeam(event){
    event.preventDefault();const name=$("teamName").value.trim(),email=$("teamEmail").value.trim().toLowerCase(),role=$("teamRole").value;
    if(!name||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return toast("Enter a name and valid email address.");
    const team=arr(read("herbora_admin_team"));
    if(team.some(item=>item.email.toLowerCase()===email))return toast("This email already has a team entry.");
    if(await save("herbora_admin_team",[...team,{id:crypto.randomUUID(),name,email,role,status:"planned",createdAt:new Date().toISOString()}])){
      $("teamForm").reset();close("teamDialog");renderTeam();toast("Team entry saved. No invitation was sent.");
    }
  }
  async function removeTeam(id){
    const team=arr(read("herbora_admin_team")),member=team.find(x=>x.id===id);if(!member)return;
    if(!confirm("Remove the planned team entry for "+member.name+"?"))return;
    if(await save("herbora_admin_team",team.filter(x=>x.id!==id))){renderTeam();toast("Team entry removed.");}
  }

  if(reportsPage){
    $("applyReportFilter").addEventListener("click",renderReports);
    $("clearReportFilter").addEventListener("click",()=>{$("reportFrom").value="";$("reportTo").value="";renderReports();});
    $("exportReport").addEventListener("click",exportReport);
    renderReports();
  }
  if(settingsPage){
    applySettingsToForm();$("storeSettingsForm").addEventListener("submit",saveSettings);
    $("resetStoreSettings").addEventListener("click",resetSettings);
  }
  if(accessPage){
    renderTeam();renderPermissions();renderChecklist();
    $("addTeamMember").addEventListener("click",()=>open("teamDialog"));
    $("teamForm").addEventListener("submit",addTeam);
    $("teamTableBody").addEventListener("click",async event=>{const button=event.target.closest("[data-remove-team]");if(button)await removeTeam(button.dataset.removeTeam);});
    $("launchChecklist").addEventListener("change",async event=>{
      const checkbox=event.target.closest("[data-launch-check]");if(!checkbox)return;
      const saved=read("herbora_launch_checklist",{});
      saved[checkbox.dataset.launchCheck]=checkbox.checked;
      if(await save("herbora_launch_checklist",saved))renderChecklist();
    });
    $("resetLaunchChecklist").addEventListener("click",async()=>{
      if(!confirm("Clear the production readiness checklist?"))return;
      if(await save("herbora_launch_checklist",{}))renderChecklist();
    });
  }
  document.addEventListener("click",event=>{const button=event.target.closest("[data-close-dialog]");if(button)close(button.dataset.closeDialog);});
})();
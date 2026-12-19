/* Consultation booking, calendar, simulated payment and confirmation */
(() => {
  const page=document.getElementById("consultPage");
  const params=new URLSearchParams(location.search);
  const ref=params.get("ref");
  const confirmBox=title=>Swal.fire({icon:"question",title,showCancelButton:true,confirmButtonText:"Yes",cancelButtonText:"No",confirmButtonColor:"#203b2d"});
  const line=(label,value)=>'<div class="booking-detail-line"><span>'+label+'</span><strong>'+value+'</strong></div>';

  if(ref){
    const user=Auth.requireLogin();
    if(!user)return;

    const show=()=>{
      const booking=Bookings.find(ref,user.id);
      if(!booking){
        page.innerHTML=`
          <div class="booking-empty-state">
            <span class="booking-status-icon"><i class="fa-solid fa-calendar-xmark"></i></span>
            <h1>We couldn't find that booking.</h1><p>Check the booking reference or start a new consultation.</p>
            <a class="btn btn-herb" href="consultation.html">Book a consultation</a>
          </div>`;
        return;
      }
      const waiting=booking.status==="Awaiting payment";
      const confirmed=booking.status==="Confirmed";
      page.innerHTML=`
        <section class="booking-confirmation">
          <div class="booking-confirmation-head">
            <span class="booking-status-icon ${confirmed?"is-confirmed":waiting?"is-pending":"is-cancelled"}">
              <i class="fa-solid ${confirmed?"fa-check":waiting?"fa-clock":"fa-calendar-xmark"}"></i>
            </span>
            <p class="eyebrow">HERBORA CONSULTATION</p>
            <h1>${confirmed?"Your session is booked.":waiting?"One last step.":"This booking was cancelled."}</h1>
            <p>${confirmed?"Your selected time has been reserved.":waiting?"Complete the demo payment to confirm your session.":"You can choose another available time below."}</p>
          </div>
          <div class="booking-confirmation-card">
            <div class="booking-reference-line"><span>BOOKING REFERENCE</span><strong>${esc(booking.ref)}</strong></div>
            <div class="booking-details-grid">
              ${line("Session",esc(Consult.types[booking.type].name))}
              ${line("Date",esc(prettyDate(booking.date)))}
              ${line("Time",esc(booking.time)+" WAT")}
              ${line("Duration",booking.minutes+" minutes")}
              ${line("Consultation fee",booking.fee?money(booking.fee):"Free")}
              ${line("Booking status",esc(booking.status))}
              ${line("Payment status",esc(booking.paymentStatus))}
            </div>
          </div>
          ${waiting?`
            <div class="booking-payment-box">
              <p class="demo-payment-note">Demonstration only. No money will be collected. This time is held for ${Consult.holdMinutes} minutes.</p>
              <button class="btn btn-herb w-100 mb-2" data-pay="paid">Simulate successful payment</button>
              <button class="btn btn-outline-herb w-100 mb-2" data-pay="failed">Simulate failed payment</button>
              <button class="btn btn-link link-herb w-100" data-pay="cancelled">Cancel payment</button>
            </div>`:""}
          ${confirmed?`
            <div class="booking-next-step">
              <h2>What's next?</h2><p>Continue the conversation with the Herbora team using WhatsApp. Your booking reference will help identify your session.</p>
              <button class="btn btn-herb" data-whatsapp><i class="fa-brands fa-whatsapp me-2"></i> Continue on WhatsApp</button>
              <button class="btn btn-link link-herb ms-2" data-cancel>Cancel booking</button>
            </div>`:""}
          <div class="booking-confirmation-actions">
            <a class="btn btn-outline-herb" href="account.html">My account</a>
            <a class="btn btn-text-link" href="consultation.html">Choose another time</a>
          </div>
          <p class="booking-demo-note">This is a booking preview. Booking records and payment actions are stored in this browser.</p>
        </section>`;
    };

    page.addEventListener("click",async event=>{
      const pay=event.target.closest("[data-pay]");
      if(pay){Bookings.pay(ref,user.id,pay.dataset.pay);show();return;}
      if(event.target.closest("[data-whatsapp]") && Bookings.find(ref,user.id)?.status==="Confirmed"){
        if(Consult.whatsapp){
          window.open("https://wa.me/"+Consult.whatsapp+"?text="+encodeURIComponent("Hello, my booking reference is "+ref),"_blank","noopener");
        }else{
          Swal.fire({icon:"info",title:"WhatsApp number not set",text:"The business number will be added once supplied.",confirmButtonColor:"#203b2d"});
        }
      }
      if(event.target.closest("[data-cancel]") && (await confirmBox("Cancel this booking?")).isConfirmed){
        Bookings.cancel(ref,user.id);show();
      }
    });
    show();return;
  }

  const user=Auth.user();
  const pad=n=>String(n).padStart(2,"0");
  const state={type:params.get("type")==="paid"?"paid":"free",date:"",time:"",month:Bookings.today().slice(0,7)};
  const requestedDate=params.get("date");
  const requestedTime=(params.get("time")||"").replace(/^(\d\d)(\d\d)$/,"$1:$2");
  if(requestedDate && Bookings.openDay(requestedDate)){
    state.date=requestedDate;state.month=requestedDate.slice(0,7);
    if(Bookings.available(requestedDate,requestedTime))state.time=requestedTime;
  }

  page.innerHTML=`
    <header class="consult-hero">
      <div class="consult-hero-copy">
        <p class="eyebrow">A MORE PERSONAL WAY TO SHOP</p>
        <h1>A little guidance goes a long way.</h1>
        <p>Have questions about the Herbora collection? Choose a time to talk with the team and get help understanding the products.</p>
        <div class="consult-hero-points">
          <span><i class="fa-regular fa-clock"></i> Simple online booking</span>
          <span><i class="fa-solid fa-calendar-check"></i> Choose a convenient time</span>
        </div>
      </div>
      <div class="consult-hero-aside">
        <span class="consult-hero-icon"><i class="fa-regular fa-comments"></i></span>
        <strong>We're happy to help.</strong>
        <p>Choose a free or extended session and let us know what you'd like to discuss.</p>
      </div>
    </header>

    <div class="consult-disclaimer"><i class="fa-solid fa-circle-info"></i><span>Consultations provide product guidance only. They are not medical advice or a health diagnosis. Fees and availability shown are sample settings.</span></div>

    <section class="consult-session-section">
      <div class="consult-section-heading"><span>01</span><div><h2>Choose your session</h2><p>Pick the option that suits you.</p></div></div>
      <div class="consult-session-options">
        ${Object.entries(Consult.types).map(([key,session])=>`
          <label class="consult-session-option ${key===state.type?"is-selected":""}">
            <input class="consult-session-radio" type="radio" name="type" value="${key}" ${key===state.type?"checked":""}>
            <span class="consult-session-check"><i class="fa-solid fa-check"></i></span>
            <span class="consult-session-icon"><i class="fa-solid ${key==="free"?"fa-comments":"fa-message"}"></i></span>
            <span class="consult-session-content"><strong>${esc(session.name)}</strong><small>${session.minutes} minutes · ${session.fee?"Extended session":"Quick product questions"}</small></span>
            <span class="consult-session-price">${session.fee?money(session.fee):"Free"}</span>
          </label>`).join("")}
      </div>
    </section>

    <div class="consult-booking-layout">
      <div class="consult-booking-left">
        <section class="consult-card">
          <div class="consult-section-heading"><span>02</span><div><h2>Choose a date</h2><p>Available weekdays over the next ${Consult.daysAhead} days.</p></div></div>
          <div id="calendar"></div>
        </section>
        <section class="consult-card consult-time-card">
          <div class="consult-section-heading"><span>03</span><div><h2>Choose a time</h2><p>All times are West Africa Time (WAT).</p></div></div>
          <div id="slots" class="consult-time-slots"></div>
        </section>
      </div>

      <div class="consult-booking-right">
        <form class="consult-form-card" id="bookingForm" novalidate>
          <div class="consult-form-heading"><span>04</span><div><h2>Your details</h2><p>Tell us how to reach you.</p></div></div>
          <label class="form-label" for="name">Full name</label>
          <input class="form-control" id="name" required minlength="2" maxlength="60" autocomplete="name" value="${esc(user?.name||"")}">
          <label class="form-label mt-3" for="phone">WhatsApp phone number</label>
          <input class="form-control" id="phone" type="tel" required pattern="\\\\+?[0-9 \\\\-]{7,16}" autocomplete="tel" placeholder="e.g. 08012345678" value="${esc(user?.phone||"")}">
          <label class="form-label mt-3" for="reason">What would you like help with?</label>
          <textarea class="form-control" id="reason" rows="4" required minlength="5" maxlength="300" placeholder="Tell us briefly what you would like to discuss."></textarea>
          <div class="consult-selection-summary" id="chosen" aria-live="polite"><i class="fa-regular fa-calendar"></i><span>Select a date and time to continue.</span></div>
          <button class="btn btn-herb w-100 consult-submit" type="submit">${user?"Confirm my booking":"Log in to continue"} <i class="fa-solid fa-arrow-right ms-2"></i></button>
          <p class="consult-form-footnote">Your details are used for this booking in the demo only.</p>
        </form>
      </div>
    </div>`;

  const $=id=>document.getElementById(id);

  function drawSelectionSummary(){
    $("chosen").innerHTML=state.time
      ? '<i class="fa-regular fa-calendar-check"></i><span><strong>Your selected time</strong><small>'+esc(prettyDate(state.date))+" · "+esc(state.time)+" WAT · "+esc(Consult.types[state.type].name)+'</small></span>'
      : '<i class="fa-regular fa-calendar"></i><span><strong>Choose your appointment</strong><small>Select an available date and time to continue.</small></span>';
  }

  function draw(){
    const [year,month]=state.month.split("-").map(Number);
    const first=new Date(Date.UTC(year,month-1,1));
    const count=new Date(Date.UTC(year,month,0)).getUTCDate();
    const start=Bookings.today().slice(0,7);
    const next=new Date(Date.UTC(year,month,1)).toISOString().slice(0,7);
    const lastDay=new Date(Date.parse(Bookings.today())+Consult.daysAhead*86400000).toISOString().slice(0,7);

    $("calendar").innerHTML=`
      <div class="consult-calendar-header">
        <button type="button" class="consult-month-button" data-month="-1" aria-label="Previous month" ${state.month<=start?"disabled":""}><i class="fa-solid fa-chevron-left"></i></button>
        <strong>${first.toLocaleDateString("en-NG",{month:"long",year:"numeric",timeZone:"UTC"})}</strong>
        <button type="button" class="consult-month-button" data-month="1" aria-label="Next month" ${next>lastDay?"disabled":""}><i class="fa-solid fa-chevron-right"></i></button>
      </div>
      <div class="calendar booking-calendar-grid">
        ${["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(day=>`<small>${day}</small>`).join("")}
        ${"<span></span>".repeat(first.getUTCDay())}
        ${Array.from({length:count},(_,i)=>{
          const value=state.month+"-"+pad(i+1);
          return `<button type="button" data-date="${value}" class="${value===state.date?"active":""}" ${Bookings.openDay(value)?"":"disabled"}>${i+1}</button>`;
        }).join("")}
      </div>
      <p class="consult-calendar-help"><i class="fa-regular fa-circle-check"></i> Select an available date to see open times.</p>`;

    $("slots").innerHTML=state.date
      ? Consult.times.map(time=>`<button type="button" class="slot consult-time-slot ${time===state.time?"active":""}" data-time="${time}" ${Bookings.available(state.date,time)?"":"disabled"}>${time}</button>`).join("")
      : '<p class="consult-empty-slots">Choose a date first and available times will appear here.</p>';
    drawSelectionSummary();
  }

  page.addEventListener("click",event=>{
    const monthButton=event.target.closest("[data-month]");
    if(monthButton){
      const [year,month]=state.month.split("-").map(Number);
      state.month=new Date(Date.UTC(year,month-1+Number(monthButton.dataset.month),1)).toISOString().slice(0,7);
    }
    const dayButton=event.target.closest("[data-date]");
    if(dayButton&&!dayButton.disabled){state.date=dayButton.dataset.date;state.time="";}
    const timeButton=event.target.closest("[data-time]");
    if(timeButton&&!timeButton.disabled)state.time=timeButton.dataset.time;
    if(monthButton||dayButton||timeButton)draw();
  });

  page.addEventListener("change",event=>{
    if(event.target.name==="type"){
      state.type=event.target.value;
      page.querySelectorAll(".consult-session-option").forEach(card=>{
        const radio=card.querySelector('input[name="type"]');
        card.classList.toggle("is-selected",Boolean(radio?.checked));
      });
      drawSelectionSummary();
    }
  });

  $("bookingForm").addEventListener("submit",event=>{
    event.preventDefault();
    const warn=title=>Swal.fire({icon:"error",title,confirmButtonColor:"#203b2d"});
    if(!state.time)return warn("Choose a date and time");
    if(!Auth.user()){
      const back="consultation.html?type="+state.type+"&date="+state.date+"&time="+state.time.replace(":","");
      location.href="auth.html?next="+encodeURIComponent(back);return;
    }
    const form=event.target;
    if(!form.checkValidity()||!$("reason").value.trim()){form.classList.add("was-validated");return;}
    const booking=Bookings.create(Auth.user().id,{
      type:state.type,date:state.date,time:state.time,
      name:$("name").value.trim(),phone:$("phone").value.trim(),reason:$("reason").value.trim()
    });
    if(!booking){state.time="";draw();return warn("Your details or selected time are no longer valid. Please review them and choose an available slot.");}
    location.href="consultation.html?ref="+encodeURIComponent(booking.ref);
  });

  draw();
})();
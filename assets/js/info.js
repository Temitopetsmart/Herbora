/* Contact, about, FAQ and policy pages: info.html?p=name */
(() => {
  const draft = `<p class="note">Draft placeholder for review. The business should confirm it, with legal advice, before launch.</p>`;
  const parts = (list) =>
    list.map(([h, t]) => `<h2 class="h5 mt-4">${h}</h2><p>${t}</p>`).join("");

  const faq = [
    [
      "Do I need an account to shop?",
      "You can browse and fill your basket without one. You need an account to check out or book.",
    ],
    [
      "Can I collect my order?",
      "Yes. Choose store pickup at checkout. There is no delivery fee.",
    ],
    ["Are payments real?", "No. This is a demonstration and no money moves."],
    [
      "Do your products treat illnesses?",
      "We make no claim that any product cures, treats or prevents a disease. Please speak to a qualified health professional about medical concerns.",
    ],
  ];

  const pages = {
    about: [
      "About us",
      `<p>Herbora is a Nigerian herbal products brand. This text is a placeholder until the business owner supplies the real story, location and registration details.</p>`,
    ],
    contact: [
      "Contact us",
      `
      <p>Store address, phone number and email will be added once supplied.</p>
      <form id="contactForm">
        <label class="form-label" for="cName">Name</label><input class="form-control mb-3" id="cName" required maxlength="60">
        <label class="form-label" for="cEmail">Email</label><input class="form-control mb-3" id="cEmail" type="email" required>
        <label class="form-label" for="cMessage">Message</label><textarea class="form-control mb-3" id="cMessage" rows="4" required maxlength="500"></textarea>
        <button class="btn btn-herb">Send message</button>
      </form>`,
    ],
    faq: [
      "Frequently asked questions",
      `<div class="accordion" id="faqList">${faq
        .map(
          ([q, a], i) => `
      <div class="accordion-item">
        <h2 class="accordion-header"><button class="accordion-button collapsed" type="button" data-bs-toggle="collapse" data-bs-target="#q${i}">${q}</button></h2>
        <div id="q${i}" class="accordion-collapse collapse" data-bs-parent="#faqList"><div class="accordion-body">${a}</div></div>
      </div>`,
        )
        .join("")}</div>`,
    ],
    delivery: [
      "Delivery and returns",
      `
      ${draft}
      <table class="table"><thead><tr><th>Where</th><th>Sample fee</th><th>Sample time</th></tr></thead>
        <tbody>${Delivery.zones.map((z) => `<tr><td>${z.states.join(", ") || "Other states"}</td><td>${money(z.fee)}</td><td>${z.days}</td></tr>`).join("")}</tbody></table>
      <p>Delivery is free on orders from ${money(Delivery.freeOver)}. Store pickup is free.</p>
      ${parts([["Returns", "The returns window, conditions for opened products and refund method are still to be decided by the business."]])}`,
    ],
    privacy: [
      "Privacy policy",
      draft +
        parts([
          [
            "What we collect",
            "Your name, email, phone number, addresses, orders, bookings and reviews.",
          ],
          ["Why", "To deliver orders, arrange consultations and support you."],
          [
            "In this demo",
            "Everything you type is stored only in this browser and is not sent to us. Clearing browser data removes it.",
          ],
          [
            "Your choices",
            "The live service will let you request a copy or deletion of your data, in line with Nigerian data protection law.",
          ],
        ]),
    ],
    terms: [
      "Terms and conditions",
      draft +
        parts([
          [
            "Demonstration",
            "Products, prices and fees are samples. No sale takes place.",
          ],
          ["Product information", "Nothing on this site is medical advice."],
          [
            "Orders and bookings",
            "The live terms will cover payment, cancellation and refunds once the business confirms them.",
          ],
        ]),
    ],
  };

  const key = new URLSearchParams(location.search).get("p");
  const [title, body] = pages[key] || pages.about;
  document.title = `${title} | ${HERBORA.config.name}`;
  document.getElementById("infoPage").innerHTML =
    `<h1 class="h2 mb-4">${title}</h1>${body}`;

  document.getElementById("contactForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    e.target.reset();
    Swal.fire({
      icon: "success",
      title: "Thank you",
      text: "Demo only: your message was not sent.",
      confirmButtonColor: "#153D2C",
    });
  });
})();

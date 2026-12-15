/* Sample delivery zones and fees. Change them here. */
const Delivery = {
  country: "NG",
  freeOver: 30000,
  pickupNote: "Bring your order number when you come to collect.",
  zones: [
    { states: ["Lagos"], fee: 2500, days: "1 to 2 working days" },
    {
      states: ["Ogun", "Oyo", "Osun", "Ondo", "Ekiti"],
      fee: 3500,
      days: "2 to 3 working days",
    },
    { states: ["FCT (Abuja)"], fee: 4000, days: "3 to 4 working days" },
    { states: [], fee: 5000, days: "3 to 7 working days" }, // every other state
  ],
  states: [
    "Abia",
    "Adamawa",
    "Akwa Ibom",
    "Anambra",
    "Bauchi",
    "Bayelsa",
    "Benue",
    "Borno",
    "Cross River",
    "Delta",
    "Ebonyi",
    "Edo",
    "Ekiti",
    "Enugu",
    "FCT (Abuja)",
    "Gombe",
    "Imo",
    "Jigawa",
    "Kaduna",
    "Kano",
    "Katsina",
    "Kebbi",
    "Kogi",
    "Kwara",
    "Lagos",
    "Nasarawa",
    "Niger",
    "Ogun",
    "Ondo",
    "Osun",
    "Oyo",
    "Plateau",
    "Rivers",
    "Sokoto",
    "Taraba",
    "Yobe",
    "Zamfara",
  ],
  // States without a list here get a text box for the LGA
  lgas: {
    Lagos: [
      "Agege",
      "Ajeromi-Ifelodun",
      "Alimosho",
      "Amuwo-Odofin",
      "Apapa",
      "Badagry",
      "Epe",
      "Eti-Osa",
      "Ibeju-Lekki",
      "Ifako-Ijaiye",
      "Ikeja",
      "Ikorodu",
      "Kosofe",
      "Lagos Island",
      "Lagos Mainland",
      "Mushin",
      "Ojo",
      "Oshodi-Isolo",
      "Shomolu",
      "Surulere",
    ],
    Ogun: [
      "Abeokuta North",
      "Abeokuta South",
      "Ado-Odo/Ota",
      "Ewekoro",
      "Ifo",
      "Ijebu East",
      "Ijebu North",
      "Ijebu North East",
      "Ijebu Ode",
      "Ikenne",
      "Imeko Afon",
      "Ipokia",
      "Obafemi Owode",
      "Odeda",
      "Odogbolu",
      "Ogun Waterside",
      "Remo North",
      "Sagamu",
      "Yewa North",
      "Yewa South",
    ],
    "FCT (Abuja)": [
      "Abaji",
      "Bwari",
      "Gwagwalada",
      "Kuje",
      "Kwali",
      "Municipal Area Council",
    ],
  },
  zone(state) {
    return (
      this.zones.find((z) => z.states.includes(state)) ||
      this.zones[this.zones.length - 1]
    );
  },
  fee(state, subtotal) {
    return subtotal >= this.freeOver ? 0 : this.zone(state).fee;
  },
};

/* Address fields shared by checkout and account */
const AddressForm = {
  html: () => `
    <div class="row g-3">
      <div class="col-md-6">
        <label class="form-label" for="state">State</label>
        <select class="form-select" id="state" required>
          <option value="">Choose a state</option>
          ${Delivery.states.map((s) => `<option>${s}</option>`).join("")}
        </select>
      </div>
      <div class="col-md-6">
        <label class="form-label" for="area">LGA or area</label>
        <div id="areaBox"><input class="form-control" id="area" required maxlength="60"></div>
      </div>
      <div class="col-12">
        <label class="form-label" for="street">Full address</label>
        <textarea class="form-control" id="street" rows="2" required maxlength="200"></textarea>
      </div>
    </div>`,

  setState(state) {
    const list = Delivery.lgas[state];
    document.getElementById("areaBox").innerHTML = list
      ? `<select class="form-select" id="area" required><option value="">Choose an LGA</option>${list.map((l) => `<option>${l}</option>`).join("")}</select>`
      : `<input class="form-control" id="area" required maxlength="60">`;
  },

  bind() {
    document
      .getElementById("state")
      .addEventListener("change", (e) => this.setState(e.target.value));
  },

  fill(address) {
    document.getElementById("state").value = address?.state || "";
    this.setState(address?.state);
    document.getElementById("area").value = address?.area || "";
    document.getElementById("street").value = address?.street || "";
  },

  read: () => ({
    country: Delivery.country,
    state: document.getElementById("state").value,
    area: document.getElementById("area").value.trim(),
    street: document.getElementById("street").value.trim(),
  }),
};

const addressText = (a) => esc(`${a.street}, ${a.area}, ${a.state}`);

/* Login, register and forgot password */
(() => {
  const box = document.getElementById("authBox");
  const params = new URLSearchParams(location.search);
  const next = Auth.safeNext(params.get("next"));
  const mode = ["register", "forgot"].includes(params.get("mode"))
    ? params.get("mode")
    : "login";
  const link = (m) => `auth.html?mode=${m}&next=${encodeURIComponent(next)}`;

  if (Auth.user()) {
    location.replace(next);
    return;
  }

  const field = (id, label, type, extra = "") => `
    <div class="mb-3">
      <label class="form-label" for="${id}">${label}</label>
      <input class="form-control" type="${type}" id="${id}" required ${extra}>
    </div>`;

  const views = {
    login: [
      "Welcome back",
      "Log in",
      field("email", "Email address", "email", 'autocomplete="email"') +
        field(
          "password",
          "Password",
          "password",
          'autocomplete="current-password"',
        ),
      `<a class="link-herb" href="${link("forgot")}">Forgot password?</a><br>
       New here? <a class="link-herb" href="${link("register")}">Create an account</a>`,
    ],
    register: [
      "Create your account",
      "Register",
      field("name", "Full name", "text", 'autocomplete="name" maxlength="60"') +
        field("email", "Email address", "email", 'autocomplete="email"') +
        field(
          "phone",
          "Phone number",
          "tel",
          'autocomplete="tel" pattern="\\+?[0-9 \\-]{7,16}"',
        ) +
        field(
          "password",
          "Password (8 characters or more)",
          "password",
          'autocomplete="new-password" minlength="8"',
        ) +
        field(
          "confirm",
          "Confirm password",
          "password",
          'autocomplete="new-password"',
        ),
      `Have an account? <a class="link-herb" href="${link("login")}">Log in</a>`,
    ],
    forgot: [
      "Reset your password",
      "Send reset link",
      field("email", "Email address", "email", 'autocomplete="email"'),
      `<a class="link-herb" href="${link("login")}">Back to login</a>`,
    ],
  };

  const [title, button, fields, foot] = views[mode];
  box.innerHTML = `
    <h1 class="h2 text-center">${title}</h1>
    <p class="meta text-center">Demo accounts stay in this browser. Do not use a real password.</p>
    <form id="authForm" novalidate>
      ${fields}
      <button class="btn btn-herb w-100" type="submit">${button}</button>
    </form>
    <p class="text-center mt-3 mb-0">${foot}</p>`;

  const value = (id) => document.getElementById(id).value;
  const alertBox = (icon, heading, text) =>
    Swal.fire({ icon, title: heading, text, confirmButtonColor: "#153D2C" });

  document.getElementById("authForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const form = e.target;
    if (!form.checkValidity()) {
      form.classList.add("was-validated");
      return;
    }
    if (mode === "forgot") {
      alertBox(
        "info",
        "Check your email",
        "If an account exists, a reset link would be sent. No email is sent in this demo.",
      );
      return;
    }
    if (mode === "register" && value("password") !== value("confirm")) {
      alertBox("error", "Passwords differ", "Type the same password twice.");
      return;
    }
    const submit = form.querySelector("button");
    submit.disabled = true;
    try {
      if (mode === "login") await Auth.login(value("email"), value("password"));
      else
        await Auth.register({
          name: value("name"),
          email: value("email"),
          phone: value("phone"),
          password: value("password"),
        });
      location.replace(next);
    } catch (error) {
      submit.disabled = false;
      alertBox("error", "Please check", error.message);
    }
  });
})();

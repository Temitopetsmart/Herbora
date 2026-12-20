/* Login, registration and password-reset preview */
(async () => {
  "use strict";
  const box = document.getElementById("authBox");
  if (!box) return;
  const params = new URLSearchParams(location.search);
  const next = Auth.safeNext(params.get("next"));
  const requestedMode = params.get("mode");
  const mode = ["register", "forgot"].includes(requestedMode) ? requestedMode : "login";
  const link = (value) => "auth.html?mode=" + value + "&next=" + encodeURIComponent(next);

  let currentUser = null;
  try {
    currentUser = await HerboraApi.auth.current();
  } catch (error) {
    if (error.status !== 401) {
      box.textContent = error.message || "Unable to connect to the account service. Please refresh and try again.";
      return;
    }
  }
  if (currentUser) {
    location.replace(next);
    return;
  }

  const field = (id, label, type, extra) => {
    const control = '<input class="form-control" type="' + type + '" id="' + id + '" name="' + id + '" required ' + (extra || "") + '>';
    const input = type === "password"
      ? '<div class="input-group">' + control + '<button class="btn btn-outline-secondary" type="button" data-toggle-password="' + id + '" aria-label="Show password" aria-pressed="false"><i class="fa-regular fa-eye" aria-hidden="true"></i></button></div>'
      : control;
    return '<div class="mb-3"><label class="form-label" for="' + id + '">' + label + '</label>' + input + '<div class="invalid-feedback">Please enter a valid ' + label.toLowerCase() + '.</div></div>';
  };

  const views = {
    login: [
      "Welcome back",
      "Log in",
      field("email", "Email address", "email", 'autocomplete="email" maxlength="120"') +
        field("password", "Password", "password", 'autocomplete="current-password" maxlength="128"'),
      '<a class="link-herb" href="' + link("forgot") + '">Forgot password?</a><br>New here? <a class="link-herb" href="' + link("register") + '">Create an account</a>',
    ],
    register: [
      "Create your account",
      "Register",
      field("name", "Full name", "text", 'autocomplete="name" minlength="2" maxlength="60"') +
        field("email", "Email address", "email", 'autocomplete="email" maxlength="120"') +
        field("phone", "Phone number", "tel", 'autocomplete="tel" pattern="[+]?[0-9 -]{7,16}" maxlength="16"') +
        field("password", "Password (8 characters or more)", "password", 'autocomplete="new-password" minlength="8" maxlength="128"') +
        field("confirm", "Confirm password", "password", 'autocomplete="new-password" minlength="8" maxlength="128"'),
      'Have an account? <a class="link-herb" href="' + link("login") + '">Log in</a>',
    ],
    forgot: [
      "Reset your password",
      "Send reset link",
      field("email", "Email address", "email", 'autocomplete="email" maxlength="120"'),
      '<a class="link-herb" href="' + link("login") + '">Back to login</a>',
    ],
  };

  const [title, button, fields, foot] = views[mode];
  box.innerHTML =
    '<h1 class="h2 text-center">' + title + '</h1>' +
    '<p class="meta text-center">This is a browser-based preview. Do not use a real password or personal account.</p>' +
    '<form id="authForm" novalidate>' + fields +
    '<button class="btn btn-herb w-100" type="submit">' + button + '</button></form>' +
    '<p class="text-center mt-3 mb-0">' + foot + '</p>';

  const value = (id) => document.getElementById(id)?.value ?? "";
  const alertBox = (icon, heading, message) =>
    Swal.fire({ icon, title: heading, text: message, confirmButtonColor: "#153D2C" });

  box.addEventListener("click", (event) => {
    const toggle = event.target.closest("[data-toggle-password]");
    if (!toggle) return;
    const input = document.getElementById(toggle.dataset.togglePassword);
    if (!input) return;
    const visible = input.type === "password";
    input.type = visible ? "text" : "password";
    toggle.setAttribute("aria-label", visible ? "Hide password" : "Show password");
    toggle.setAttribute("aria-pressed", String(visible));
    toggle.innerHTML = visible
      ? '<i class="fa-regular fa-eye-slash" aria-hidden="true"></i>'
      : '<i class="fa-regular fa-eye" aria-hidden="true"></i>';
  });

  document.getElementById("authForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.checkValidity()) {
      form.classList.add("was-validated");
      form.querySelector(":invalid")?.focus();
      return;
    }
    if (mode === "forgot") {
      alertBox("info", "Password reset unavailable", "A real reset email requires the PHP backend and verified email delivery. No email is sent in this preview.");
      return;
    }
    if (mode === "register" && value("password") !== value("confirm")) {
      alertBox("error", "Passwords differ", "Type the same password twice.");
      document.getElementById("confirm").focus();
      return;
    }

    const submit = form.querySelector('button[type="submit"]');
    const originalText = submit.textContent;
    submit.disabled = true;
    submit.textContent = mode === "login" ? "Signing in…" : "Creating account…";
    try {
      if (mode === "login") await HerboraApi.auth.login({ email: value("email"), password: value("password") });
      else await HerboraApi.auth.register({
        name: value("name"),
        email: value("email"),
        phone: value("phone"),
        password: value("password"),
      });
      location.replace(next);
    } catch (error) {
      submit.disabled = false;
      submit.textContent = originalText;
      alertBox("error", "Unable to continue", error.message || "Please check your details and try again.");
    }
  });
})();

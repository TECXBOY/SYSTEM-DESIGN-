import { supabase, friendlyAuthError } from "./supabaseClient.js";

function logo() {
  return `<img class="login-form-logo" src="./assets/brand/05-logo-dark.svg" alt="Digital LEAP">`;
}

function render() {
  document.getElementById("app").innerHTML = `
    <main class="login">
      <section class="login-hero" aria-labelledby="login-story">
        <img class="brand-logo" src="./assets/brand/04-logo-light.svg" width="220" height="48" alt="Digital LEAP">
        <div class="login-hero-copy">
          <span class="login-overline">INTERNSHIP PLACEMENT PORTAL</span>
          <h2 class="display" id="login-story">Your next chapter starts here.</h2>
          <p>Manage your placement, follow your progress and stay connected with the LEAP office.</p>
        </div>
        <p class="login-hero-footer">Limkokwing University · Sierra Leone</p>
      </section>
      <div class="login-card-wrap">
        ${logo()}
        <section class="login-card" aria-labelledby="login-title">
          <div class="eyebrow">Student and LEAP office access</div>
          <h1 id="login-title">Sign in to Digital LEAP</h1>
          <p>Use your university account to open the student or LEAP office portal.</p>
          <form id="login-form" novalidate>
            <div class="field">
              <label for="email">Email address</label>
              <input id="email" name="email" type="email" autocomplete="email" required>
            </div>
            <div class="field">
              <label for="password">Password</label>
              <input id="password" name="password" type="password" autocomplete="current-password" required>
            </div>
            <div id="auth-error" class="notice warning" role="alert" hidden></div>
            <button class="btn primary" type="submit">Sign in</button>
            <button class="btn" id="forgot-password" type="button">Forgot password</button>
          </form>
          <p><a class="text-link" href="#register" id="show-register">Register a student account</a></p>
        </section>
      </div>
    </main>`;
}

function showMessage(message) {
  const box = document.getElementById("auth-error");
  box.hidden = false;
  box.textContent = message;
}

function showError(error) {
  showMessage(friendlyAuthError(error));
}

async function redirectForSession(session) {
  if (!session) return;
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", session.user.id)
    .maybeSingle();
  if (error) {
    showError(error);
    return;
  }
  if (!profile) {
    showMessage("No Digital LEAP profile is linked to this account. Contact the LEAP office.");
    return;
  }
  const destinations = {
    student: "dashboard",
    admin: "admin",
    coordinator: "admin",
    supervisor: "admin"
  };
  const destination = destinations[profile.role];
  if (!destination) {
    showMessage("This account has an unsupported role. Contact the LEAP office.");
    return;
  }
  location.replace(destination);
}

render();

document.getElementById("login-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!supabase) {
    showError({ message: "Missing Supabase configuration" });
    return;
  }
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;
  if (!email || !password) {
    showError({ message: "Please enter email and password." });
    return;
  }
  const submit = event.currentTarget.querySelector('[type="submit"]');
  submit.disabled = true;
  submit.textContent = "Signing in...";
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    submit.disabled = false;
    submit.textContent = "Sign in";
    showError(error);
    return;
  }
  await redirectForSession(data.session);
});

document.getElementById("forgot-password").addEventListener("click", async () => {
  if (!supabase) return showError({ message: "Missing Supabase configuration" });
  const email = document.getElementById("email").value.trim();
  if (!email) return showError({ message: "Enter your email address first." });
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${location.origin}/login.html`
  });
  const box = document.getElementById("auth-error");
  box.hidden = false;
  box.className = "notice success";
  box.textContent = error ? friendlyAuthError(error) : "Password reset instructions have been sent.";
});

document.getElementById("show-register").addEventListener("click", (event) => {
  event.preventDefault();
  document.querySelector(".login-card").innerHTML = `
    <div class="eyebrow">Student account</div>
    <h1 id="login-title">Create your Digital LEAP account</h1>
    <form id="register-form" novalidate>
      <div class="field"><label for="full-name">Full name</label><input id="full-name" autocomplete="name" required></div>
      <div class="field"><label for="email">University email</label><input id="email" type="email" autocomplete="email" required></div>
      <div class="field"><label for="password">Password</label><input id="password" type="password" autocomplete="new-password" minlength="8" required></div>
      <div id="auth-error" class="notice warning" role="alert" hidden></div>
      <button class="btn primary" type="submit">Create account</button>
      <a class="btn" href="login.html">Back to sign in</a>
    </form>`;
  document.getElementById("register-form").addEventListener("submit", async (submitEvent) => {
    submitEvent.preventDefault();
    if (!supabase) return showError({ message: "Missing Supabase configuration" });
    const fullName = document.getElementById("full-name").value.trim();
    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;
    if (!fullName || !email || password.length < 8) {
      return showError({ message: "Enter your name, email and a password of at least 8 characters." });
    }
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName } }
    });
    if (error) return showError(error);
    const box = document.getElementById("auth-error");
    box.hidden = false;
    box.className = "notice success";
    box.textContent = "Account created. Confirm your email, then sign in.";
  });
});

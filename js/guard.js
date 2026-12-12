import { supabase } from "./supabaseClient.js";

const route = location.pathname.split("/").filter(Boolean).pop() || "index";
const page = route.replace(/\.html$/i, "");

function showAuthError(message) {
  if (window.digitalLeapShowAuthError) {
    window.digitalLeapShowAuthError(message);
    return;
  }
  const root = document.getElementById("admin-app") || document.getElementById("app");
  if (!root) return;
  const notice = document.createElement("div");
  notice.className = "notice warning";
  notice.setAttribute("role", "alert");
  notice.textContent = message;
  root.replaceChildren(notice);
  root.hidden = false;
}

function loadClassicScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.async = false;
    script.addEventListener("load", resolve, { once: true });
    script.addEventListener("error", () => reject(new Error(`Could not load ${src}.`)), { once: true });
    document.body.append(script);
  });
}

async function loadAdminWorkspace() {
  try {
    await loadClassicScript("./js/storage.js");
    await loadClassicScript("./js/admin.js");
    document.getElementById("admin-app").hidden = false;
  } catch (error) {
    console.error("[Digital LEAP] Failed to load the authorized admin workspace.", error);
    showAuthError("The administration workspace could not be loaded. Please try again.");
    throw error;
  }
}

function redirectForRole(role) {
  if (role === "student") return "dashboard.html";
  if (role === "supervisor") return "placement-search.html";
  return "admin.html";
}

export async function requireSession(requiredRoles = []) {
  if (!supabase) {
    const error = new Error("Supabase is not configured.");
    console.error("[Digital LEAP] Cannot verify the authenticated role.", error);
    showAuthError("Digital LEAP could not verify your account. Please try again later.");
    return { configured: false, session: null, profile: null };
  }

  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) {
    console.error("[Digital LEAP] Failed to resolve the Supabase session.", sessionError);
    showAuthError("Your sign-in could not be verified. Please refresh or sign in again.");
    throw sessionError;
  }
  const session = sessionData.session;
  if (!session) {
    location.replace("login.html");
    return { configured: true, session: null, profile: null };
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, full_name, profile_picture_url")
    .eq("id", session.user.id)
    .maybeSingle();
  if (profileError) {
    console.error("[Digital LEAP] Failed to fetch the authenticated user's profile role.", profileError);
    showAuthError("We could not load your account role. Please try again.");
    throw profileError;
  }
  if (!profile) {
    console.error("[Digital LEAP] The authenticated account has no Digital LEAP profile.");
    const { error } = await supabase.auth.signOut();
    if (error) console.error("[Digital LEAP] Failed to clear a session without a profile.", error);
    location.replace("login.html");
    return { configured: true, session: null, profile: null };
  }
  if (window.digitalLeapCurrentProfile?.role !== profile.role) {
    console.info("[Digital LEAP] Authenticated profile role:", profile.role);
  }
  window.digitalLeapCurrentProfile = {
    role: profile.role,
    full_name: profile.full_name,
    profile_picture_url: profile.profile_picture_url
  };

  if (requiredRoles.length && !requiredRoles.includes(profile.role)) {
    location.replace(redirectForRole(profile.role));
    return { configured: true, session: null, profile: null };
  }

  if (page === "admin") {
    await loadAdminWorkspace();
  } else {
    window.digitalLeapApplyRoleLayout?.(profile);
  }
  return { configured: true, session, profile };
}

export async function logout() {
  if (supabase) {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  }
  location.replace("login.html");
}

window.digitalLeapSignOut = logout;

const pageRoles = {
    admin: ["admin", "coordinator"],
    students: ["admin", "coordinator"],
    organizations: ["admin", "coordinator"],
    supervisors: ["admin", "coordinator", "supervisor"],
    placement: ["student"],
    "placement-management": ["admin", "coordinator"],
    applications: ["student", "admin", "coordinator"],
    "change-requests": ["admin", "coordinator"],
    settings: ["admin", "coordinator"],
    "live-tracking": ["admin", "coordinator"],
    "placement-search": ["student", "admin", "coordinator", "supervisor"],
    "placement-details": ["student", "admin", "coordinator", "supervisor"]
};

export const authReady = page === "login" || page === "404"
  ? Promise.resolve({ configured: true, session: null, profile: null })
  : requireSession(pageRoles[page] || ["student"]);

window.digitalLeapAuthReady = authReady;
authReady.catch(error => {
  console.error("[Digital LEAP] Route authorization failed.", error);
});

import { supabase } from "./supabaseClient.js";

export async function requireSession(requiredRoles = []) {
  if (!supabase) return { configured: false, session: null, profile: null };
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) {
    location.replace("login.html");
    return { configured: true, session: null, profile: null };
  }
  const { data: profile } = await supabase
    .from("profiles")
    .select("role, full_name")
    .eq("id", session.user.id)
    .maybeSingle();
  if (!profile) {
    await supabase.auth.signOut();
    location.replace("login.html");
    return { configured: true, session: null, profile: null };
  }
  if (requiredRoles.length && !requiredRoles.includes(profile.role)) {
    location.replace(profile.role === "student" ? "dashboard.html" : "admin.html");
  }
  return { configured: true, session, profile };
}

export async function logout() {
  if (supabase) await supabase.auth.signOut();
  location.replace("login.html");
}

window.digitalLeapSignOut = logout;

const page = location.pathname.split("/").pop() || "index.html";
if (page !== "login.html" && page !== "404.html") {
  const pageRoles = {
    "admin.html": ["admin", "coordinator", "supervisor"],
    "organizations.html": ["admin", "coordinator"],
    "supervisors.html": ["admin", "coordinator", "supervisor"]
  };
  requireSession(pageRoles[page] || ["student", "admin", "coordinator"]);
}

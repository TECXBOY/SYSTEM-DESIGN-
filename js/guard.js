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

const route = location.pathname.split("/").filter(Boolean).pop() || "index";
const page = route.replace(/\.html$/i, "");
if (page !== "login" && page !== "404") {
  const pageRoles = {
    admin: ["admin", "coordinator", "supervisor"],
    organizations: ["admin", "coordinator"],
    supervisors: ["admin", "coordinator", "supervisor"],
    placement: ["student"],
    "placement-management": ["admin", "coordinator"],
    "placement-search": ["admin", "coordinator", "supervisor"],
    "placement-details": ["student", "admin", "coordinator", "supervisor"]
  };
  requireSession(pageRoles[page] || ["student", "admin", "coordinator"]);
}

import { supabase } from "./supabaseClient.js";
import { requireSession } from "./guard.js";

const root = document.getElementById("student-account-root");
const view = new URLSearchParams(location.search).get("view");
const esc = value => String(value ?? "").replace(/[&<>"']/g, character => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
})[character]);

function notice(message) {
  return `<div class="notice warning" role="alert">${esc(message)}</div>`;
}

function initials(name) {
  return String(name || "Student").split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join("").toUpperCase();
}

function statusLabel(status) {
  return ({
    draft: "Draft",
    submitted: "Submitted for review",
    approved: "Approved",
    returned: "Returned for changes"
  })[status] || "Not placed";
}

function detail(label, value) {
  return `<div class="detail-item"><small>${esc(label)}</small><strong>${esc(value || "Not provided")}</strong></div>`;
}

function updateIdentity(profile, email) {
  const name = profile.full_name || email || "Student";
  document.querySelectorAll(".side-user strong,.top-profile-name").forEach(node => { node.textContent = name; });
  document.querySelectorAll(".side-user .avatar,.top-profile .avatar").forEach(node => { node.textContent = initials(name); });
}

function profileView(profile, email) {
  return `<div class="page-heading"><div><div class="eyebrow">Internship management</div><h1>My profile</h1><p>Your account information saved in Digital LEAP.</p></div></div>
    <section class="panel"><div class="panel-header"><h2>Student details</h2></div>
      <div class="detail-block"><div class="detail-grid">
        ${detail("Full name", profile.full_name)}
        ${detail("Email", email)}
        ${detail("Student number", profile.student_number)}
        ${detail("Phone", profile.phone)}
        ${detail("Programme", profile.programme)}
        ${detail("Faculty", profile.faculty)}
        ${detail("Year", profile.year)}
        ${detail("Semester", profile.semester)}
      </div></div>
    </section>`;
}

function dashboardView(profile, placement, organization, visits, assessments, feedback) {
  const name = profile.full_name?.trim().split(/\s+/)[0] || "Student";
  const status = placement?.status || "";
  const label = statusLabel(status);
  const stage = status === "approved" ? (placement.start_date && placement.start_date <= new Date().toISOString().slice(0, 10) ? 4 : 3)
    : status === "submitted" ? 2 : status ? 1 : 0;
  const progress = stage / 4 * 100;
  const stages = [
    ["Placement details", "Add your host, role and internship dates."],
    ["LEAP review", "The LEAP office reviews your submitted details."],
    ["Workplace preparation", "Confirm your workplace and first-day arrangements."],
    ["Internship", "Begin your workplace learning experience."]
  ];
  const nextStep = status === "submitted" ? "Your placement is with the LEAP office"
    : status === "approved" ? "Prepare for your internship"
      : status === "returned" ? "Update your placement details"
        : "Complete your placement details";
  const message = status === "submitted" ? "You can check the submitted information while it is being reviewed."
    : status === "approved" ? "Review your workplace details before your internship begins."
      : status === "returned" ? "Review the LEAP office feedback and update your placement."
        : "Add your workplace, role and dates so the LEAP office can review your placement.";
  const activity = placement
    ? `<li class="student-activity"><span class="student-activity-dot" aria-hidden="true"></span><div><strong>Placement status: ${esc(label)}</strong><small>${esc(new Date(placement.updated_at).toLocaleDateString("en-GB"))}</small></div></li>`
    : '<li class="student-activity-empty">There is no placement activity yet.</li>';
  return `<div class="page-heading"><div><div class="eyebrow">Internship management</div><h1>Student dashboard</h1><p>Your internship at a glance.</p></div></div>
    <section class="welcome student-welcome"><div><span class="welcome-kicker">YOUR INTERNSHIP JOURNEY</span><h2>Welcome, ${esc(name)}.</h2><p>Follow your placement progress and take the next step toward your internship.</p></div>
      <a class="btn primary" href="placement.html">${status === "approved" ? "View placement" : "Continue placement"}</a>
    </section>
    <section class="panel student-journey" aria-labelledby="journey-title">
      <div class="panel-header journey-header"><div><h2 id="journey-title">Your placement journey</h2><p class="panel-subtitle">${stage ? `You are at ${stages[stage - 1][0].toLowerCase()}.` : "Add your placement details to get started."}</p></div><span class="badge ${status === "returned" ? "returned-for-changes" : esc(status)}">${esc(label)}</span></div>
      <div class="journey-layout"><div class="journey-arc" role="img" aria-label="${stage ? `Step ${stage} of ${stages.length}` : "Placement not started"}">
          <svg viewBox="0 0 360 220" aria-hidden="true"><path class="journey-track" pathLength="100" d="M30 180 A150 150 0 0 1 330 180"></path><path class="journey-progress" pathLength="100" stroke-dasharray="${progress} 100" d="M30 180 A150 150 0 0 1 330 180"></path></svg>
          <div class="journey-center"><strong>${stage}<span> / ${stages.length}</span></strong><small>Journey stage</small></div>
        </div>
        <ol class="journey-steps">${stages.map(([title,description],index) => `<li class="journey-step ${index + 1 < stage ? "complete" : index + 1 === stage ? "current" : "upcoming"}"><span class="journey-step-indicator">${index + 1}</span><span><strong>${esc(title)}</strong><small>${esc(description)}</small></span></li>`).join("")}</ol>
      </div>
    </section>
    <div class="section-head"><div><h2>At a glance</h2><p>Your placement records in Supabase</p></div></div>
    <div class="stats student-stats">
      <div class="stat"><strong>${esc(label)}</strong><p>Placement status</p></div>
      <div class="stat"><strong>${esc(organization?.name || "Not assigned")}</strong><p>Workplace host</p></div>
      <div class="stat"><strong>${visits}</strong><p>Workplace visits</p></div>
      <div class="stat"><strong>${assessments}</strong><p>Assessments</p></div>
    </div>
    <div class="dashboard-grid student-dashboard-grid">
      <section class="panel"><div class="panel-header"><div><h2>Next step</h2><p class="panel-subtitle">A recommended action for your placement.</p></div></div><div class="panel-body"><div class="next-step-card"><span>Recommended action</span><h3>${esc(nextStep)}</h3><p>${esc(message)}</p><a class="btn primary" href="placement.html">Open placement</a></div></div></section>
      <section class="panel"><div class="panel-header"><div><h2>Feedback &amp; support</h2><p class="panel-subtitle">Feedback recorded for your placement</p></div></div><div class="panel-body"><p class="feedback-copy">${esc(feedback || "No feedback has been shared yet.")}</p><a class="support-link" href="mailto:leap@limkokwing.edu.sl">Contact the LEAP office</a></div></section>
    </div>
    <section class="panel student-activity-panel"><div class="panel-header"><div><h2>Recent activity</h2><p class="panel-subtitle">Updates from your Supabase placement record</p></div><a class="text-link" href="placement.html">View placement</a></div><ol class="student-activity-list">${activity}</ol></section>`;
}

async function load() {
  if (!supabase) throw new Error("Supabase is not configured for this deployment.");
  const auth = await requireSession(["student"]);
  if (!auth.session || !auth.profile) throw new Error("Sign in with a student account to view this page.");

  const { data: profile, error: profileError } = await supabase.from("profiles")
    .select("full_name,student_number,phone,programme,faculty,year,semester")
    .eq("id", auth.session.user.id)
    .single();
  if (profileError) throw profileError;
  updateIdentity(profile, auth.session.user.email);

  if (view === "profile") {
    root.innerHTML = profileView(profile, auth.session.user.email);
    return;
  }

  const { data: placements, error: placementError } = await supabase.from("placements")
    .select("id,organization_id,status,start_date,updated_at")
    .eq("student_id", auth.session.user.id)
    .order("created_at", { ascending: false });
  if (placementError) throw placementError;
  const placement = placements?.[0] || null;

  let organization = null;
  let visits = 0;
  let assessments = 0;
  let feedback = "";
  if (placement) {
    const [organizationResult, visitResult, assessmentResult, feedbackResult] = await Promise.all([
      supabase.from("organizations").select("name").eq("id", placement.organization_id).maybeSingle(),
      supabase.from("workplace_visits").select("id", { count: "exact", head: true }).eq("placement_id", placement.id),
      supabase.from("assessments").select("id", { count: "exact", head: true }).eq("placement_id", placement.id),
      supabase.from("placement_feedback").select("comment").eq("placement_id", placement.id).order("created_at", { ascending: false }).limit(1).maybeSingle()
    ]);
    if (organizationResult.error) throw organizationResult.error;
    if (visitResult.error) throw visitResult.error;
    if (assessmentResult.error) throw assessmentResult.error;
    if (feedbackResult.error) throw feedbackResult.error;
    organization = organizationResult.data;
    visits = visitResult.count || 0;
    assessments = assessmentResult.count || 0;
    feedback = feedbackResult.data?.comment || "";
  }
  root.innerHTML = dashboardView(profile, placement, organization, visits, assessments, feedback);
}

if (root) {
  load().catch(error => {
    root.innerHTML = notice(error.message || "Your student records could not be loaded.");
  });
}

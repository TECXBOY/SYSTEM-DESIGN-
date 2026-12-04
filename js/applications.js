import { supabase } from "./supabaseClient.js";
import { requireSession } from "./guard.js";

const root = document.getElementById("application-workflow-root");
const esc = value => String(value ?? "").replace(/[&<>"']/g, character => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
})[character]);
const labels = {
  draft: "Draft",
  submitted: "Submitted",
  under_review: "Under review",
  shortlisted: "Shortlisted",
  placed: "Placed",
  rejected: "Rejected",
  withdrawn: "Withdrawn"
};
let session;
let profile;
let organizations = [];
let supervisors = [];
let applications = [];
let history = [];

function heading(title, description) {
  return `<div class="page-heading"><div><div class="eyebrow">Internship management</div><h1>${title}</h1><p>${description}</p></div></div>`;
}

function notice(message, kind = "warning") {
  return `<div class="notice ${kind}" role="${kind === "warning" ? "alert" : "status"}">${esc(message)}</div>`;
}

function statusBadge(status) {
  return `<span class="badge ${esc(status)}">${esc(labels[status] || status)}</span>`;
}

function historyList(applicationId) {
  const rows = history.filter(item => item.application_id === applicationId);
  if (!rows.length) return `<p class="panel-subtitle">No status changes recorded yet.</p>`;
  return `<ol class="application-history">${rows.map(item => `
    <li><strong>${esc(labels[item.new_status] || item.new_status)}</strong>
      <time datetime="${esc(item.created_at)}">${new Date(item.created_at).toLocaleString()}</time>
      ${item.reason ? `<p>${esc(item.reason)}</p>` : ""}
    </li>`).join("")}</ol>`;
}

function draftForm(application) {
  const sectors = ["Agriculture", "Banking and Finance", "Business", "Creative Arts", "Education", "Engineering", "Government", "Healthcare", "ICT", "NGO", "Telecommunications", "Other"];
  return `<section class="panel application-form-panel">
    <div class="panel-header"><div><h2>${application ? "Continue your draft" : "Start an application"}</h2>
      <p class="panel-subtitle">Sector, district, and motivation are required to submit. A CV link is optional.</p></div></div>
    <form id="application-form" class="panel-body" novalidate>
      <input type="hidden" name="id" value="${esc(application?.id || "")}">
      <div class="form-grid">
        <div><label for="application-sector">Preferred sector (required)</label>
          <select id="application-sector" name="preferred_sector" required>
            <option value="">Select a sector</option>
            ${sectors.map(sector => `<option value="${esc(sector)}" ${application?.preferred_sector === sector ? "selected" : ""}>${esc(sector)}</option>`).join("")}
          </select>
        </div>
        <div><label for="application-district">Preferred district (required)</label>
          <input id="application-district" name="preferred_district" value="${esc(application?.preferred_district || "")}" maxlength="100" required>
        </div>
        <div class="full"><label for="application-organization">Target organisation (optional)</label>
          <select id="application-organization" name="preferred_organization_id">
            <option value="">No preference</option>
            ${organizations.map(org => `<option value="${esc(org.id)}" ${application?.preferred_organization_id === org.id ? "selected" : ""}>${esc(org.name)} · ${esc(org.sector)}</option>`).join("")}
          </select>
        </div>
        <div class="full"><label for="application-motivation">Motivation (required)</label>
          <textarea id="application-motivation" name="motivation" rows="5" maxlength="5000" required>${esc(application?.motivation || "")}</textarea>
        </div>
        <div class="full"><label for="application-cv">CV link (optional, HTTPS)</label>
          <input id="application-cv" name="cv_url" type="url" pattern="https://.*" value="${esc(application?.cv_url || "")}" placeholder="https://…">
        </div>
      </div>
      <div id="application-feedback" aria-live="polite"></div>
      <div class="form-actions">
        <button class="btn" type="submit" name="action" value="draft">Save draft</button>
        <button class="btn primary" type="submit" name="action" value="submit">Submit application</button>
      </div>
    </form>
  </section>`;
}

function studentView() {
  const draft = applications.find(application => application.status === "draft");
  const others = applications.filter(application => application.id !== draft?.id);
  return `${heading("Internship applications", "Apply for an internship and follow each review decision.")}
    ${draftForm(draft)}
    <section class="panel" style="margin-top:20px">
      <div class="panel-header"><div><h2>Your applications</h2><p class="panel-subtitle">Status changes and reviewer feedback are recorded below.</p></div></div>
      ${others.length ? `<div class="application-list">${others.map(application => `
        <article class="application-card">
          <div class="application-card-heading"><div><h3>${esc(application.preferred_sector)}</h3>
            <p>${esc(application.preferred_district)}${application.preferred_organization_id ? ` · ${esc(organizations.find(org => org.id === application.preferred_organization_id)?.name || "Target organisation")}` : ""}</p>
          </div>${statusBadge(application.status)}</div>
          <p>${esc(application.motivation)}</p>
          ${application.review_reason ? notice(application.review_reason, "warning") : ""}
          ${application.placement_id ? `<p><a class="text-link" href="placement-details.html?id=${encodeURIComponent(application.placement_id)}">View placement</a></p>` : ""}
          <h4>Status history</h4>${historyList(application.id)}
          ${["submitted", "under_review", "shortlisted"].includes(application.status) ? `<button class="btn" type="button" data-withdraw="${esc(application.id)}">Withdraw application</button>` : ""}
        </article>`).join("")}</div>` : `<div class="empty">No submitted applications yet. Save a draft or submit the form above to begin.</div>`}
    </section>`;
}

function coordinatorView() {
  return `${heading("Internship applications", "Review student applications, record decisions, and convert shortlisted candidates into placements.")}
    <div id="application-feedback" aria-live="polite"></div>
    <section class="panel">
      <div class="panel-header"><div><h2>Applications</h2><p class="panel-subtitle">${applications.length} record${applications.length === 1 ? "" : "s"}</p></div></div>
      ${applications.length ? `<div class="application-list">${applications.map(application => `
        <article class="application-card">
          <div class="application-card-heading"><div><h3>${esc(application.preferred_sector)} · ${esc(application.preferred_district)}</h3>
            <p>${esc(application.profiles?.full_name || "Student")}${application.preferred_organization_id ? ` · ${esc(organizations.find(org => org.id === application.preferred_organization_id)?.name || "Target organisation")}` : ""}</p>
          </div>${statusBadge(application.status)}</div>
          <p>${esc(application.motivation)}</p>
          ${application.cv_url ? `<p><a class="text-link" href="${esc(application.cv_url)}" target="_blank" rel="noopener noreferrer">Open CV link</a></p>` : ""}
          <button class="btn primary" type="button" data-review="${esc(application.id)}">Review application</button>
        </article>`).join("")}</div>` : `<div class="empty">No applications have been submitted for review.</div>`}
    </section>
    <dialog id="application-drawer" class="application-drawer" aria-labelledby="application-drawer-title"></dialog>`;
}

function updateCoordinatorShell() {
  const roleNames = { admin: "Administrator", coordinator: "LEAP coordinator" };
  const nav = document.querySelector(".sidebar .nav");
  if (nav) {
    nav.setAttribute("aria-label", "Administration navigation");
    nav.innerHTML = `<div class="nav-group"><div class="nav-group-label">LEAP office</div>
      <a href="admin.html"><span class="nav-icon">⌂</span><span class="nav-label">Dashboard</span></a>
      <a href="applications.html" class="active" aria-current="page"><span class="nav-icon">▤</span><span class="nav-label">Applications</span></a>
      <a href="placement-search.html"><span class="nav-icon">⌕</span><span class="nav-label">Placements</span></a>
      <a href="live-tracking.html"><span class="nav-icon">⌖</span><span class="nav-label">Live Tracking</span></a>
      <a href="organizations.html"><span class="nav-icon">▧</span><span class="nav-label">Organisations</span></a>
      <a href="supervisors.html"><span class="nav-icon">♙</span><span class="nav-label">Supervisors</span></a>
    </div>`;
  }
  document.querySelectorAll(".side-user strong").forEach(node => { node.textContent = profile.full_name || "LEAP office"; });
  document.querySelectorAll(".side-user small").forEach(node => { node.textContent = roleNames[profile.role] || profile.role; });
  document.querySelectorAll(".top-profile-name").forEach(node => { node.textContent = profile.full_name || "LEAP office"; });
  const breadcrumb = document.querySelector(".breadcrumbs");
  if (breadcrumb) breadcrumb.textContent = "Administration";
}

async function load() {
  if (!supabase) throw new Error("Supabase is not configured for this deployment.");
  root.innerHTML = `<div class="empty" role="status">Loading applications…</div>`;
  const [organizationResult, applicationResult] = await Promise.all([
    supabase.from("organizations").select("id,name,sector").eq("is_active", true).order("name"),
    (() => {
      let query = supabase.from("internship_applications").select("*,profiles!internship_applications_student_id_fkey(full_name)").order("created_at", { ascending: false });
      if (profile.role === "student") query = query.eq("student_id", session.user.id);
      return query;
    })()
  ]);
  if (organizationResult.error) throw organizationResult.error;
  if (applicationResult.error) throw applicationResult.error;
  organizations = organizationResult.data || [];
  applications = applicationResult.data || [];

  if (profile.role !== "student") {
    const supervisorResult = await supabase.from("supervisors").select("id,name,organization_id").eq("is_active", true).order("name");
    if (supervisorResult.error) throw supervisorResult.error;
    supervisors = supervisorResult.data || [];
  }

  const ids = applications.map(application => application.id);
  if (ids.length) {
    const historyResult = await supabase.from("application_status_history")
      .select("application_id,old_status,new_status,reason,created_at")
      .in("application_id", ids)
      .order("created_at", { ascending: false });
    if (historyResult.error) throw historyResult.error;
    history = historyResult.data || [];
  } else {
    history = [];
  }

  if (profile.role === "student") {
    root.innerHTML = studentView();
  } else if (["admin", "coordinator"].includes(profile.role)) {
    updateCoordinatorShell();
    root.innerHTML = coordinatorView();
  } else {
    root.innerHTML = notice("Your account role cannot access application workflows.");
  }
}

function showError(error) {
  const feedback = document.getElementById("application-feedback");
  if (feedback) {
    feedback.innerHTML = notice(error.message || "The application could not be saved. Try again.");
    return;
  }
  root.innerHTML = `${heading("Applications", "We could not load applications.")}${notice(error.message || "Try reloading the page.")}`;
}

async function saveApplication(form, action) {
  if (!form.reportValidity()) return;
  const data = new FormData(form);
  const id = String(data.get("id") || "");
  const status = action === "submit" ? "submitted" : "draft";
  const changes = {
    preferred_sector: String(data.get("preferred_sector")).trim(),
    preferred_district: String(data.get("preferred_district")).trim(),
    preferred_organization_id: String(data.get("preferred_organization_id") || "") || null,
    motivation: String(data.get("motivation")).trim(),
    cv_url: String(data.get("cv_url") || "").trim() || null
  };
  if (changes.cv_url && !changes.cv_url.startsWith("https://")) {
    throw new Error("CV links must use HTTPS.");
  }
  const submitter = form.querySelector(`[name="action"][value="${action}"]`);
  submitter.disabled = true;
  try {
    if (id) {
      const result = await supabase.from("internship_applications")
        .update({ ...changes, status })
        .eq("id", id)
        .eq("student_id", session.user.id)
        .select("id")
        .maybeSingle();
      if (result.error) throw result.error;
      if (!result.data) throw new Error("The draft could not be updated. Reload and try again.");
    } else {
      const result = await supabase.from("internship_applications")
        .insert({ ...changes, status: "draft", student_id: session.user.id })
        .select("id")
        .single();
      if (result.error) throw result.error;
      if (action === "submit") {
        const submission = await supabase.from("internship_applications")
          .update({ status: "submitted" })
          .eq("id", result.data.id)
          .eq("student_id", session.user.id)
          .select("id")
          .maybeSingle();
        if (submission.error) throw submission.error;
        if (!submission.data) throw new Error("The draft was saved but could not be submitted. Reload and try again.");
      }
    }
    await load();
  } catch (error) {
    submitter.disabled = false;
    throw error;
  }
}

async function changeStatus(id, status, reason = null) {
  const result = await supabase.from("internship_applications")
    .update({ status, review_reason: reason })
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (result.error) throw result.error;
  if (!result.data) throw new Error("This application could not be updated. It may have changed since you opened it.");
  await load();
}

function reviewDrawer(application) {
  const drawer = document.getElementById("application-drawer");
  const organizationOptions = organizations.map(org => `<option value="${esc(org.id)}" ${org.id === application.preferred_organization_id ? "selected" : ""}>${esc(org.name)}</option>`).join("");
  const supervisorsForOrg = supervisors.filter(item => item.organization_id === application.preferred_organization_id);
  drawer.innerHTML = `<div class="application-drawer-head"><div><div class="eyebrow">Application review</div><h2 id="application-drawer-title">${esc(application.profiles?.full_name || "Student")}</h2></div>
      <button class="icon-button" type="button" data-close-drawer aria-label="Close review">×</button></div>
    <div class="application-drawer-body">
      <p>${esc(application.preferred_sector)} · ${esc(application.preferred_district)}</p>
      ${statusBadge(application.status)}
      <h3>Motivation</h3><p>${esc(application.motivation)}</p>
      ${application.cv_url ? `<p><a href="${esc(application.cv_url)}" target="_blank" rel="noopener noreferrer">Open CV link</a></p>` : ""}
      ${application.review_reason ? notice(application.review_reason) : ""}
      <h3>Status history</h3>${historyList(application.id)}
      ${application.status === "submitted" ? `<button class="btn primary" type="button" data-begin-review="${esc(application.id)}">Begin review</button>` : ""}
      ${application.status === "under_review" ? `<div class="form-actions"><button class="btn primary" type="button" data-shortlist="${esc(application.id)}">Shortlist</button>
        <button class="btn danger" type="button" data-reject="${esc(application.id)}">Reject</button></div>
        <label for="application-rejection-reason">Reason if rejecting</label><textarea id="application-rejection-reason" rows="3" maxlength="1000"></textarea>` : ""}
      ${application.status === "shortlisted" ? `<h3>Convert to placement</h3>
        <form id="placement-conversion-form" data-id="${esc(application.id)}" novalidate>
          <div class="form-grid">
            <div class="full"><label for="conversion-organization">Organisation</label><select id="conversion-organization" name="organization_id" required><option value="">Select organisation</option>${organizationOptions}</select></div>
            <div class="full"><label for="conversion-supervisor">Supervisor</label><select id="conversion-supervisor" name="supervisor_id" required><option value="">Select supervisor</option>${supervisorsForOrg.map(item => `<option value="${esc(item.id)}">${esc(item.name)}</option>`).join("")}</select></div>
            <div><label for="conversion-title">Job title</label><input id="conversion-title" name="job_title" required></div>
            <div><label for="conversion-department">Department</label><input id="conversion-department" name="department" required></div>
            <div class="full"><label for="conversion-duties">Responsibilities</label><textarea id="conversion-duties" name="what_i_do" required></textarea></div>
            <div><label for="conversion-district">District</label><input id="conversion-district" name="district" value="${esc(application.preferred_district)}" required></div>
            <div><label for="conversion-street">Street / area</label><input id="conversion-street" name="street_area" required></div>
            <div class="full"><label for="conversion-landmark">Landmark</label><input id="conversion-landmark" name="landmark"></div>
            <div><label for="conversion-start">Start date</label><input id="conversion-start" name="start_date" type="date" required></div>
            <div><label for="conversion-end">Expected end date</label><input id="conversion-end" name="expected_end_date" type="date" required></div>
          </div>
          <button class="btn primary" type="submit">Create placement</button>
        </form>
        <div class="form-actions"><button class="btn danger" type="button" data-reject="${esc(application.id)}">Reject</button></div>
        <label for="application-rejection-reason">Reason if rejecting</label><textarea id="application-rejection-reason" rows="3" maxlength="1000"></textarea>` : ""}
    </div>`;
  drawer.showModal();
}

root?.addEventListener("submit", async event => {
  const form = event.target;
  if (form.id === "application-form") {
    event.preventDefault();
    try {
      await saveApplication(form, event.submitter?.value || "draft");
    } catch (error) {
      showError(error);
    }
  }
  if (form.id === "placement-conversion-form") {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const values = Object.fromEntries(new FormData(form));
    if (values.expected_end_date <= values.start_date) {
      showError(new Error("The expected end date must be after the start date."));
      return;
    }
    const button = form.querySelector('[type="submit"]');
    button.disabled = true;
    try {
      const { error } = await supabase.rpc("convert_application_to_placement", {
        p_application_id: form.dataset.id,
        p_organization_id: values.organization_id,
        p_supervisor_id: values.supervisor_id,
        p_job_title: values.job_title,
        p_department: values.department,
        p_what_i_do: values.what_i_do,
        p_district: values.district,
        p_street_area: values.street_area,
        p_start_date: values.start_date,
        p_expected_end_date: values.expected_end_date,
        p_landmark: values.landmark || null
      });
      if (error) throw error;
      await load();
    } catch (error) {
      button.disabled = false;
      showError(error);
    }
  }
});

root?.addEventListener("change", event => {
  if (event.target.id !== "conversion-organization") return;
  const select = document.getElementById("conversion-supervisor");
  const orgSupervisors = supervisors.filter(item => item.organization_id === event.target.value);
  select.innerHTML = `<option value="">Select supervisor</option>${orgSupervisors.map(item => `<option value="${esc(item.id)}">${esc(item.name)}</option>`).join("")}`;
});

root?.addEventListener("click", async event => {
  const button = event.target.closest("button");
  if (!button) return;
  try {
    if (button.hasAttribute("data-withdraw")) {
      if (confirm("Withdraw this application? This cannot be undone.")) {
        await changeStatus(button.dataset.withdraw, "withdrawn");
      }
    }
    if (button.hasAttribute("data-review")) {
      const application = applications.find(item => item.id === button.dataset.review);
      if (application) reviewDrawer(application);
    }
    if (button.hasAttribute("data-close-drawer")) document.getElementById("application-drawer").close();
    if (button.hasAttribute("data-begin-review")) {
      await changeStatus(button.dataset.beginReview, "under_review");
    }
    if (button.hasAttribute("data-shortlist")) {
      await changeStatus(button.dataset.shortlist, "shortlisted");
    }
    if (button.hasAttribute("data-reject")) {
      const reason = document.getElementById("application-rejection-reason")?.value.trim();
      if (!reason) throw new Error("Add a rejection reason before rejecting this application.");
      await changeStatus(button.dataset.reject, "rejected", reason);
    }
  } catch (error) {
    showError(error);
  }
});

try {
  const auth = await requireSession(["student", "admin", "coordinator"]);
  session = auth.session;
  profile = auth.profile;
  if (!auth.configured) throw new Error("Supabase is not configured for this deployment.");
  if (!session || !profile) throw new Error("Sign in to view applications.");
  await load();
} catch (error) {
  if (root) showError(error);
}

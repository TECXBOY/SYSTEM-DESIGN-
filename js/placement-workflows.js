import { supabase } from "./supabaseClient.js";
import { authReady } from "./guard.js";

const root = document.getElementById("placement-workflow-root");
const route = (location.pathname.split("/").filter(Boolean).pop() || "index").replace(/\.html$/i, "");
const params = new URLSearchParams(location.search);
const esc = value => String(value ?? "").replace(/[&<>"']/g, character => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
})[character]);
const statusNames = { draft: "Draft", submitted: "Submitted", approved: "Approved", returned: "Returned for changes" };
let session;
let profile;
let placements = [];
let organizations = [];
let students = new Map();
let supervisors = new Map();

function notice(message, kind = "warning") {
  return `<div class="notice ${kind}" role="${kind === "warning" ? "alert" : "status"}">${esc(message)}</div>`;
}

function showPlacementError(error, form) {
  const diagnosticError = error?.supabaseError || error;
  const diagnosticFields = ["code", "message", "details", "hint"]
    .map(field => [field, diagnosticError?.[field] ? String(diagnosticError[field]) : "Not provided"]);
  console.error("[Digital LEAP] Placement workflow failed.", Object.fromEntries(diagnosticFields));
  const feedback = form?.querySelector("#placement-feedback");
  if (!feedback) {
    root.insertAdjacentHTML("afterbegin", notice(error?.message || "The placement could not be saved."));
    return;
  }
  const message = error?.draftSaved
    ? "Your placement details were saved but not submitted. Retry submission when ready."
    : error?.message || "The placement could not be saved.";
  feedback.innerHTML = `${notice(message)}
    ${error?.draftSaved ? `<button class="btn" type="button" data-retry-placement-submit>Retry submission</button>` : ""}
    <details class="supabase-error-details"><summary>Database error details</summary>
      <dl>${diagnosticFields.map(([field, value]) => `<dt>${esc(field)}</dt><dd>${esc(value)}</dd>`).join("")}</dl>
    </details>`;
}

function badge(status) {
  return `<span class="badge ${status === "returned" ? "returned-for-changes" : esc(status || "")}">${esc(statusNames[status] || "Not placed")}</span>`;
}

function date(value) {
  if (!value) return "Not provided";
  const parsed = new Date(`${value}T12:00:00`);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function updateShell() {
  const fullName = profile.full_name || session.user.email || "Student";
  document.querySelectorAll(".side-user strong,.top-profile-name").forEach(node => { node.textContent = fullName; });
  const initials = fullName.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join("").toUpperCase();
  document.querySelectorAll(".side-user .avatar,.top-profile .avatar").forEach(node => { node.textContent = initials; });
}

function placementForm(placement) {
  const orgOptions = organizations.map(org => `<option value="${esc(org.id)}" ${placement?.organization_id === org.id ? "selected" : ""}>${esc(org.name)} · ${esc(org.sector)}</option>`).join("");
  return `<section class="panel">
    <div class="panel-header"><div><h2>${placement ? "Update placement draft" : "Start a placement draft"}</h2><p class="panel-subtitle">Save a draft first, then submit it to the LEAP office for review.</p></div></div>
    <form class="panel-body" id="placement-workflow-form" data-id="${esc(placement?.id || "")}">
      <div class="form-grid">
        <div class="full"><label for="placement-organization">Host organisation</label><select id="placement-organization" name="organization_id" required><option value="">Select an organisation</option>${orgOptions}</select></div>
        <div><label for="placement-role">Job title</label><input id="placement-role" name="job_title" maxlength="200" value="${esc(placement?.job_title)}" required></div>
        <div><label for="placement-department">Department</label><input id="placement-department" name="department" maxlength="200" value="${esc(placement?.department)}" required></div>
        <div><label for="placement-district">District</label><input id="placement-district" name="district" maxlength="100" value="${esc(placement?.district)}" required></div>
        <div><label for="placement-area">Street / area</label><input id="placement-area" name="street_area" maxlength="300" value="${esc(placement?.street_area)}" required></div>
        <div><label for="placement-landmark">Landmark</label><input id="placement-landmark" name="landmark" maxlength="300" value="${esc(placement?.landmark)}"></div>
        <div><label for="placement-lat">Latitude (optional)</label><input id="placement-lat" name="gps_lat" type="number" min="-90" max="90" step="any" value="${esc(placement?.gps_lat)}"></div>
        <div><label for="placement-lng">Longitude (optional)</label><input id="placement-lng" name="gps_lng" type="number" min="-180" max="180" step="any" value="${esc(placement?.gps_lng)}"></div>
        <div><label for="placement-start">Start date</label><input id="placement-start" name="start_date" type="date" value="${esc(placement?.start_date)}" required></div>
        <div><label for="placement-end">Expected end date</label><input id="placement-end" name="expected_end_date" type="date" value="${esc(placement?.expected_end_date)}" required></div>
        <div class="full"><label for="placement-duties">Responsibilities</label><textarea id="placement-duties" name="what_i_do" rows="5" maxlength="5000" required>${esc(placement?.what_i_do)}</textarea></div>
      </div>
      <div id="placement-feedback" aria-live="polite"></div>
      <div class="form-actions"><button class="btn" type="submit" name="action" value="draft">Save draft</button><button class="btn primary" type="submit" name="action" value="submit">Submit for review</button></div>
    </form>
  </section>`;
}

function studentView() {
  const placement = placements[0];
  if (!placement) {
    if (!organizations.length) {
      return `<section class="panel"><div class="panel-body">${notice("No active host organisations are available for placement selection.")}<p>Submit an internship application or contact the LEAP office to arrange a host organisation before creating a placement.</p><a class="btn primary" href="applications.html">Go to applications</a></div></section>`;
    }
    return `${notice("You do not have a placement record in Supabase yet.", "success")}<p>Enter your host organisation and placement details to create a draft for the LEAP office.</p>${placementForm()}`;
  }
  const canEdit = ["draft", "returned"].includes(placement.status);
  const org = organizations.find(item => item.id === placement.organization_id);
  return `${notice(`Current status: ${statusNames[placement.status] || placement.status}.`, placement.status === "approved" ? "success" : "warning")}
    ${placement.review_comments ? notice(placement.review_comments) : ""}
    ${canEdit ? placementForm(placement) : ""}
    <section class="panel"><div class="panel-header"><div><h2>${esc(org?.name || "Host organisation")}</h2><p class="panel-subtitle">${esc(org?.sector || "")} · ${esc(placement.district)}</p></div>${badge(placement.status)}</div>
      <div class="detail-block"><div class="detail-grid">
        ${detail("Job title", placement.job_title)}${detail("Department", placement.department)}
        ${detail("Street / area", placement.street_area)}${detail("Landmark", placement.landmark)}
        ${detail("Start date", date(placement.start_date))}${detail("Expected end date", date(placement.expected_end_date))}
        ${detail("Responsibilities", placement.what_i_do)}
      </div></div>
    </section>`;
}

function studentSearchView() {
  const query = params.get("q")?.trim().toLowerCase() || "";
  const matches = organizations.filter(item =>
    `${item.name} ${item.sector} ${item.district}`.toLowerCase().includes(query)
  );
  return `<section class="panel">
    <div class="panel-header"><div><h2>Active host organisations</h2><p class="panel-subtitle">Explore hosts recorded by the LEAP office.</p></div></div>
    <div class="panel-body"><form id="placement-search-form" class="toolbar">
      <label class="sr-only" for="placement-search-query">Search host organisations</label>
      <input id="placement-search-query" name="q" type="search" value="${esc(params.get("q"))}" placeholder="Search organisation, sector, or district">
      <button class="btn primary" type="submit">Search</button>
    </form></div>
    ${matches.length ? `<div class="table-wrap"><table><thead><tr><th>Organisation</th><th>Sector</th><th>District</th></tr></thead><tbody>${matches.map(item => `<tr><td>${esc(item.name)}</td><td>${esc(item.sector)}</td><td>${esc(item.district)}</td></tr>`).join("")}</tbody></table></div>` : `<div class="panel-body"><p class="empty">${organizations.length ? "No host organisations match this search." : "No active host organisations are available yet. Contact the LEAP office or submit an application to discuss placement options."}</p><a class="btn primary" href="applications.html">Go to applications</a></div>`}
  </section>`;
}

function detail(label, value) {
  return `<div class="detail-item"><small>${esc(label)}</small><strong>${esc(value || "Not provided")}</strong></div>`;
}

function staffList() {
  const query = params.get("q")?.trim().toLowerCase() || "";
  const rows = placements.filter(item => {
    const org = organizations.find(entry => entry.id === item.organization_id);
    const student = students.get(item.student_id);
    return `${student?.full_name || ""} ${student?.student_number || ""} ${org?.name || ""} ${item.job_title || ""} ${item.status}`.toLowerCase().includes(query);
  });
  return `<section class="panel"><div class="panel-header workflow-list-header"><div><h2>Placement records</h2><p class="panel-subtitle">${rows.length} record${rows.length === 1 ? "" : "s"}</p></div>
      <form id="placement-search-form" class="toolbar"><input name="q" type="search" value="${esc(params.get("q"))}" placeholder="Search student, organisation, or role" aria-label="Search placements"><button class="btn" type="submit">Search</button></form>
    </div>
    ${rows.length ? `<div class="table-wrap"><table><thead><tr><th>Student</th><th>Organisation</th><th>Role</th><th>Start date</th><th>Status</th><th>Action</th></tr></thead><tbody>${rows.map(item => `<tr>
      <td>${esc(students.get(item.student_id)?.full_name || "Student")}<br><small>${esc(students.get(item.student_id)?.student_number || "")}</small></td>
      <td>${esc(organizations.find(org => org.id === item.organization_id)?.name || "Organisation")}</td>
      <td>${esc(item.job_title)}</td><td>${esc(date(item.start_date))}</td><td>${badge(item.status)}</td>
      <td><a class="text-link" href="placement-details.html?id=${encodeURIComponent(item.id)}">Review</a></td></tr>`).join("")}</tbody></table></div>` : `<div class="empty">No placement records match this search.</div>`}
  </section>`;
}

function detailView(placement) {
  if (!placement) return notice("This placement is unavailable or you do not have permission to view it.");
  const org = organizations.find(item => item.id === placement.organization_id);
  const person = students.get(placement.student_id);
  const assignedSupervisor = supervisors.get(placement.supervisor_id);
  const canReview = ["admin", "coordinator"].includes(profile.role) && placement.status === "submitted";
  return `${notice(`Current status: ${statusNames[placement.status] || placement.status}.`, placement.status === "approved" ? "success" : "warning")}
    <section class="panel"><div class="panel-header"><div><h2>${esc(person?.full_name || "Placement details")}</h2><p class="panel-subtitle">${esc(person?.student_number || "")}</p></div>${badge(placement.status)}</div>
      <div class="detail-block"><h2>Placement and host</h2><div class="detail-grid">
        ${detail("Organisation", org?.name)}${detail("Sector", org?.sector)}${detail("Job title", placement.job_title)}${detail("Department", placement.department)}
        ${detail("District", placement.district)}${detail("Street / area", placement.street_area)}${detail("Landmark", placement.landmark)}
        ${detail("Start date", date(placement.start_date))}${detail("Expected end date", date(placement.expected_end_date))}
        ${detail("Responsibilities", placement.what_i_do)}
        ${profile.role !== "student" ? detail("Workplace supervisor", assignedSupervisor?.name) : ""}
      </div></div>
      ${placement.review_comments ? notice(placement.review_comments) : ""}
      ${canReview ? `<form id="placement-review-form" data-id="${esc(placement.id)}"><label for="review-comments">Feedback if returning</label><textarea id="review-comments" name="review_comments" maxlength="2000"></textarea><div class="form-actions"><button class="btn danger" name="decision" value="returned">Return for changes</button><button class="btn primary" name="decision" value="approved">Approve placement</button></div></form>` : ""}
    </section>`;
}

async function load() {
  const auth = await authReady;
  if (!auth.configured || !auth.session || !auth.profile) throw new Error("Sign in to access placement records.");
  session = auth.session;
  profile = auth.profile;
  updateShell();

  if (route === "placement-search" && profile.role === "student") {
    const result = await supabase.from("organizations")
      .select("id,name,sector,district")
      .eq("is_active", true)
      .order("name");
    if (result.error) throw result.error;
    organizations = result.data || [];
    root.innerHTML = studentSearchView();
    return;
  }

  const placementSelect = "id,student_id,organization_id,supervisor_id,job_title,department,what_i_do,district,street_area,landmark,gps_lat,gps_lng,start_date,expected_end_date,status,review_comments,created_at,updated_at";
  let query = supabase.from("placements").select(placementSelect).order("created_at", { ascending: false });
  if (profile.role === "student") query = query.eq("student_id", session.user.id);
  let hasSupervisorRecord = true;
  if (profile.role === "supervisor") {
    const ownSupervisor = await supabase.from("supervisors").select("id").eq("email", session.user.email).maybeSingle();
    if (ownSupervisor.error) throw ownSupervisor.error;
    if (!ownSupervisor.data) {
      hasSupervisorRecord = false;
    } else {
      query = query.eq("supervisor_id", ownSupervisor.data.id);
    }
  }
  const placementResult = profile.role === "supervisor" && !hasSupervisorRecord
    ? { data: [], error: null }
    : await query;
  if (placementResult.error) throw placementResult.error;
  placements = placementResult.data || [];

  const organizationIds = [...new Set(placements.map(item => item.organization_id))];
  const studentIds = [...new Set(placements.map(item => item.student_id))];
  const supervisorIds = [...new Set(placements.map(item => item.supervisor_id).filter(Boolean))];
  const [organizationResult, studentResult, supervisorResult] = await Promise.all([
    organizationIds.length ? supabase.from("organizations").select("id,name,sector").in("id", organizationIds) : Promise.resolve({ data: [], error: null }),
    profile.role === "student" ? supabase.from("profiles").select("id,full_name,student_number").eq("id", session.user.id).maybeSingle().then(({ data, error }) => ({ data: data ? [data] : [], error })) : !studentIds.length ? Promise.resolve({ data: [], error: null }) : supabase.from("profiles").select("id,full_name,student_number").in("id", studentIds),
    profile.role === "student" || profile.role === "supervisor" || !supervisorIds.length ? Promise.resolve({ data: [], error: null }) : supabase.from("supervisors").select("id,name").in("id", supervisorIds)
  ]);
  if (organizationResult.error) throw organizationResult.error;
  if (studentResult.error) throw studentResult.error;
  if (supervisorResult.error) throw supervisorResult.error;
  organizations = organizationResult.data || [];
  students = new Map((studentResult.data || []).map(item => [item.id, item]));
  supervisors = new Map((supervisorResult.data || []).map(item => [item.id, item]));

  if (route === "placement") {
    const activeOrganizations = await supabase.from("organizations").select("id,name,sector").eq("is_active", true).order("name");
    if (activeOrganizations.error) throw activeOrganizations.error;
    organizations = activeOrganizations.data || [];
    root.innerHTML = studentView();
  } else if (route === "placement-details") {
    root.innerHTML = detailView(placements.find(item => item.id === params.get("id")));
  } else {
    root.innerHTML = staffList();
  }
}

async function savePlacement(form, action) {
  if (!form.reportValidity()) return;
  const values = Object.fromEntries(new FormData(form));
  if (values.expected_end_date <= values.start_date) throw new Error("The expected end date must be after the start date.");
  const record = {
    organization_id: values.organization_id,
    job_title: values.job_title.trim(),
    department: values.department.trim(),
    what_i_do: values.what_i_do.trim(),
    district: values.district.trim(),
    street_area: values.street_area.trim(),
    landmark: values.landmark.trim() || null,
    gps_lat: values.gps_lat === "" ? null : Number(values.gps_lat),
    gps_lng: values.gps_lng === "" ? null : Number(values.gps_lng),
    start_date: values.start_date,
    expected_end_date: values.expected_end_date
  };
  const id = form.dataset.id;
  let placementId = id;
  if (id) {
    const result = await supabase.from("placements").update(record)
      .eq("id", id).eq("student_id", session.user.id).select("id").maybeSingle();
    if (result.error) throw result.error;
    if (!result.data) throw new Error("The placement could not be updated. Reload and try again.");
  } else {
    const result = await supabase.from("placements").insert({ ...record, student_id: session.user.id, status: "draft" })
      .select("id").single();
    if (result.error) throw result.error;
    placementId = result.data.id;
    form.dataset.id = placementId;
  }
  if (action === "submit") {
    try {
      const submitted = await supabase.from("placements").update({ status: "submitted" })
        .eq("id", placementId).eq("student_id", session.user.id).select("id").maybeSingle();
      if (submitted.error) throw submitted.error;
      if (!submitted.data) throw new Error("The placement draft could not be submitted.");
    } catch (error) {
      const failure = new Error("Your placement draft was saved but not submitted.");
      failure.draftSaved = true;
      failure.draftId = placementId;
      failure.supabaseError = error;
      throw failure;
    }
  }
  await load();
}

root?.addEventListener("click", async event => {
  const button = event.target.closest("[data-retry-placement-submit]");
  if (!button) return;
  const form = root.querySelector("#placement-workflow-form");
  if (!form) {
    showPlacementError(new Error("The saved placement draft is no longer available. Reload the page to retry."));
    return;
  }
  button.disabled = true;
  try {
    await savePlacement(form, "submit");
  } catch (error) {
    showPlacementError(error, form);
  }
});

root?.addEventListener("submit", async event => {
  const form = event.target;
  if (form.id === "placement-search-form") {
    event.preventDefault();
    const query = new FormData(form).get("q");
    location.href = `placement-search.html${query ? `?q=${encodeURIComponent(query)}` : ""}`;
    return;
  }
  if (form.id === "placement-review-form") {
    event.preventDefault();
    const decision = event.submitter?.value;
    if (!["approved", "returned"].includes(decision)) {
      root.insertAdjacentHTML("afterbegin", notice("Choose a valid placement review decision."));
      return;
    }
    const reviewComments = String(new FormData(form).get("review_comments") || "").trim();
    if (decision === "returned" && !reviewComments) {
      root.insertAdjacentHTML("afterbegin", notice("Add feedback before returning the placement."));
      return;
    }
    try {
      const result = await supabase.from("placements").update({ status: decision, review_comments: reviewComments || null })
        .eq("id", form.dataset.id).select("id").maybeSingle();
      if (result.error) throw result.error;
      if (!result.data) throw new Error("The placement changed or is not available for review.");
      await load();
    } catch (error) {
      root.insertAdjacentHTML("afterbegin", notice(error.message || "The placement review could not be saved."));
    }
    return;
  }
  if (form.id === "placement-workflow-form") {
    event.preventDefault();
    const submitter = event.submitter;
    if (submitter) submitter.disabled = true;
    try {
      await savePlacement(form, submitter?.value || "draft");
    } catch (error) {
      showPlacementError(error, form);
    } finally {
      if (submitter) submitter.disabled = false;
    }
  }
});

if (root) {
  load().catch(error => {
    root.innerHTML = notice(error.message || "Placement records could not be loaded.");
  });
}

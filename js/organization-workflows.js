import { supabase } from "./supabaseClient.js";
import { requireSession } from "./guard.js";

const root = document.getElementById("organization-workflow-root");
const route = location.pathname.split("/").filter(Boolean).pop() || "index";
const isOrganizationPage = route.replace(/\.html$/i, "") === "organizations";
const esc = value => String(value ?? "").replace(/[&<>"']/g, character => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
})[character]);
let profile;
let organizations = [];
let supervisors = [];
let editingId = null;
let formOpen = false;
let search = "";

function notice(message, kind = "warning") {
  return `<div class="notice ${kind}" role="${kind === "warning" ? "alert" : "status"}">${esc(message)}</div>`;
}

function updateStaffShell() {
  const nav = document.querySelector(".sidebar .nav");
  if (nav) {
    const supervisor = profile.role === "supervisor";
    nav.setAttribute("aria-label", supervisor ? "Supervisor navigation" : "Administration navigation");
    nav.innerHTML = supervisor
      ? `<div class="nav-group"><div class="nav-group-label">Workplace supervision</div>
          <a href="placement-search.html">Assigned placements</a>
          <a href="supervisors.html" class="active" aria-current="page">Supervisor record</a>
        </div>`
      : `<div class="nav-group"><div class="nav-group-label">LEAP office</div>
          <a href="admin.html">Dashboard</a>
          <a href="applications.html">Applications</a>
          <a href="placement-search.html">Placements</a>
          <a href="live-tracking.html">Live Tracking</a>
          <a href="organizations.html" ${isOrganizationPage ? 'class="active" aria-current="page"' : ""}>Organisations</a>
          <a href="supervisors.html" ${!isOrganizationPage ? 'class="active" aria-current="page"' : ""}>Supervisors</a>
        </div>`;
  }
  document.querySelectorAll(".side-user strong,.top-profile-name").forEach(node => {
    node.textContent = profile.full_name || "LEAP office";
  });
  document.querySelectorAll(".side-user small").forEach(node => {
    node.textContent = profile.role === "admin" ? "Administrator" : profile.role === "coordinator" ? "LEAP coordinator" : "Workplace supervisor";
  });
  const breadcrumb = document.querySelector(".breadcrumbs");
  if (breadcrumb) breadcrumb.textContent = profile.role === "supervisor" ? "Supervisor portal" : "Administration";
}

function organizationForm(organization) {
  return `<section class="panel workflow-form">
    <div class="panel-header"><div><h2>${organization ? "Edit organisation" : "Add organisation"}</h2><p class="panel-subtitle">Maintain the host organisation contact and location details.</p></div></div>
    <form class="panel-body" id="organization-form">
      <div class="form-grid">
        <div><label for="org-name">Organisation name</label><input id="org-name" name="name" maxlength="200" value="${esc(organization?.name)}" required></div>
        <div><label for="org-sector">Sector</label><input id="org-sector" name="sector" maxlength="100" value="${esc(organization?.sector)}" required></div>
        <div><label for="org-district">District</label><input id="org-district" name="district" maxlength="100" value="${esc(organization?.district)}" required></div>
        <div><label for="org-area">Area</label><input id="org-area" name="area" maxlength="200" value="${esc(organization?.area)}"></div>
        <div class="full"><label for="org-address">Street address</label><input id="org-address" name="address" maxlength="500" value="${esc(organization?.address)}"></div>
        <div><label for="org-contact">Contact name</label><input id="org-contact" name="contact_name" maxlength="200" value="${esc(organization?.contact_name)}"></div>
        <div><label for="org-phone">Contact phone</label><input id="org-phone" name="contact_phone" type="tel" pattern="\\+232[0-9 ()-]{7,18}" value="${esc(organization?.contact_phone)}" placeholder="+232 76 123 456"></div>
        <div class="full"><label for="org-email">Contact email</label><input id="org-email" name="contact_email" type="email" maxlength="254" value="${esc(organization?.contact_email)}"></div>
      </div>
      <div class="form-actions"><button class="btn" type="button" data-cancel-form>Cancel</button><button class="btn primary" type="submit">Save organisation</button></div>
    </form>
  </section>`;
}

function organizationView() {
  const rows = organizations.filter(item => `${item.name} ${item.sector} ${item.district}`.toLowerCase().includes(search.toLowerCase()));
  const editing = organizations.find(item => item.id === editingId);
  return `${formOpen ? organizationForm(editing) : ""}
    <section class="panel">
      <div class="panel-header workflow-list-header"><div><h2>Registered organisations</h2><p class="panel-subtitle">${rows.length} of ${organizations.length} organisations</p></div>
        <label class="workflow-search">Search organisations<input type="search" data-search value="${esc(search)}" placeholder="Name, sector, or district"></label>
        <button class="btn primary" type="button" data-add>+ Add organisation</button>
      </div>
      ${rows.length ? `<div class="table-wrap"><table><thead><tr><th>Organisation</th><th>Sector</th><th>District</th><th>Contact</th><th>Status</th><th>Action</th></tr></thead><tbody>${rows.map(item => `
        <tr><td><strong>${esc(item.name)}</strong></td><td>${esc(item.sector)}</td><td>${esc(item.district)}</td>
          <td>${esc(item.contact_name || "—")}<br>${esc(item.contact_email || item.contact_phone || "")}</td>
          <td>${item.is_active ? "Active" : "Inactive"}</td><td><button class="text-link" type="button" data-edit="${esc(item.id)}">Edit</button>
          <button class="text-link" type="button" data-toggle="${esc(item.id)}">${item.is_active ? "Deactivate" : "Activate"}</button></td></tr>`).join("")}</tbody></table></div>` : `<div class="empty">No organisations match this search.</div>`}
    </section>`;
}

function supervisorForm(supervisor) {
  return `<section class="panel workflow-form">
    <div class="panel-header"><div><h2>${supervisor ? "Edit supervisor" : "Add supervisor"}</h2><p class="panel-subtitle">Supervisor accounts are matched to the email address used to sign in.</p></div></div>
    <form class="panel-body" id="supervisor-form">
      <div class="form-grid">
        <div><label for="supervisor-name">Full name</label><input id="supervisor-name" name="name" maxlength="200" value="${esc(supervisor?.name)}" required></div>
        <div><label for="supervisor-position">Position</label><input id="supervisor-position" name="position" maxlength="200" value="${esc(supervisor?.position)}"></div>
        <div><label for="supervisor-phone">Phone</label><input id="supervisor-phone" name="phone" type="tel" pattern="\\+232[0-9 ()-]{7,18}" value="${esc(supervisor?.phone)}" placeholder="+232 76 123 456" required></div>
        <div><label for="supervisor-email">Email</label><input id="supervisor-email" name="email" type="email" maxlength="254" value="${esc(supervisor?.email)}" required></div>
        <div class="full"><label for="supervisor-organization">Organisation</label><select id="supervisor-organization" name="organization_id" required><option value="">Select organisation</option>${organizations.filter(item => item.is_active).map(item => `<option value="${esc(item.id)}" ${supervisor?.organization_id === item.id ? "selected" : ""}>${esc(item.name)}</option>`).join("")}</select></div>
      </div>
      <div class="form-actions"><button class="btn" type="button" data-cancel-form>Cancel</button><button class="btn primary" type="submit">Save supervisor</button></div>
    </form>
  </section>`;
}

function supervisorView() {
  const canManage = ["admin", "coordinator"].includes(profile.role);
  const rows = supervisors.filter(item => `${item.name} ${item.email} ${item.position || ""}`.toLowerCase().includes(search.toLowerCase()));
  const editing = supervisors.find(item => item.id === editingId);
  const orgName = id => organizations.find(item => item.id === id)?.name || "Organisation unavailable";
  return `${formOpen && canManage ? supervisorForm(editing) : ""}
    <section class="panel">
      <div class="panel-header workflow-list-header"><div><h2>${canManage ? "Workplace supervisors" : "Your supervisor record"}</h2><p class="panel-subtitle">${rows.length} record${rows.length === 1 ? "" : "s"}</p></div>
        <label class="workflow-search">Search supervisors<input type="search" data-search value="${esc(search)}" placeholder="Name, email, or position"></label>
        ${canManage ? '<button class="btn primary" type="button" data-add>+ Add supervisor</button>' : ""}
      </div>
      ${rows.length ? `<div class="table-wrap"><table><thead><tr><th>Supervisor</th><th>Organisation</th><th>Position</th><th>Phone</th><th>Email</th>${canManage ? "<th>Status</th><th>Action</th>" : ""}</tr></thead><tbody>${rows.map(item => `
        <tr><td><strong>${esc(item.name)}</strong></td><td>${esc(orgName(item.organization_id))}</td><td>${esc(item.position || "—")}</td><td>${esc(item.phone)}</td><td>${esc(item.email)}</td>
          ${canManage ? `<td>${item.is_active ? "Active" : "Inactive"}</td><td><button class="text-link" type="button" data-edit="${esc(item.id)}">Edit</button>
          <button class="text-link" type="button" data-toggle="${esc(item.id)}">${item.is_active ? "Deactivate" : "Activate"}</button></td>` : ""}</tr>`).join("")}</tbody></table></div>` : `<div class="empty">${canManage ? "No supervisors have been added." : "No supervisor record matches your sign-in email. Contact the LEAP office."}</div>`}
    </section>`;
}

async function load() {
  if (!supabase) throw new Error("Supabase is not configured for this deployment.");
  const orgResult = await supabase.from("organizations")
    .select("id,name,sector,district,area,address,contact_name,contact_phone,contact_email,is_active")
    .order("name");
  if (orgResult.error) throw orgResult.error;
  organizations = orgResult.data || [];
  if (!isOrganizationPage) {
    const query = supabase.from("supervisors")
      .select("id,organization_id,name,phone,email,position,is_active")
      .order("name");
    const supervisorResult = await query;
    if (supervisorResult.error) throw supervisorResult.error;
    supervisors = supervisorResult.data || [];
  }
  root.innerHTML = isOrganizationPage ? organizationView() : supervisorView();
}

async function saveForm(form, table, id, fields) {
  if (!form.reportValidity()) return;
  const data = new FormData(form);
  const record = Object.fromEntries(fields.map(field => [field, String(data.get(field) || "").trim() || null]));
  const query = id
    ? supabase.from(table).update(record).eq("id", id).select("id").maybeSingle()
    : supabase.from(table).insert(record).select("id").maybeSingle();
  const { data: saved, error } = await query;
  if (error) throw error;
  if (!saved) throw new Error("The record was not saved. Check your access and try again.");
  formOpen = false;
  editingId = null;
  await load();
}

root?.addEventListener("input", event => {
  if (event.target.matches("[data-search]")) {
    search = event.target.value;
    const form = root.querySelector("form");
    const formState = form ? Object.fromEntries(new FormData(form)) : {};
    root.innerHTML = isOrganizationPage ? organizationView() : supervisorView();
    for (const [name, value] of Object.entries(formState)) {
      const field = root.querySelector(`[name="${name}"]`);
      if (field) field.value = value;
    }
    const input = root.querySelector("[data-search]");
    input?.focus();
    input?.setSelectionRange(search.length, search.length);
  }
});

root?.addEventListener("click", async event => {
  const button = event.target.closest("button");
  if (!button) return;
  try {
    if (button.hasAttribute("data-add")) {
      editingId = null;
      formOpen = true;
      await load();
    } else if (button.hasAttribute("data-edit")) {
      editingId = button.dataset.edit;
      formOpen = true;
      await load();
    } else if (button.hasAttribute("data-cancel-form")) {
      formOpen = false;
      editingId = null;
      await load();
    } else if (button.hasAttribute("data-toggle")) {
      const table = isOrganizationPage ? "organizations" : "supervisors";
      const record = (isOrganizationPage ? organizations : supervisors).find(item => item.id === button.dataset.toggle);
      if (!record) throw new Error("This record is no longer available. Reload the page.");
      const action = record.is_active ? "deactivate" : "activate";
      if (!confirm(`Are you sure you want to ${action} ${record.name}?`)) return;
      const { data, error } = await supabase.from(table).update({ is_active: !record.is_active })
        .eq("id", record.id).select("id").maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("This record could not be updated. Check your access and try again.");
      await load();
    }
  } catch (error) {
    root.insertAdjacentHTML("afterbegin", notice(error.message || "The action could not be completed."));
  }
});

root?.addEventListener("submit", async event => {
  if (!["organization-form", "supervisor-form"].includes(event.target.id)) return;
  event.preventDefault();
  const form = event.target;
  const supervisor = form.id === "supervisor-form";
  const button = form.querySelector('[type="submit"]');
  button.disabled = true;
  try {
    await saveForm(
      form,
      supervisor ? "supervisors" : "organizations",
      editingId,
      supervisor
        ? ["name", "phone", "email", "position", "organization_id"]
        : ["name", "sector", "district", "area", "address", "contact_name", "contact_phone", "contact_email"]
    );
  } catch (error) {
    button.disabled = false;
    root.insertAdjacentHTML("afterbegin", notice(error.message || "The record could not be saved."));
  }
});

async function start() {
  try {
    const auth = await requireSession(isOrganizationPage ? ["admin", "coordinator"] : ["admin", "coordinator", "supervisor"]);
    if (!auth.configured || !auth.session || !auth.profile) throw new Error("Sign in to access these records.");
    const allowedRoles = isOrganizationPage ? ["admin", "coordinator"] : ["admin", "coordinator", "supervisor"];
    if (!allowedRoles.includes(auth.profile.role)) return;
    profile = auth.profile;
    updateStaffShell();
    await load();
  } catch (error) {
    root.innerHTML = notice(error.message || "Records could not be loaded.");
  }
}

if (root) start();

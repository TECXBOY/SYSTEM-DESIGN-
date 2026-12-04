import { supabase } from "./supabaseClient.js";
import { requireSession } from "./guard.js";
import { uploadToCloudinary } from "./media.js";

const root = document.getElementById("report-workflow-root");
const esc = value => String(value ?? "").replace(/[&<>"']/g, character => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
})[character]);

function reportForm(placement) {
  if (!placement) {
    return `<section class="panel"><div class="empty">A placement is required before you can submit an internship report.</div></section>`;
  }
  return `<section class="panel">
    <div class="panel-header"><div><h2>Submit a report</h2><p class="panel-subtitle">Attach an optional PDF or image. Files are stored securely in Cloudinary.</p></div></div>
    <form id="report-form" class="panel-body">
      <input type="hidden" name="placement_id" value="${esc(placement.id)}">
      <div class="form-grid">
        <div><label for="report-type">Report type</label><select id="report-type" name="type" required>
          <option value="weekly">Weekly report</option><option value="final">Final report</option>
        </select></div>
        <div><label for="report-title">Title</label><input id="report-title" name="title" maxlength="160" required></div>
        <div class="full"><label for="report-body">Report details</label><textarea id="report-body" name="body" rows="5" maxlength="10000" placeholder="Describe your work, progress, and learning."></textarea></div>
        <div class="full"><label for="report-attachment">Attachment (optional, PDF/JPEG/PNG/WebP; up to 10 MB)</label>
          <input id="report-attachment" name="attachment" type="file" accept="application/pdf,image/jpeg,image/png,image/webp">
        </div>
      </div>
      <p id="report-feedback" role="status" aria-live="polite"></p>
      <button class="btn primary" type="submit">Submit report</button>
    </form>
  </section>`;
}

function reportList(reports) {
  return `<section class="panel" id="report-list-root" style="margin-top:20px">
    <div class="panel-header"><div><h2>Your submissions</h2><p class="panel-subtitle">${reports.length} report${reports.length === 1 ? "" : "s"}</p></div></div>
    ${reports.length ? `<div class="application-list">${reports.map(report => `<article class="application-card">
      <div class="application-card-heading"><div><h3>${esc(report.title)}</h3><p>${report.type === "final" ? "Final report" : "Weekly report"} · ${esc(new Date(report.created_at).toLocaleDateString())}</p></div>
        <span class="badge ${esc(report.status)}">${esc(report.status)}</span></div>
      ${report.body ? `<p>${esc(report.body)}</p>` : ""}
      ${report.file_url ? `<p><a class="text-link" href="${esc(report.file_url)}" target="_blank" rel="noopener noreferrer">Open attachment</a></p>` : ""}
    </article>`).join("")}</div>` : `<div class="empty">No reports have been submitted yet.</div>`}
  </section>`;
}

async function load() {
  if (!supabase || !root) throw new Error("Supabase is not configured for reports.");
  const auth = await requireSession(["student"]);
  if (!auth.session) return;

  const [{ data: placements, error: placementError }, { data: reports, error: reportError }] = await Promise.all([
    supabase.from("placements").select("id").eq("student_id", auth.session.user.id).order("created_at", { ascending: false }).limit(1),
    supabase.from("reports").select("id,type,title,body,file_url,status,created_at").order("created_at", { ascending: false })
  ]);
  if (placementError) throw placementError;
  if (reportError) throw reportError;
  const placement = placements?.[0] || null;
  const userReports = reports || [];
  root.innerHTML = `${reportForm(placement)}${reportList(userReports)}`;

  const form = document.getElementById("report-form");
  if (!form) return;
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const feedback = document.getElementById("report-feedback");
    const submit = form.querySelector('button[type="submit"]');
    const formData = new FormData(form);
    const body = String(formData.get("body") || "").trim();
    const title = String(formData.get("title") || "").trim();
    const file = formData.get("attachment");
    if (!title || (!body && !(file instanceof File && file.size > 0))) {
      feedback.className = "notice warning";
      feedback.textContent = "Add report details or attach a file before submitting.";
      return;
    }

    submit.disabled = true;
    feedback.className = "";
    feedback.textContent = "Submitting your report…";
    try {
      let fileUrl = null;
      if (file instanceof File && file.size > 0) {
        const uploaded = await uploadToCloudinary(file, "report_attachment", auth.session.access_token);
        fileUrl = uploaded.secure_url;
      }
      const { error } = await supabase.from("reports").insert({
        placement_id: placement.id,
        type: formData.get("type"),
        title,
        body: body || null,
        file_url: fileUrl,
        submitted_at: new Date().toISOString(),
        status: "submitted"
      });
      if (error) throw error;
      form.reset();
      feedback.className = "notice success";
      feedback.textContent = "Report submitted successfully.";
      const { data: updatedReports, error: refreshError } = await supabase
        .from("reports")
        .select("id,type,title,body,file_url,status,created_at")
        .order("created_at", { ascending: false });
      if (refreshError) {
        feedback.className = "notice warning";
        feedback.textContent = "Report submitted, but the submissions list could not be refreshed.";
        console.error("[Digital LEAP] Submitted report list refresh failed.", refreshError);
        return;
      }
      document.getElementById("report-list-root").outerHTML = reportList(updatedReports || []);
    } catch (error) {
      feedback.className = "notice warning";
      feedback.textContent = error.message || "The report could not be submitted.";
    } finally {
      submit.disabled = false;
    }
  });
}

if (root) {
  load().catch(error => {
    root.innerHTML = `<div class="notice warning" role="alert">${esc(error.message || "Your reports could not be loaded.")}</div>`;
  });
}

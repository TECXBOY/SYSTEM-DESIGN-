import { supabase } from "./supabaseClient.js";
import { BACKEND_URL } from "./config.js";
import { authReady } from "./guard.js";

const root = document.getElementById("live-tracking-root");
const esc = value => String(value ?? "").replace(/[&<>"']/g, character => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
})[character]);

let map;
let markerLayer;
let selectedLayers;
let selectedTrailPoints = [];
let students = [];
let selectedStudentId = null;
let session;
let reconnectTimer;
let offlineTimer;
let stopped = false;
let initialSnapshotLoaded = false;
let pendingPings = [];

function showError(error) {
  root.innerHTML = `<div class="notice warning" role="alert">${esc(error.message || "Live tracking could not be loaded.")}</div>
    ${error.retryable ? `<button class="btn" type="button" data-retry-tracking>Retry</button>` : ""}`;
}

async function api(path) {
  let response;
  try {
    response = await fetch(`${BACKEND_URL.replace(/\/+$/, "")}${path}`, {
      headers: { "Authorization": `Bearer ${session.access_token}` }
    });
  } catch {
    const error = new Error("The tracking service may be waking up or unavailable. Retry in a moment.");
    error.retryable = true;
    throw error;
  }
  let body = {};
  try {
    body = await response.json();
  } catch {
    if (response.status >= 500) {
      const error = new Error("The tracking service may be waking up or unavailable. Retry in a moment.");
      error.retryable = true;
      throw error;
    }
  }
  if (!response.ok) {
    const detail = typeof body.detail === "string" ? body.detail : "Live tracking data could not be loaded.";
    const error = new Error(response.status >= 500
      ? `The tracking service may be waking up or unavailable. ${detail} Retry in a moment.`
      : detail);
    error.retryable = response.status >= 500;
    throw error;
  }
  return body;
}

function formatLastSeen(value) {
  if (!value) return "No location shared";
  const elapsed = Math.max(0, Date.now() - new Date(value).getTime());
  if (!Number.isFinite(elapsed)) return "Time unavailable";
  if (elapsed < 60_000) return "Last seen just now";
  const minutes = Math.floor(elapsed / 60_000);
  if (minutes < 60) return `Last seen ${minutes}m ago`;
  return `Last seen ${Math.floor(minutes / 60)}h ago`;
}

function statusMarkup(student) {
  const online = student.online === true;
  return `<span class="tracking-status ${online ? "is-online" : "is-offline"}">${online ? "Online" : "Offline"}</span>`;
}

function renderStudentList() {
  const list = document.getElementById("tracking-student-list");
  if (!list) return;
  if (!students.length) {
    list.innerHTML = `<p class="tracking-empty">No students are assigned to your account.</p>`;
    return;
  }
  list.innerHTML = students.map(student => `<button class="tracking-student" type="button" data-student-id="${esc(student.student_id)}" aria-current="${student.student_id === selectedStudentId}">
    <span class="tracking-student-name">${esc(student.student_name)}</span>
    ${statusMarkup(student)}
    <span class="tracking-student-meta">${esc(student.organization_name || "No active placement")} · ${esc(formatLastSeen(student.last_seen))}</span>
  </button>`).join("");
}

function renderSelectedDetails(student) {
  const details = document.getElementById("tracking-selected-details");
  if (!details) return;
  if (!student) {
    details.innerHTML = `<p class="tracking-empty">Select a student to view location details and the recent movement trail.</p>`;
    return;
  }
  const distance = student.distance_from_workplace_m === null || student.distance_from_workplace_m === undefined
    ? "Workplace coordinates not recorded"
    : `${Math.round(student.distance_from_workplace_m)} m from workplace`;
  const updatedAt = student.last_seen
    ? new Date(student.last_seen).toLocaleString("en-GB")
    : "No location update";
  details.innerHTML = `<div><strong>${esc(student.student_name)}</strong></div>
    <div>${esc(student.organization_name || "No active placement")}</div>
    <div>Last update: ${esc(updatedAt)} (${esc(formatLastSeen(student.last_seen))})</div>
    <div>Accuracy: ${student.accuracy_m == null ? "Not available" : `${Math.round(student.accuracy_m)} m`}</div>
    <div>${esc(distance)}</div>
    <div class="tracking-detail-status">${statusMarkup(student)}</div>`;
}

function initializeMap() {
  if (!window.L) throw new Error("The map library did not load. Refresh the page to try again.");
  map = window.L.map("tracking-map", { scrollWheelZoom: true }).setView([8.4657, -13.2317], 10);
  window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  }).addTo(map);
  markerLayer = window.L.layerGroup().addTo(map);
  selectedLayers = window.L.layerGroup().addTo(map);
}

function renderMarkers() {
  markerLayer.clearLayers();
  for (const student of students) {
    if (student.latitude === null || student.longitude === null) continue;
    const marker = window.L.marker([student.latitude, student.longitude]);
    marker.bindPopup(`<strong>${esc(student.student_name)}</strong><br>${esc(student.organization_name || "No active placement")}<br>${esc(formatLastSeen(student.last_seen))}`);
    marker.on("click", () => selectStudent(student.student_id));
    marker.addTo(markerLayer);
  }
}

async function loadTrail(student) {
  selectedLayers.clearLayers();
  const points = await api(`/location/history/${encodeURIComponent(student.student_id)}?minutes=30`);
  if (selectedStudentId !== student.student_id) return;
  selectedTrailPoints = (points.points || []).filter(point =>
    Number.isFinite(point.latitude) && Number.isFinite(point.longitude)
  );
  drawSelectedLayers(student);
  const coordinates = selectedTrailPoints.map(point => [point.latitude, point.longitude]);
  if (Number.isFinite(student.latitude) && Number.isFinite(student.longitude)) {
    map.setView([student.latitude, student.longitude], Math.max(map.getZoom(), 14));
  } else if (coordinates.length) {
    map.fitBounds(coordinates, { padding: [24, 24] });
  }
}

function drawSelectedLayers(student) {
  selectedLayers.clearLayers();
  const cutoff = Date.now() - 30 * 60 * 1000;
  selectedTrailPoints = selectedTrailPoints.filter(point => new Date(point.recorded_at).getTime() >= cutoff);
  const coordinates = selectedTrailPoints.map(point => [point.latitude, point.longitude]);
  if (coordinates.length > 1) {
    window.L.polyline(coordinates, { color: "#176b4d", weight: 4, opacity: 0.65 }).addTo(selectedLayers);
  }
  if (Number.isFinite(student.workplace_latitude) && Number.isFinite(student.workplace_longitude)) {
    window.L.circle([student.workplace_latitude, student.workplace_longitude], {
      radius: 200,
      color: "#176b4d",
      weight: 1,
      fillColor: "#176b4d",
      fillOpacity: 0.08
    }).addTo(selectedLayers);
  }
}

async function selectStudent(studentId) {
  selectedStudentId = studentId;
  renderStudentList();
  const student = students.find(item => item.student_id === studentId);
  renderSelectedDetails(student);
  if (!student) return;
  selectedTrailPoints = [];
  selectedLayers.clearLayers();
  try {
    await loadTrail(student);
  } catch (error) {
    const details = document.getElementById("tracking-selected-details");
    const message = document.createElement("p");
    message.className = "notice warning";
    message.setAttribute("role", "alert");
    message.textContent = error.message || "Location history could not be loaded.";
    details.append(message);
    if (error.retryable) {
      const retry = document.createElement("button");
      retry.className = "btn";
      retry.type = "button";
      retry.textContent = "Retry";
      retry.dataset.retryHistory = student.student_id;
      details.append(retry);
    }
  }
}

function renderPage() {
  root.innerHTML = `<div class="tracking-layout">
    <section class="panel tracking-map-panel" aria-labelledby="tracking-map-title">
      <div class="panel-header"><div><h2 id="tracking-map-title">Shared student locations</h2><p class="panel-subtitle">Locations update while students have sharing enabled.</p></div><span id="tracking-connection-status" role="status">Connecting…</span></div>
      <div id="tracking-map" class="tracking-map" role="region" aria-label="Map of assigned students who shared their location"></div>
    </section>
    <aside class="panel tracking-list-panel" aria-labelledby="tracking-list-title">
      <div class="panel-header"><div><h2 id="tracking-list-title">Assigned students</h2><p class="panel-subtitle">Offline after two minutes without an update.</p></div></div>
      <div id="tracking-student-list" class="tracking-list"></div>
      <div id="tracking-selected-details" class="tracking-detail"><p class="tracking-empty">Select a student to view details.</p></div>
    </aside>
  </div>`;
}

function updateStudentFromPing(ping) {
  const student = students.find(item => item.student_id === ping.student_id);
  if (!student) return;
  student.placement_id = ping.placement_id;
  student.latitude = ping.latitude;
  student.longitude = ping.longitude;
  student.accuracy_m = ping.accuracy_m;
  student.recorded_at = ping.recorded_at;
  student.last_seen = ping.created_at || ping.recorded_at;
  student.online = true;
  if (Number.isFinite(student.workplace_latitude) && Number.isFinite(student.workplace_longitude)) {
    const lat1 = student.latitude * Math.PI / 180;
    const lat2 = student.workplace_latitude * Math.PI / 180;
    const dLat = lat2 - lat1;
    const dLon = (student.workplace_longitude - student.longitude) * Math.PI / 180;
    const a = Math.min(1, Math.max(0,
      Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2
    ));
    student.distance_from_workplace_m = 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }
  renderMarkers();
  renderStudentList();
  if (selectedStudentId === student.student_id) {
    renderSelectedDetails(student);
    selectedTrailPoints.push({
      latitude: student.latitude,
      longitude: student.longitude,
      recorded_at: student.recorded_at
    });
    drawSelectedLayers(student);
  }
}

function updateOfflineStatuses() {
  const now = Date.now();
  for (const student of students) {
    student.online = Boolean(student.last_seen && now - new Date(student.last_seen).getTime() <= 120_000);
  }
  renderStudentList();
  const selected = students.find(student => student.student_id === selectedStudentId);
  if (selected) renderSelectedDetails(selected);
}

async function connectWebSocket() {
  if (stopped) return;
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  if (!sessionData.session) {
    stopped = true;
    const connectionStatus = document.getElementById("tracking-connection-status");
    if (connectionStatus) connectionStatus.textContent = "Sign in again to continue live tracking";
    return;
  }
  session = sessionData.session;
  const websocketUrl = new URL(BACKEND_URL);
  websocketUrl.protocol = websocketUrl.protocol === "https:" ? "wss:" : "ws:";
  websocketUrl.pathname = `${websocketUrl.pathname.replace(/\/+$/, "")}/ws/tracking`;
  const socket = new WebSocket(websocketUrl, ["bearer", session.access_token]);
  const connectionStatus = document.getElementById("tracking-connection-status");
  socket.addEventListener("open", () => {
    if (connectionStatus) connectionStatus.textContent = "Live updates connected";
  });
  socket.addEventListener("message", event => {
    try {
      const message = JSON.parse(event.data);
      if (message.type === "location_ping") {
        if (initialSnapshotLoaded) updateStudentFromPing(message);
        else pendingPings.push(message);
      }
    } catch {
      if (connectionStatus) connectionStatus.textContent = "Received an invalid live update";
    }
  });
  socket.addEventListener("close", () => {
    if (connectionStatus) connectionStatus.textContent = "Live updates disconnected; reconnecting…";
    if (!stopped) reconnectTimer = setTimeout(() => {
      connectWebSocket().catch(error => {
        if (connectionStatus) connectionStatus.textContent = error.message || "Live updates unavailable";
      });
    }, 3000);
  });
  socket.addEventListener("error", () => {
    if (connectionStatus) connectionStatus.textContent = "Live updates unavailable";
  });
  window.addEventListener("beforeunload", () => {
    stopped = true;
    clearTimeout(reconnectTimer);
    clearInterval(offlineTimer);
    socket.close();
  }, { once: true });
}

async function load() {
  if (!supabase) throw new Error("Supabase is not configured for this deployment.");
  const auth = await authReady;
  if (!auth.session || !auth.profile) throw new Error("Sign in with a coordinator or admin account.");
  session = auth.session;
  if (map) {
    map.remove();
    map = null;
  }
  clearInterval(offlineTimer);
  renderPage();
  initializeMap();

  const latest = await api("/location/latest");
  students = latest.students || [];
  initialSnapshotLoaded = true;
  for (const ping of pendingPings) updateStudentFromPing(ping);
  pendingPings = [];
  updateOfflineStatuses();
  offlineTimer = setInterval(updateOfflineStatuses, 15_000);
  renderMarkers();
  renderStudentList();
  const firstWithLocation = students.find(student => student.latitude !== null && student.longitude !== null);
  const selected = firstWithLocation || students[0];
  if (selected) await selectStudent(selected.student_id);
  await connectWebSocket();
}

root?.addEventListener("click", event => {
  const retryTracking = event.target.closest("[data-retry-tracking]");
  if (retryTracking) {
    retryTracking.disabled = true;
    retryTracking.textContent = "Retrying…";
    load().catch(showError);
    return;
  }
  const retryHistory = event.target.closest("[data-retry-history]");
  if (retryHistory) selectStudent(retryHistory.dataset.retryHistory);
});

if (root) load().catch(showError);

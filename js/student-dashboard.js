import { supabase } from "./supabaseClient.js";
import { authReady } from "./guard.js";
import { BACKEND_URL } from "./config.js";
import { uploadToCloudinary } from "./media.js";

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
  document.querySelectorAll(".side-user .avatar,.top-profile .avatar").forEach(node => {
    node.textContent = initials(name);
    if (profile.profile_picture_url?.startsWith("https://res.cloudinary.com/")) {
      const image = document.createElement("img");
      image.src = profile.profile_picture_url;
      image.alt = "";
      node.replaceChildren(image);
    }
  });
}

function profileView(profile, email) {
  return `<div class="page-heading"><div><div class="eyebrow">Internship management</div><h1>My profile</h1><p>Your account information saved in Digital LEAP.</p></div></div>
    <section class="panel profile-picture-panel"><div class="panel-header"><div><h2>Profile picture</h2><p class="panel-subtitle">Upload a JPEG, PNG or WebP image up to 10 MB.</p></div></div>
      <div class="panel-body"><img id="profile-picture-preview" class="profile-picture-preview" src="${esc(profile.profile_picture_url || "./assets/brand/03-logo-mark.svg")}" alt="Profile picture preview">
        <div class="form-actions"><label for="profile-picture-file">Choose an image</label><input id="profile-picture-file" type="file" accept="image/jpeg,image/png,image/webp">
          <button id="profile-picture-upload" class="btn primary" type="button">Upload picture</button></div>
        <p id="profile-picture-feedback" role="status" aria-live="polite"></p>
      </div>
    </section>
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

function dashboardView(profile, placement, organization, visits, assessments, feedback, consentGiven, activePlacement, locationUnavailableReason) {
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
    <section class="panel location-sharing-panel" aria-labelledby="location-sharing-title">
      <div class="panel-header"><div><h2 id="location-sharing-title">Share my live location</h2><p class="panel-subtitle">Sharing is optional and starts only when you turn it on.</p></div></div>
      <div class="panel-body">
        <p>When enabled, your device sends your latitude, longitude, location accuracy and timestamp to the LEAP system. Your assigned coordinator and administrators can view it. Location pings are automatically deleted after 30 days.</p>
        <p><strong>Location is only shared while this page stays open.</strong> You can stop sharing at any time.</p>
        <p>A workplace check-in records your workplace location. You can separately opt in to start continuous sharing after a successful check-in.</p>
        ${activePlacement ? "" : `<p class="notice warning" role="status">${esc(locationUnavailableReason)}</p>`}
        <div class="toolbar location-sharing-controls">
          <label class="location-consent-control"><input id="location-consent-toggle" type="checkbox" ${consentGiven ? "checked" : ""} ${activePlacement ? "" : "disabled"}> I consent to share my location during my internship</label>
          <span id="location-sharing-status" role="status" aria-live="polite">${activePlacement ? "Paused" : esc(locationUnavailableReason)}</span>
          <button class="btn danger" id="location-sharing-stop" type="button" ${consentGiven ? "" : "hidden"}>Stop sharing</button>
        </div>
        <div id="location-sharing-error" class="notice warning" role="alert" hidden></div>
        <div class="toolbar location-checkin-controls">
          <button class="btn primary" id="workplace-checkin" type="button" ${activePlacement ? "" : "disabled"}>Check in at workplace</button>
          <span id="workplace-checkin-status" role="status" aria-live="polite"></span>
        </div>
        <label class="location-consent-control"><input id="checkin-live-sharing-consent" type="checkbox" ${activePlacement ? "" : "disabled"}> After a successful check-in, share my live location with my assigned coordinator and administrators. I can stop sharing at any time.</label>
        <label for="workplace-checkin-photo">Optional check-in photo (JPEG, PNG or WebP; up to 10 MB)</label>
        <input id="workplace-checkin-photo" type="file" accept="image/jpeg,image/png,image/webp" ${activePlacement ? "" : "disabled"}>
      </div>
    </section>
    <section class="panel student-activity-panel"><div class="panel-header"><div><h2>Recent activity</h2><p class="panel-subtitle">Updates from your Supabase placement record</p></div><a class="text-link" href="placement.html">View placement</a></div><ol class="student-activity-list">${activity}</ol></section>`;
}

async function postLocationRequest(path, accessToken, body) {
  let response;
  try {
    response = await fetch(`${BACKEND_URL.replace(/\/+$/, "")}${path}`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${accessToken}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(body)
    });
  } catch {
    const error = new Error("The location service may be waking up or unavailable. Retry in a moment.");
    error.retryable = true;
    throw error;
  }
  const responseText = await response.text();
  let result = {};
  if (responseText) {
    try {
      result = JSON.parse(responseText);
    } catch {
      if (response.status >= 500) {
        const error = new Error("The location service may be waking up or unavailable. Retry in a moment.");
        error.retryable = true;
        throw error;
      }
      throw new Error("The location service returned an invalid response.");
    }
  }
  if (!response.ok) {
    const detail = typeof result.detail === "string" ? result.detail : "The location request could not be completed.";
    const error = new Error(response.status >= 500
      ? `The location service may be waking up or unavailable. ${detail} Retry in a moment.`
      : detail);
    error.retryable = response.status >= 500;
    throw error;
  }
  return result;
}

function setupLocationSharing(session, activePlacement) {
  const toggle = document.getElementById("location-consent-toggle");
  const status = document.getElementById("location-sharing-status");
  const stop = document.getElementById("location-sharing-stop");
  const error = document.getElementById("location-sharing-error");
  const checkinButton = document.getElementById("workplace-checkin");
  const checkinStatus = document.getElementById("workplace-checkin-status");
  const checkinPhoto = document.getElementById("workplace-checkin-photo");
  const checkinSharingConsent = document.getElementById("checkin-live-sharing-consent");
  if (!toggle || !status || !stop || !error || !checkinButton || !checkinStatus || !checkinPhoto || !checkinSharingConsent) return;

  let watchId = null;
  let lastSentAt = 0;
  const displayError = message => {
    error.replaceChildren();
    const text = document.createElement("span");
    text.textContent = message;
    error.append(text);
    error.hidden = false;
  };
  const showError = (requestError, retryAction) => {
    error.replaceChildren();
    const text = document.createElement("span");
    text.textContent = requestError.message;
    error.append(text);
    if (requestError.retryable && retryAction) {
      const retry = document.createElement("button");
      retry.className = "btn";
      retry.type = "button";
      retry.textContent = "Retry";
      retry.addEventListener("click", async () => {
        retry.disabled = true;
        retry.textContent = "Retrying…";
        try {
          await retryAction();
          error.hidden = true;
        } catch (retryError) {
          showError(retryError, retryAction);
        }
      }, { once: true });
      error.append(retry);
    }
    error.hidden = false;
  };
  const stopWatch = () => {
    if (watchId !== null) navigator.geolocation.clearWatch(watchId);
    watchId = null;
    stop.hidden = true;
    status.textContent = "Paused";
  };

  const startWatch = () => {
    if (!activePlacement || !navigator.geolocation) {
      toggle.checked = false;
      checkinSharingConsent.checked = false;
      status.textContent = "Paused";
      displayError(activePlacement ? "This browser does not support location sharing." : "Location sharing is available only during your internship dates.");
      if (activePlacement) {
        postLocationRequest("/location/consent", session.access_token, { consent_given: false })
          .catch(requestError => showError(requestError, async () => {
            await postLocationRequest("/location/consent", session.access_token, { consent_given: false });
          }));
      }
      return false;
    }
    try {
      watchId = navigator.geolocation.watchPosition(async position => {
        if (position.coords.accuracy > 100) {
          status.textContent = "Waiting for a more accurate location";
          return;
        }
        if (Date.now() - lastSentAt < 10000) return;
        lastSentAt = Date.now();
        try {
          await postLocationRequest("/location/ping", session.access_token, {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy_m: position.coords.accuracy,
            recorded_at: new Date(position.timestamp).toISOString()
          });
          error.hidden = true;
          status.textContent = "Sharing live";
        } catch (requestError) {
          status.textContent = "Paused";
          const ping = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy_m: position.coords.accuracy,
            recorded_at: new Date(position.timestamp).toISOString()
          };
          showError(requestError, async () => {
            await postLocationRequest("/location/ping", session.access_token, ping);
            status.textContent = "Sharing live";
          });
        }
      }, async geoError => {
        stopWatch();
        toggle.checked = false;
        checkinSharingConsent.checked = false;
        if (geoError.code === geoError.PERMISSION_DENIED) {
          status.textContent = "Permission denied";
          try {
            await postLocationRequest("/location/consent", session.access_token, { consent_given: false });
          } catch (requestError) {
            showError(requestError, async () => {
              await postLocationRequest("/location/consent", session.access_token, { consent_given: false });
            });
          }
        } else {
          status.textContent = "Paused";
          displayError(geoError.message || "Your current location could not be determined.");
        }
      }, { enableHighAccuracy: true, maximumAge: 0 });
    } catch (watchError) {
      toggle.checked = false;
      checkinSharingConsent.checked = false;
      status.textContent = "Permission denied";
      displayError(watchError.message || "Location sharing could not be started.");
      postLocationRequest("/location/consent", session.access_token, { consent_given: false })
        .catch(requestError => showError(requestError, async () => {
          await postLocationRequest("/location/consent", session.access_token, { consent_given: false });
        }));
      return false;
    }
    stop.hidden = false;
    status.textContent = "Requesting location permission…";
    return true;
  };

  const startConsentedSharing = async () => {
    const stopWasDisabled = stop.disabled;
    toggle.disabled = true;
    stop.disabled = true;
    try {
      if (!toggle.checked) {
        await postLocationRequest("/location/consent", session.access_token, { consent_given: true });
        toggle.checked = true;
      }
      error.hidden = true;
      if (watchId === null && !startWatch()) {
        throw new Error("The browser could not start location sharing.");
      }
    } finally {
      toggle.disabled = !activePlacement;
      stop.disabled = stopWasDisabled;
    }
  };

  toggle.addEventListener("change", async () => {
    const requestedConsent = toggle.checked;
    error.hidden = true;
    toggle.disabled = true;
    if (!requestedConsent) {
      checkinSharingConsent.checked = false;
      stopWatch();
    }
    try {
      await postLocationRequest("/location/consent", session.access_token, { consent_given: requestedConsent });
      if (requestedConsent) startWatch();
      else stopWatch();
    } catch (requestError) {
      toggle.checked = false;
      if (!requestedConsent) stopWatch();
      showError(requestError, async () => {
        await postLocationRequest("/location/consent", session.access_token, { consent_given: requestedConsent });
        toggle.checked = requestedConsent;
        if (requestedConsent) startWatch();
        else stopWatch();
      });
    } finally {
      toggle.disabled = !activePlacement;
    }
  });
  stop.addEventListener("click", () => {
    toggle.checked = false;
    toggle.dispatchEvent(new Event("change"));
  });
  checkinButton.addEventListener("click", () => {
    if (!navigator.geolocation) {
      checkinStatus.textContent = "This browser does not support location.";
      return;
    }
    checkinButton.disabled = true;
    checkinStatus.textContent = "Getting your current location…";
    const photo = checkinPhoto.files?.[0];
    let photoUrl;
    try {
      navigator.geolocation.getCurrentPosition(async position => {
        const submitCheckin = async () => {
          if (position.coords.accuracy > 100) {
            throw new Error("Location accuracy must be 100 metres or better. Try again outdoors.");
          }
          if (photo && !photoUrl) {
            checkinStatus.textContent = "Uploading your check-in photo…";
            photoUrl = (await uploadToCloudinary(photo, "checkin_photo", session.access_token)).secure_url;
          }
          checkinStatus.textContent = "Sending workplace check-in…";
          const result = await postLocationRequest("/location/checkin", session.access_token, {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy_m: position.coords.accuracy,
            photo_url: photoUrl
          });
          checkinStatus.textContent = `${result.status} · ${Math.round(result.distance_m)} m from workplace`;
          const shouldStartSharing = checkinSharingConsent.checked || toggle.checked;
          if (!shouldStartSharing) {
            checkinStatus.textContent += " · Live sharing remains off.";
            return;
          }
          const wasSharing = watchId !== null;
          checkinSharingConsent.checked = false;
          try {
            await startConsentedSharing();
            checkinStatus.textContent += wasSharing ? " · Live sharing continues." : " · Live sharing is starting.";
          } catch (sharingError) {
            checkinStatus.textContent += " · Check-in succeeded, but live sharing could not start.";
            const retryError = new Error(`Check-in succeeded, but live sharing could not start: ${sharingError.message}`);
            retryError.retryable = sharingError.retryable;
            showError(retryError, async () => {
              await startConsentedSharing();
              checkinStatus.textContent = `${result.status} · ${Math.round(result.distance_m)} m from workplace · Live sharing is starting.`;
            });
          }
        };
        try {
          await submitCheckin();
        } catch (requestError) {
          checkinStatus.textContent = requestError.message;
          showError(requestError, submitCheckin);
        } finally {
          checkinButton.disabled = !activePlacement;
        }
      }, geoError => {
        checkinStatus.textContent = geoError.code === geoError.PERMISSION_DENIED
          ? "Permission denied"
          : "Your location could not be determined. Try again.";
        checkinButton.disabled = !activePlacement;
      }, { enableHighAccuracy: true, maximumAge: 0 });
    } catch (geoError) {
      checkinStatus.textContent = geoError.message || "Location could not be requested.";
      checkinButton.disabled = !activePlacement;
    }
  });
}

async function load() {
  if (!supabase) throw new Error("Supabase is not configured for this deployment.");
  const auth = await authReady;
  if (!auth.session || !auth.profile) throw new Error("Sign in with a student account to view this page.");

  const { data: profile, error: profileError } = await supabase.from("profiles")
    .select("full_name,student_number,phone,programme,faculty,year,semester,profile_picture_url")
    .eq("id", auth.session.user.id)
    .single();
  if (profileError) throw profileError;
  updateIdentity(profile, auth.session.user.email);

  if (view === "profile") {
    root.innerHTML = profileView(profile, auth.session.user.email);
    const uploadButton = document.getElementById("profile-picture-upload");
    const pictureInput = document.getElementById("profile-picture-file");
    const feedback = document.getElementById("profile-picture-feedback");
    uploadButton.addEventListener("click", async () => {
      const file = pictureInput.files?.[0];
      if (!file) {
        feedback.textContent = "Choose an image before uploading.";
        return;
      }
      uploadButton.disabled = true;
      feedback.textContent = "Uploading your profile picture…";
      try {
        const uploaded = await uploadToCloudinary(file, "profile_picture", auth.session.access_token);
        const { error } = await supabase.from("profiles")
          .update({ profile_picture_url: uploaded.secure_url })
          .eq("id", auth.session.user.id);
        if (error) throw error;
        profile.profile_picture_url = uploaded.secure_url;
        document.getElementById("profile-picture-preview").src = uploaded.secure_url;
        updateIdentity(profile, auth.session.user.email);
        feedback.textContent = "Profile picture updated.";
      } catch (error) {
        feedback.className = "notice warning";
        feedback.textContent = error.message || "The profile picture could not be saved.";
      } finally {
        uploadButton.disabled = false;
      }
    });
    return;
  }

  let consentGiven = false;
  const { data: consent, error: consentError } = await supabase.from("location_consent")
    .select("consent_given")
    .eq("student_id", auth.session.user.id)
    .maybeSingle();
  if (consentError) throw consentError;
  consentGiven = consent?.consent_given === true;

  const { data: placements, error: placementError } = await supabase.from("placements")
    .select("id,organization_id,status,start_date,expected_end_date,created_at,updated_at")
    .eq("student_id", auth.session.user.id)
    .order("created_at", { ascending: false });
  if (placementError) throw placementError;
  const placement = placements?.[0] || null;
  const today = new Date().toISOString().slice(0, 10);
  const dateCoveredPlacements = (placements || []).filter(item =>
    item.start_date <= today && item.expected_end_date >= today
  );
  const activeLocationPlacement = dateCoveredPlacements.find(item =>
    ["approved", "active"].includes(String(item.status).toLowerCase())
  ) || null;
  const locationUnavailableReason = dateCoveredPlacements.length
    ? "Placement not yet approved"
    : "No active placement covers today's date";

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
  root.innerHTML = dashboardView(
    profile,
    placement,
    organization,
    visits,
    assessments,
    feedback,
    consentGiven,
    activeLocationPlacement,
    locationUnavailableReason
  );
  setupLocationSharing(auth.session, activeLocationPlacement);
}

if (root) {
  load().catch(error => {
    root.innerHTML = notice(error.message || "Your student records could not be loaded.");
  });
}

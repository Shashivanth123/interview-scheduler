// Shared "Browse Opportunities" board: crowdsourced interview openings across
// Indian tech hubs, stored in a top-level Firestore collection visible to all
// signed-in users. Not live-scraped — entries are added manually or via the
// sample-data seed button.

const OPPORTUNITY_CITIES = [
  "Hyderabad", "Bangalore", "Chennai", "Pune", "Mumbai",
  "Delhi", "Noida", "Gurugram", "Other"
];

// Where the "you applied" confirmation email is sent. Actual delivery requires
// the Firebase "Trigger Email from Firestore" extension to be installed and
// watching the `mail` collection — see README.md.
const APPLY_NOTIFY_EMAIL = "derangulachinnu99@gmail.com";

let allOpportunities = [];
let unsubscribeOpportunities = null;
let unsubscribeApplications = null;
let appliedOpportunityIds = new Set();
let oppCurrentUser = null;
let todayOnlineOnly = false;
let oppLayout = "list";
let oppCalendarView = "month";
let oppCalendarDate = new Date();

const opportunitiesListEl = document.getElementById("opportunities-list");
const opportunitiesCalendarContainerEl = document.getElementById("opportunities-calendar-container");
const oppCalendarControlsEl = document.getElementById("opp-calendar-controls");
const oppCityFilterEl = document.getElementById("opp-city-filter");
const oppRoleSearchEl = document.getElementById("opp-role-search");
const oppExpFilterEl = document.getElementById("opp-exp-filter");
const oppModeFilterEl = document.getElementById("opp-mode-filter");
const todayOnlineToggleEl = document.getElementById("today-online-toggle");
const seedOpportunitiesBtn = document.getElementById("seed-opportunities-btn");
const addOpportunityBtn = document.getElementById("add-opportunity-btn");
const oppLayoutButtons = document.querySelectorAll(".opp-layout-btn");
const oppCalendarViewButtons = document.querySelectorAll(".opp-view-btn");
const oppPrevBtn = document.getElementById("opp-prev-btn");
const oppNextBtn = document.getElementById("opp-next-btn");
const oppTodayBtn = document.getElementById("opp-today-btn");
const oppCurrentRangeEl = document.getElementById("opp-current-range");

const oppModalOverlay = document.getElementById("opportunity-modal");
const oppModalTitle = document.getElementById("opp-modal-title");
const oppModalCloseBtn = document.getElementById("opp-modal-close-btn");
const opportunityForm = document.getElementById("opportunity-form");
const oppDeleteBtn = document.getElementById("opp-delete-btn");
const oppCitySelect = document.getElementById("opp-city");

function escapeHtml(value) {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function populateCityOptions() {
  OPPORTUNITY_CITIES.forEach((city) => {
    const filterOpt = document.createElement("option");
    filterOpt.value = city;
    filterOpt.textContent = city;
    oppCityFilterEl.appendChild(filterOpt);

    const formOpt = document.createElement("option");
    formOpt.value = city;
    formOpt.textContent = city;
    oppCitySelect.appendChild(formOpt);
  });
}
populateCityOptions();

const SAMPLE_OPPORTUNITIES = [
  { company: "Tech Nova Solutions", role: "Python Developer", city: "Hyderabad", experience: "0-2 years", mode: "Walk-in", source: "Sample data", link: "https://www.google.com/search?q=Tech+Nova+Solutions+careers", notes: "Sample entry — replace with a real listing you found." },
  { company: "Cognither AI Labs", role: "AI Engineer", city: "Bangalore", experience: "Fresher", mode: "Online", source: "Sample data", link: "https://www.google.com/search?q=Cognither+AI+Labs+careers", notes: "Sample entry — replace with a real listing you found." },
  { company: "DataSprint Analytics", role: "Data Analyst", city: "Chennai", experience: "0-2 years", mode: "Onsite", source: "Sample data", link: "https://www.google.com/search?q=DataSprint+Analytics+careers", notes: "Sample entry — replace with a real listing you found." },
  { company: "GenWave Technologies", role: "GenAI Engineer", city: "Pune", experience: "0-2 years", mode: "Online", source: "Sample data", link: "https://www.google.com/search?q=GenWave+Technologies+careers", notes: "Sample entry — replace with a real listing you found." },
  { company: "PromptCraft Systems", role: "Prompt Engineer", city: "Mumbai", experience: "Fresher", mode: "Walk-in", source: "Sample data", link: "https://www.google.com/search?q=PromptCraft+Systems+careers", notes: "Sample entry — replace with a real listing you found." },
  { company: "CodeBridge Softwares", role: "Python Developer", city: "Delhi", experience: "0-2 years", mode: "Online", source: "Sample data", link: "https://www.google.com/search?q=CodeBridge+Softwares+careers", notes: "Sample entry — replace with a real listing you found." },
  { company: "InsightWorks Analytics", role: "Data Analyst", city: "Noida", experience: "Fresher", mode: "Walk-in", source: "Sample data", link: "https://www.google.com/search?q=InsightWorks+Analytics+careers", notes: "Sample entry — replace with a real listing you found." },
  { company: "NeuralEdge AI", role: "AI Engineer", city: "Gurugram", experience: "0-2 years", mode: "Onsite", source: "Sample data", link: "https://www.google.com/search?q=NeuralEdge+AI+careers", notes: "Sample entry — replace with a real listing you found." },
];

function opportunitiesCollection() {
  return db.collection("opportunities");
}

function applicationsCollection() {
  return db.collection("users").doc(oppCurrentUser.uid).collection("applications");
}

function startOpportunitiesListener(user) {
  oppCurrentUser = user;
  if (unsubscribeOpportunities) unsubscribeOpportunities();
  if (unsubscribeApplications) unsubscribeApplications();

  unsubscribeOpportunities = opportunitiesCollection()
    .orderBy("postedDate", "desc")
    .onSnapshot(
      (snapshot) => {
        allOpportunities = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
        renderOpportunityList();
      },
      (err) => {
        console.error("Failed to load opportunities:", err);
        showToast("Failed to load opportunities.", true);
      }
    );

  unsubscribeApplications = applicationsCollection().onSnapshot(
    (snapshot) => {
      appliedOpportunityIds = new Set(snapshot.docs.map((doc) => doc.id));
      renderOpportunityList();
    },
    (err) => console.error("Failed to load applications:", err)
  );
}

function stopOpportunitiesListener() {
  oppCurrentUser = null;
  allOpportunities = [];
  appliedOpportunityIds = new Set();
  if (unsubscribeOpportunities) {
    unsubscribeOpportunities();
    unsubscribeOpportunities = null;
  }
  if (unsubscribeApplications) {
    unsubscribeApplications();
    unsubscribeApplications = null;
  }
}

function renderOpportunityList() {
  const cityFilter = oppCityFilterEl.value;
  const expFilter = oppExpFilterEl.value;
  const modeFilter = oppModeFilterEl.value;
  const searchTerm = oppRoleSearchEl.value.trim().toLowerCase();
  const today = toDateKey(new Date());

  const filtered = allOpportunities.filter((item) => {
    if (cityFilter && item.city !== cityFilter) return false;
    if (expFilter && item.experience !== expFilter) return false;
    if (modeFilter && item.mode !== modeFilter) return false;
    if (todayOnlineOnly && (item.date !== today || item.mode !== "Online")) return false;
    if (searchTerm) {
      const haystack = `${item.company || ""} ${item.role || ""}`.toLowerCase();
      if (!haystack.includes(searchTerm)) return false;
    }
    return true;
  });

  if (oppLayout === "calendar") {
    oppCurrentRangeEl.textContent = formatRangeLabel(oppCalendarView, oppCalendarDate);
    renderCalendar(
      oppCalendarView,
      oppCalendarDate,
      groupOpportunitiesByDate(filtered),
      opportunitiesCalendarContainerEl,
      {
        onDayClick: (date) => openOpportunityModalForNew(date),
        onEventClick: (item) => handleOpportunityPillClick(item),
      }
    );
    return;
  }

  opportunitiesListEl.innerHTML = "";

  if (filtered.length === 0) {
    const empty = document.createElement("div");
    empty.className = "opp-empty";
    empty.textContent = todayOnlineOnly
      ? "No online interviews scheduled for today yet. Add one with today's date and Online mode."
      : "No opportunities match your filters yet. Try \"Load Sample Data\" or add one.";
    opportunitiesListEl.appendChild(empty);
    return;
  }

  filtered.forEach((item) => opportunitiesListEl.appendChild(buildOpportunityCard(item)));
}

function groupOpportunitiesByDate(list) {
  const map = {};
  list.forEach((item) => {
    if (!item.date) return;
    if (!map[item.date]) map[item.date] = [];
    map[item.date].push(item);
  });
  return map;
}

function handleOpportunityPillClick(item) {
  const isOwner = oppCurrentUser && item.createdBy === oppCurrentUser.uid;
  if (isOwner) {
    openOpportunityModalForEdit(item);
  } else if (item.link) {
    handleApplyClick(item);
  } else {
    showToast(`${item.company} — ${item.role} (${item.city})`);
  }
}

function buildOpportunityCard(item) {
  const card = document.createElement("div");
  card.className = `opp-card mode-${(item.mode || "").toLowerCase()}`;

  const isOwner = oppCurrentUser && item.createdBy === oppCurrentUser.uid;

  card.innerHTML = `
    <div class="opp-card-head">
      <div>
        <div class="opp-card-title">${escapeHtml(item.company)} — ${escapeHtml(item.role)}</div>
        <div class="opp-card-meta">${escapeHtml(item.city)} • ${escapeHtml(item.experience || "")}</div>
      </div>
      <span class="opp-badge mode-${(item.mode || "").toLowerCase()}">${escapeHtml(item.mode || "")}</span>
    </div>
    <div class="opp-card-details">
      ${item.date ? `<span>Interview: ${escapeHtml(item.date)}${item.time ? " " + escapeHtml(item.time) : ""}</span>` : ""}
      ${item.source ? `<span>Source: ${escapeHtml(item.source)}</span>` : ""}
      ${item.postedDate ? `<span>Posted: ${escapeHtml(item.postedDate)}</span>` : ""}
    </div>
    ${item.notes ? `<div class="opp-card-notes">${escapeHtml(item.notes)}</div>` : ""}
    <div class="opp-card-actions"></div>
  `;

  const actions = card.querySelector(".opp-card-actions");

  if (item.link) {
    const applied = appliedOpportunityIds.has(item.id);
    const applyBtn = document.createElement("button");
    applyBtn.type = "button";
    applyBtn.className = `btn btn-sm ${applied ? "btn-outline" : "btn-primary"}`;
    applyBtn.textContent = applied ? "Applied ✓" : "Apply";
    applyBtn.disabled = applied;
    applyBtn.addEventListener("click", () => handleApplyClick(item));
    actions.appendChild(applyBtn);
  }

  if (isOwner) {
    const editBtn = document.createElement("button");
    editBtn.className = "btn btn-outline btn-sm";
    editBtn.textContent = "Edit";
    editBtn.addEventListener("click", () => openOpportunityModalForEdit(item));
    actions.appendChild(editBtn);
  }

  return card;
}

async function handleApplyClick(item) {
  if (!oppCurrentUser) return;

  window.open(item.link, "_blank", "noopener,noreferrer");

  if (appliedOpportunityIds.has(item.id)) return; // already recorded — don't re-notify

  try {
    await applicationsCollection().doc(item.id).set({
      opportunityId: item.id,
      company: item.company || "",
      role: item.role || "",
      city: item.city || "",
      link: item.link || "",
      appliedAt: firebase.firestore.FieldValue.serverTimestamp(),
    });

    // Requires the Firebase "Trigger Email from Firestore" extension watching
    // this `mail` collection to actually deliver the email — see README.md.
    await db.collection("mail").add({
      to: [APPLY_NOTIFY_EMAIL],
      message: {
        subject: `Applied: ${item.company} — ${item.role} (${item.city})`,
        text:
          `You just applied to ${item.role} at ${item.company} in ${item.city}.\n\n` +
          `Apply link: ${item.link}\n` +
          `Mode: ${item.mode || ""}\n` +
          `Source: ${item.source || ""}\n\n` +
          `This is an automated confirmation from Interview Scheduler.`,
      },
    });

    showToast("Marked as applied — confirmation email queued.");
  } catch (err) {
    console.error("Failed to record application:", err);
    showToast("Opened the link, but couldn't record/notify the application.", true);
  }
}

// --- Modal handling ---

function openOpportunityModal() {
  oppModalOverlay.classList.remove("hidden");
}

function closeOpportunityModal() {
  oppModalOverlay.classList.add("hidden");
  opportunityForm.reset();
  document.getElementById("opp-id").value = "";
}

function openOpportunityModalForNew(prefillDate) {
  opportunityForm.reset();
  document.getElementById("opp-id").value = "";
  document.getElementById("opp-date").value = prefillDate ? toDateKey(prefillDate) : "";
  document.getElementById("opp-posted").value = toDateKey(new Date());
  oppModalTitle.textContent = "Add Opportunity";
  oppDeleteBtn.classList.add("hidden");
  openOpportunityModal();
}

function openOpportunityModalForEdit(item) {
  document.getElementById("opp-id").value = item.id;
  document.getElementById("opp-company").value = item.company || "";
  document.getElementById("opp-role").value = item.role || "";
  document.getElementById("opp-city").value = item.city || "";
  document.getElementById("opp-experience").value = item.experience || "Fresher";
  document.getElementById("opp-date").value = item.date || "";
  document.getElementById("opp-time").value = item.time || "";
  document.getElementById("opp-mode").value = item.mode || "Walk-in";
  document.getElementById("opp-link").value = item.link || "";
  document.getElementById("opp-source").value = item.source || "";
  document.getElementById("opp-posted").value = item.postedDate || "";
  document.getElementById("opp-notes").value = item.notes || "";
  oppModalTitle.textContent = "Edit Opportunity";
  oppDeleteBtn.classList.remove("hidden");
  openOpportunityModal();
}

addOpportunityBtn.addEventListener("click", () => openOpportunityModalForNew());
oppModalCloseBtn.addEventListener("click", closeOpportunityModal);
oppModalOverlay.addEventListener("click", (e) => {
  if (e.target === oppModalOverlay) closeOpportunityModal();
});

opportunityForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!oppCurrentUser) return;
  const id = document.getElementById("opp-id").value;

  const data = {
    company: document.getElementById("opp-company").value.trim(),
    role: document.getElementById("opp-role").value.trim(),
    city: document.getElementById("opp-city").value,
    experience: document.getElementById("opp-experience").value,
    date: document.getElementById("opp-date").value,
    time: document.getElementById("opp-time").value,
    mode: document.getElementById("opp-mode").value,
    link: document.getElementById("opp-link").value.trim(),
    source: document.getElementById("opp-source").value.trim(),
    postedDate: document.getElementById("opp-posted").value || toDateKey(new Date()),
    notes: document.getElementById("opp-notes").value.trim(),
    updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
  };

  try {
    if (id) {
      await opportunitiesCollection().doc(id).update(data);
      showToast("Opportunity updated.");
    } else {
      data.createdBy = oppCurrentUser.uid;
      data.createdAt = firebase.firestore.FieldValue.serverTimestamp();
      await opportunitiesCollection().add(data);
      showToast("Opportunity added.");
    }
    closeOpportunityModal();
  } catch (err) {
    console.error("Failed to save opportunity:", err);
    showToast("Failed to save opportunity.", true);
  }
});

oppDeleteBtn.addEventListener("click", async () => {
  const id = document.getElementById("opp-id").value;
  if (!id) return;
  if (!confirm("Delete this opportunity?")) return;

  try {
    await opportunitiesCollection().doc(id).delete();
    showToast("Opportunity deleted.");
    closeOpportunityModal();
  } catch (err) {
    console.error("Failed to delete opportunity:", err);
    showToast("Failed to delete opportunity.", true);
  }
});

[oppCityFilterEl, oppExpFilterEl, oppModeFilterEl].forEach((el) => el.addEventListener("change", renderOpportunityList));
oppRoleSearchEl.addEventListener("input", renderOpportunityList);

todayOnlineToggleEl.addEventListener("click", () => {
  todayOnlineOnly = !todayOnlineOnly;
  todayOnlineToggleEl.classList.toggle("active", todayOnlineOnly);
  todayOnlineToggleEl.setAttribute("aria-pressed", String(todayOnlineOnly));
  renderOpportunityList();
});

// --- List / Calendar layout toggle ---

oppLayoutButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    oppLayoutButtons.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    oppLayout = btn.dataset.layout;

    const isCalendar = oppLayout === "calendar";
    opportunitiesListEl.classList.toggle("hidden", isCalendar);
    opportunitiesCalendarContainerEl.classList.toggle("hidden", !isCalendar);
    oppCalendarControlsEl.classList.toggle("hidden", !isCalendar);
    renderOpportunityList();
  });
});

oppCalendarViewButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    oppCalendarViewButtons.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    oppCalendarView = btn.dataset.view;
    renderOpportunityList();
  });
});

function shiftOppCalendarDate(direction) {
  const d = new Date(oppCalendarDate);
  if (oppCalendarView === "month") d.setMonth(d.getMonth() + direction);
  else if (oppCalendarView === "week") d.setDate(d.getDate() + 7 * direction);
  else d.setDate(d.getDate() + direction);
  oppCalendarDate = d;
  renderOpportunityList();
}

oppPrevBtn.addEventListener("click", () => shiftOppCalendarDate(-1));
oppNextBtn.addEventListener("click", () => shiftOppCalendarDate(1));
oppTodayBtn.addEventListener("click", () => {
  oppCalendarDate = new Date();
  renderOpportunityList();
});

seedOpportunitiesBtn.addEventListener("click", async () => {
  if (!oppCurrentUser) return;
  if (allOpportunities.length > 0) {
    const proceed = confirm("There are already opportunities listed. Add sample data anyway?");
    if (!proceed) return;
  }

  try {
    const batch = db.batch();
    SAMPLE_OPPORTUNITIES.forEach((sample) => {
      const ref = opportunitiesCollection().doc();
      batch.set(ref, {
        ...sample,
        date: "",
        time: "",
        postedDate: toDateKey(new Date()),
        createdBy: oppCurrentUser.uid,
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
        updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
      });
    });
    await batch.commit();
    showToast("Sample opportunities added.");
  } catch (err) {
    console.error("Failed to seed opportunities:", err);
    showToast("Failed to load sample data.", true);
  }
});

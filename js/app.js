// App state, Firestore CRUD, modal handling, and wiring calendar + auth together.

let currentUser = null;
let unsubscribeInterviews = null;
let interviews = []; // flat list of { id, company, role, city, date, time, mode, link, notes, status }
let currentView = "month";
let currentDate = new Date();

const calendarContainer = document.getElementById("calendar-container");
const currentRangeEl = document.getElementById("current-range");
const viewButtons = document.querySelectorAll(".view-btn");
const prevBtn = document.getElementById("prev-btn");
const nextBtn = document.getElementById("next-btn");
const todayBtn = document.getElementById("today-btn");
const addInterviewBtn = document.getElementById("add-interview-btn");

const modalOverlay = document.getElementById("interview-modal");
const modalTitle = document.getElementById("modal-title");
const modalCloseBtn = document.getElementById("modal-close-btn");
const interviewForm = document.getElementById("interview-form");
const deleteBtn = document.getElementById("delete-btn");
const toastEl = document.getElementById("toast");

function showToast(message, isError = false) {
  toastEl.textContent = message;
  toastEl.className = `toast ${isError ? "toast-error" : ""}`;
  toastEl.classList.remove("hidden");
  setTimeout(() => toastEl.classList.add("hidden"), 2500);
}

function interviewsCollection() {
  return db.collection("users").doc(currentUser.uid).collection("interviews");
}

function groupByDate(list) {
  const map = {};
  list.forEach((item) => {
    if (!item.date) return;
    if (!map[item.date]) map[item.date] = [];
    map[item.date].push(item);
  });
  return map;
}

function refreshCalendar() {
  currentRangeEl.textContent = formatRangeLabel(currentView, currentDate);
  renderCalendar(currentView, currentDate, groupByDate(interviews), calendarContainer, {
    onDayClick: (date) => openModalForNewDate(date),
    onEventClick: (item) => openModalForEdit(item),
  });
}

function onUserSignedIn(user) {
  currentUser = user;
  if (unsubscribeInterviews) unsubscribeInterviews();

  unsubscribeInterviews = interviewsCollection()
    .orderBy("date", "asc")
    .onSnapshot(
      (snapshot) => {
        interviews = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
        refreshCalendar();
      },
      (err) => {
        console.error("Failed to load interviews:", err);
        showToast("Failed to load interviews.", true);
      }
    );

  startOpportunitiesListener(user);
}

function onUserSignedOut() {
  currentUser = null;
  interviews = [];
  if (unsubscribeInterviews) {
    unsubscribeInterviews();
    unsubscribeInterviews = null;
  }

  stopOpportunitiesListener();
}

// --- Main tab navigation (My Calendar vs Browse Opportunities) ---

const mainTabButtons = document.querySelectorAll(".main-tab-btn");
const calendarPanel = document.getElementById("calendar-panel");
const opportunitiesPanel = document.getElementById("opportunities-panel");

mainTabButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    mainTabButtons.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");

    const tab = btn.dataset.tab;
    calendarPanel.classList.toggle("hidden", tab !== "calendar");
    opportunitiesPanel.classList.toggle("hidden", tab !== "opportunities");
  });
});

// --- View navigation ---

viewButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    viewButtons.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    currentView = btn.dataset.view;
    refreshCalendar();
  });
});

prevBtn.addEventListener("click", () => {
  shiftCurrentDate(-1);
});

nextBtn.addEventListener("click", () => {
  shiftCurrentDate(1);
});

todayBtn.addEventListener("click", () => {
  currentDate = new Date();
  refreshCalendar();
});

function shiftCurrentDate(direction) {
  const d = new Date(currentDate);
  if (currentView === "month") d.setMonth(d.getMonth() + direction);
  else if (currentView === "week") d.setDate(d.getDate() + 7 * direction);
  else d.setDate(d.getDate() + direction);
  currentDate = d;
  refreshCalendar();
}

// --- Modal handling ---

function openModal() {
  modalOverlay.classList.remove("hidden");
}

function closeModal() {
  modalOverlay.classList.add("hidden");
  interviewForm.reset();
  document.getElementById("interview-id").value = "";
}

function openModalForNewDate(date) {
  interviewForm.reset();
  document.getElementById("interview-id").value = "";
  document.getElementById("date").value = toDateKey(date);
  modalTitle.textContent = "Add Interview";
  deleteBtn.classList.add("hidden");
  openModal();
}

function openModalForEdit(item) {
  document.getElementById("interview-id").value = item.id;
  document.getElementById("company").value = item.company || "";
  document.getElementById("role").value = item.role || "";
  document.getElementById("city").value = item.city || "";
  document.getElementById("date").value = item.date || "";
  document.getElementById("time").value = item.time || "";
  document.getElementById("mode").value = item.mode || "Online";
  document.getElementById("link").value = item.link || "";
  document.getElementById("notes").value = item.notes || "";
  document.getElementById("status").value = item.status || "upcoming";
  modalTitle.textContent = "Edit Interview";
  deleteBtn.classList.remove("hidden");
  openModal();
}

addInterviewBtn.addEventListener("click", () => openModalForNewDate(currentDate));
modalCloseBtn.addEventListener("click", closeModal);
modalOverlay.addEventListener("click", (e) => {
  if (e.target === modalOverlay) closeModal();
});

interviewForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const id = document.getElementById("interview-id").value;

  const data = {
    company: document.getElementById("company").value.trim(),
    role: document.getElementById("role").value.trim(),
    city: document.getElementById("city").value.trim(),
    date: document.getElementById("date").value,
    time: document.getElementById("time").value,
    mode: document.getElementById("mode").value,
    link: document.getElementById("link").value.trim(),
    notes: document.getElementById("notes").value.trim(),
    status: document.getElementById("status").value,
    updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
  };

  try {
    if (id) {
      await interviewsCollection().doc(id).update(data);
      showToast("Interview updated.");
    } else {
      data.createdAt = firebase.firestore.FieldValue.serverTimestamp();
      await interviewsCollection().add(data);
      showToast("Interview added.");
    }
    closeModal();
  } catch (err) {
    console.error("Failed to save interview:", err);
    showToast("Failed to save interview.", true);
  }
});

deleteBtn.addEventListener("click", async () => {
  const id = document.getElementById("interview-id").value;
  if (!id) return;
  if (!confirm("Delete this interview?")) return;

  try {
    await interviewsCollection().doc(id).delete();
    showToast("Interview deleted.");
    closeModal();
  } catch (err) {
    console.error("Failed to delete interview:", err);
    showToast("Failed to delete interview.", true);
  }
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !modalOverlay.classList.contains("hidden")) closeModal();
});

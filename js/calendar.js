// Pure rendering logic for month / week / day calendar views.
// No Firebase or DOM-event-wiring for data here — app.js supplies data + callbacks.

const WEEKDAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

function toDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function isSameDay(a, b) {
  return toDateKey(a) === toDateKey(b);
}

function startOfWeek(date) {
  const d = new Date(date);
  d.setDate(d.getDate() - d.getDay());
  d.setHours(0, 0, 0, 0);
  return d;
}

function formatRangeLabel(view, currentDate) {
  if (view === "month") {
    return `${MONTH_NAMES[currentDate.getMonth()]} ${currentDate.getFullYear()}`;
  }
  if (view === "week") {
    const start = startOfWeek(currentDate);
    const end = new Date(start);
    end.setDate(end.getDate() + 6);
    const sameMonth = start.getMonth() === end.getMonth();
    const startLabel = `${MONTH_NAMES[start.getMonth()]} ${start.getDate()}`;
    const endLabel = sameMonth
      ? `${end.getDate()}, ${end.getFullYear()}`
      : `${MONTH_NAMES[end.getMonth()]} ${end.getDate()}, ${end.getFullYear()}`;
    return `${startLabel} - ${endLabel}`;
  }
  return `${MONTH_NAMES[currentDate.getMonth()]} ${currentDate.getDate()}, ${currentDate.getFullYear()}`;
}

function eventPill(item, onEventClick) {
  const pill = document.createElement("div");
  pill.className = `event-pill mode-${(item.mode || "").toLowerCase()}`;
  pill.textContent = `${item.time ? item.time + " " : ""}${item.company} - ${item.role}`;
  pill.title = `${item.company} — ${item.role} (${item.mode || "Online"})`;
  pill.addEventListener("click", (e) => {
    e.stopPropagation();
    onEventClick(item);
  });
  return pill;
}

function renderMonthView(container, currentDate, interviewsByDate, callbacks) {
  const grid = document.createElement("div");
  grid.className = "month-grid";

  WEEKDAY_NAMES.forEach((name) => {
    const head = document.createElement("div");
    head.className = "month-weekday";
    head.textContent = name;
    grid.appendChild(head);
  });

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const firstOfMonth = new Date(year, month, 1);
  const gridStart = startOfWeek(firstOfMonth);
  const today = new Date();

  for (let i = 0; i < 42; i++) {
    const cellDate = new Date(gridStart);
    cellDate.setDate(gridStart.getDate() + i);

    const cell = document.createElement("div");
    cell.className = "month-cell";
    if (cellDate.getMonth() !== month) cell.classList.add("outside-month");
    if (isSameDay(cellDate, today)) cell.classList.add("today");

    const dateLabel = document.createElement("div");
    dateLabel.className = "cell-date";
    dateLabel.textContent = cellDate.getDate();
    cell.appendChild(dateLabel);

    const key = toDateKey(cellDate);
    const items = interviewsByDate[key] || [];
    items.forEach((item) => cell.appendChild(eventPill(item, callbacks.onEventClick)));

    cell.addEventListener("click", () => callbacks.onDayClick(cellDate));
    grid.appendChild(cell);
  }

  container.appendChild(grid);
}

function renderWeekView(container, currentDate, interviewsByDate, callbacks) {
  const grid = document.createElement("div");
  grid.className = "week-grid";

  const start = startOfWeek(currentDate);
  const today = new Date();

  for (let i = 0; i < 7; i++) {
    const dayDate = new Date(start);
    dayDate.setDate(start.getDate() + i);

    const col = document.createElement("div");
    col.className = "week-col";
    if (isSameDay(dayDate, today)) col.classList.add("today");

    const head = document.createElement("div");
    head.className = "week-col-head";
    head.textContent = `${WEEKDAY_NAMES[dayDate.getDay()]} ${dayDate.getDate()}`;
    col.appendChild(head);

    const key = toDateKey(dayDate);
    const items = (interviewsByDate[key] || []).slice().sort((a, b) =>
      (a.time || "").localeCompare(b.time || "")
    );
    const body = document.createElement("div");
    body.className = "week-col-body";
    items.forEach((item) => body.appendChild(eventPill(item, callbacks.onEventClick)));
    col.appendChild(body);

    col.addEventListener("click", () => callbacks.onDayClick(dayDate));
    grid.appendChild(col);
  }

  container.appendChild(grid);
}

function renderDayView(container, currentDate, interviewsByDate, callbacks) {
  const wrapper = document.createElement("div");
  wrapper.className = "day-view";

  const key = toDateKey(currentDate);
  const items = (interviewsByDate[key] || []).slice().sort((a, b) =>
    (a.time || "").localeCompare(b.time || "")
  );

  if (items.length === 0) {
    const empty = document.createElement("div");
    empty.className = "day-empty";
    empty.textContent = "No interviews scheduled for this day.";
    wrapper.appendChild(empty);
  } else {
    items.forEach((item) => {
      const row = document.createElement("div");
      row.className = `day-row mode-${(item.mode || "").toLowerCase()}`;

      const timeEl = document.createElement("div");
      timeEl.className = "day-row-time";
      timeEl.textContent = item.time || "--:--";

      const details = document.createElement("div");
      details.className = "day-row-details";

      const title = document.createElement("div");
      title.className = "day-row-title";
      title.textContent = `${item.company} — ${item.role}`;

      const metaParts = [item.city || "", item.mode || "Online", item.experience, item.status].filter(Boolean);
      const meta = document.createElement("div");
      meta.className = "day-row-meta";
      meta.textContent = metaParts.join(" • ");

      details.appendChild(title);
      details.appendChild(meta);
      row.appendChild(timeEl);
      row.appendChild(details);
      row.addEventListener("click", () => callbacks.onEventClick(item));
      wrapper.appendChild(row);
    });
  }

  container.appendChild(wrapper);
}

function renderCalendar(view, currentDate, interviewsByDate, container, callbacks) {
  container.innerHTML = "";
  if (view === "month") renderMonthView(container, currentDate, interviewsByDate, callbacks);
  else if (view === "week") renderWeekView(container, currentDate, interviewsByDate, callbacks);
  else renderDayView(container, currentDate, interviewsByDate, callbacks);
}

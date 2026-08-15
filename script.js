(function () {
  "use strict";

  /* ---------- Drawer nav ---------- */
  var drawer = document.getElementById("drawer");
  var overlay = document.getElementById("drawerOverlay");
  var openBtn = document.getElementById("drawerOpen");
  var closeBtn = document.getElementById("drawerClose");

  function openDrawer() {
    drawer.classList.add("open");
    overlay.classList.add("open");
    drawer.setAttribute("aria-hidden", "false");
    openBtn.setAttribute("aria-expanded", "true");
  }
  function closeDrawer() {
    drawer.classList.remove("open");
    overlay.classList.remove("open");
    drawer.setAttribute("aria-hidden", "true");
    openBtn.setAttribute("aria-expanded", "false");
  }
  openBtn.addEventListener("click", openDrawer);
  closeBtn.addEventListener("click", closeDrawer);
  overlay.addEventListener("click", closeDrawer);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeDrawer(); });
  Array.prototype.forEach.call(document.querySelectorAll(".drawer-link"), function (a) {
    a.addEventListener("click", closeDrawer);
  });

  /* ---------- Toast ---------- */
  var toastEl = document.getElementById("toast");
  var toastTimer = null;
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove("show"); }, 3800);
  }

  /* ---------- Shared date/slot helpers ---------- */
  var OPEN_START_MIN = 9 * 60;
  var OPEN_END_MIN = 17 * 60 + 30;
  var STORAGE_KEY = "petitParleurBookingsV2";

  function loadBooked() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}; } catch (e) { return {}; }
  }
  function saveBooked(data) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch (e) {}
  }
  var userHeld = loadBooked(); // { "YYYY-MM-DD": [ startMin, ... ] } slots this visitor has requested (pending)

  function seedRandom(seedStr) {
    var h = 0;
    for (var i = 0; i < seedStr.length; i++) { h = (h * 31 + seedStr.charCodeAt(i)) >>> 0; }
    return function () { h = (h * 1664525 + 1013904223) >>> 0; return h / 4294967296; };
  }
  function fmtDateKey(d) {
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function minutesToLabel(mins) {
    var h = Math.floor(mins / 60), m = mins % 60;
    var ampm = h >= 12 ? "PM" : "AM";
    var h12 = h % 12 === 0 ? 12 : h % 12;
    return h12 + (m === 0 ? "" : ":" + String(m).padStart(2, "0")) + " " + ampm;
  }
  // status: 'available' | 'pending' | 'confirmed'
  function getDaySlots(dateKey) {
    var rand = seedRandom(dateKey);
    var slots = [];
    for (var t = OPEN_START_MIN; t <= OPEN_END_MIN; t += 30) {
      var r = rand();
      var status = "available";
      if (r < 0.2) status = "confirmed";
      else if (r < 0.3) status = "pending";
      slots.push({ start: t, label: minutesToLabel(t), status: status });
    }
    return slots;
  }
  function dayHasAvailability(dateKey) {
    return getDaySlots(dateKey).some(function (s) { return s.status === "available"; });
  }
  function isRangeAvailable(dateKey, startMin, durationMin) {
    var slots = getDaySlots(dateKey);
    var held = userHeld[dateKey] || [];
    for (var t = startMin; t < startMin + durationMin; t += 30) {
      var def = slots.find(function (s) { return s.start === t; });
      if (!def || def.status !== "available") return false;
      if (held.indexOf(t) !== -1) return false;
    }
    return true;
  }
  function holdRange(dateKey, startMin, durationMin) {
    if (!userHeld[dateKey]) userHeld[dateKey] = [];
    for (var t = startMin; t < startMin + durationMin; t += 30) userHeld[dateKey].push(t);
    saveBooked(userHeld);
  }

  /* ---------- Monthly calendar ---------- */
  var DOW = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
  var MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var today = new Date(); today.setHours(0, 0, 0, 0);
  var viewYear = today.getFullYear();
  var viewMonth = today.getMonth();
  var selectedDateKey = null;

  var calGrid = document.getElementById("calGrid");
  var calMonthLabel = document.getElementById("calMonthLabel");
  var calPrev = document.getElementById("calPrev");
  var calNext = document.getElementById("calNext");

  function renderCalendar() {
    calGrid.innerHTML = "";
    calMonthLabel.textContent = MONTH_NAMES[viewMonth] + " " + viewYear;

    DOW.forEach(function (d) {
      var el = document.createElement("div");
      el.className = "cal-dow";
      el.textContent = d;
      calGrid.appendChild(el);
    });

    var firstOfMonth = new Date(viewYear, viewMonth, 1);
    var startOffset = firstOfMonth.getDay();
    var daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    for (var i = 0; i < startOffset; i++) {
      var empty = document.createElement("div");
      empty.className = "cal-day empty";
      calGrid.appendChild(empty);
    }

    for (var day = 1; day <= daysInMonth; day++) {
      var d = new Date(viewYear, viewMonth, day);
      var key = fmtDateKey(d);
      var isPast = d < today;
      var isSunday = d.getDay() === 0;
      var closed = isPast || isSunday;

      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cal-day" + (closed ? " closed" : "") + (key === selectedDateKey ? " selected" : "");
      btn.disabled = closed;

      var numSpan = document.createElement("span");
      numSpan.textContent = day;
      btn.appendChild(numSpan);

      if (!closed) {
        var dot = document.createElement("span");
        dot.className = "avail-dot";
        dot.style.background = dayHasAvailability(key) ? "#3f8f5f" : "#d4577a";
        btn.appendChild(dot);
        btn.addEventListener("click", function (k) {
          return function () { selectedDateKey = k; renderCalendar(); renderSlots(); };
        }(key));
      }
      calGrid.appendChild(btn);
    }
  }
  calPrev.addEventListener("click", function () {
    viewMonth--; if (viewMonth < 0) { viewMonth = 11; viewYear--; }
    renderCalendar();
  });
  calNext.addEventListener("click", function () {
    viewMonth++; if (viewMonth > 11) { viewMonth = 0; viewYear++; }
    renderCalendar();
  });

  /* ---------- Duration selector ---------- */
  var durationRow = document.getElementById("durationRow");
  var selectedDuration = 90;
  var durationLabels = { 60: "1 hour", 90: "1.5 hours", 120: "2 hours" };
  var durationPrices = { 60: 35, 90: 52.5, 120: 70 };
  Array.prototype.forEach.call(durationRow.querySelectorAll(".dur-pill"), function (btn) {
    btn.addEventListener("click", function () {
      Array.prototype.forEach.call(durationRow.querySelectorAll(".dur-pill"), function (b) { b.classList.remove("selected"); });
      btn.classList.add("selected");
      selectedDuration = parseInt(btn.dataset.mins, 10);
      renderSlots();
    });
  });

  /* ---------- Slot grid ---------- */
  var slotGrid = document.getElementById("slotGrid");
  var selectedStartMin = null;
  var summaryBox = document.getElementById("summaryBox");
  var confirmBtn = document.getElementById("confirmBtn");

  function renderSlots() {
    slotGrid.innerHTML = "";
    selectedStartMin = null;
    updateSummary();
    if (!selectedDateKey) {
      var msg = document.createElement("p");
      msg.className = "slot-empty";
      msg.textContent = "Pick a date on the calendar above to see times.";
      slotGrid.appendChild(msg);
      return;
    }
    var slots = getDaySlots(selectedDateKey);
    var anyFree = false;
    slots.forEach(function (slot) {
      if (slot.start + selectedDuration > OPEN_END_MIN + 30) return;
      var free = isRangeAvailable(selectedDateKey, slot.start, selectedDuration);
      if (free) anyFree = true;
      var btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = slot.label;
      var cls = "slot-btn";
      if (slot.status === "pending") cls += " pending";
      btn.className = cls;
      btn.disabled = !free;
      if (!free && slot.status !== "pending") btn.title = "Unavailable";
      if (free) {
        btn.addEventListener("click", function () {
          selectedStartMin = slot.start;
          Array.prototype.forEach.call(slotGrid.querySelectorAll(".slot-btn"), function (b) { b.classList.remove("selected"); });
          btn.classList.add("selected");
          updateSummary();
        });
      }
      slotGrid.appendChild(btn);
    });
    if (!anyFree) {
      var empty = document.createElement("p");
      empty.className = "slot-empty";
      empty.textContent = "No " + durationLabels[selectedDuration] + " openings left on this date — try another date or a shorter duration.";
      slotGrid.appendChild(empty);
    }
  }

  function updateSummary() {
    if (selectedDateKey && selectedStartMin !== null) {
      var d = new Date(selectedDateKey + "T00:00:00");
      var dateLabel = d.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
      document.getElementById("sumDate").textContent = dateLabel;
      document.getElementById("sumTime").textContent = minutesToLabel(selectedStartMin) + " – " + minutesToLabel(selectedStartMin + selectedDuration);
      document.getElementById("sumDuration").textContent = durationLabels[selectedDuration];
      document.getElementById("sumTotal").textContent = "$" + durationPrices[selectedDuration].toFixed(2) + " CAD";
      summaryBox.hidden = false;
      confirmBtn.disabled = false;
      confirmBtn.textContent = "Submit booking request";
    } else {
      summaryBox.hidden = true;
      confirmBtn.disabled = true;
      confirmBtn.textContent = "Select a date and time to continue";
    }
  }

  renderCalendar();
  renderSlots();

  /* ---------- Booking form submit ---------- */
  var bookingForm = document.getElementById("bookingForm");
  var myBookingsWrap = document.getElementById("myBookings");
  var myBookingsList = document.getElementById("myBookingsList");
  var sessionRequests = [];

  bookingForm.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!selectedDateKey || selectedStartMin === null) return;

    var studentFirst = document.getElementById("studentFirst");
    var parentName = document.getElementById("parentName");
    var parentEmail = document.getElementById("parentEmail");

    if (!studentFirst.value.trim()) { studentFirst.focus(); showToast("Please enter your student's first name."); return; }
    if (!parentName.value.trim()) { parentName.focus(); showToast("Please enter your name."); return; }
    if (!parentEmail.value || !parentEmail.checkValidity()) { parentEmail.focus(); showToast("Please enter a valid email."); return; }

    if (!isRangeAvailable(selectedDateKey, selectedStartMin, selectedDuration)) {
      showToast("Sorry, that slot was just taken. Please pick another.");
      renderSlots();
      return;
    }
    holdRange(selectedDateKey, selectedStartMin, selectedDuration);

    var d = new Date(selectedDateKey + "T00:00:00");
    var dateLabel = d.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
    var whenLabel = dateLabel + ", " + minutesToLabel(selectedStartMin) + "–" + minutesToLabel(selectedStartMin + selectedDuration);
    var amountLabel = "$" + durationPrices[selectedDuration].toFixed(2) + " CAD";

    sessionRequests.push({ when: whenLabel, student: studentFirst.value.trim() });
    renderMyBookings();
    openConfirmationModal(parentEmail.value, whenLabel, durationLabels[selectedDuration], amountLabel);

    selectedStartMin = null;
    renderCalendar();
    renderSlots();
    bookingForm.reset();
  });

  function renderMyBookings() {
    if (!sessionRequests.length) { myBookingsWrap.hidden = true; return; }
    myBookingsWrap.hidden = false;
    myBookingsList.innerHTML = "";
    sessionRequests.forEach(function (b) {
      var chip = document.createElement("div");
      chip.className = "booking-chip";
      chip.innerHTML = '<span class="who">' + b.student + ' \u2014 ' + b.when + '</span><span class="status-pill pending">Pending review</span>';
      myBookingsList.appendChild(chip);
    });
  }

  /* ---------- Confirmation modal ---------- */
  var modalOverlay = document.getElementById("modalOverlay");
  function openConfirmationModal(email, when, duration, amount) {
    document.getElementById("modalEmail1").textContent = email;
    document.getElementById("modalEmail2").textContent = email;
    document.getElementById("modalWhen").textContent = when;
    document.getElementById("modalDuration").textContent = duration;
    document.getElementById("modalAmount").textContent = amount;
    modalOverlay.classList.add("open");
    document.getElementById("modalOk").focus();
  }
  function closeModal() { modalOverlay.classList.remove("open"); }
  document.getElementById("modalClose").addEventListener("click", closeModal);
  document.getElementById("modalOk").addEventListener("click", closeModal);
  modalOverlay.addEventListener("click", function (e) { if (e.target === modalOverlay) closeModal(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeModal(); });

  /* ---------- Inquire form ---------- */
  var inquireForm = document.getElementById("inquireForm");
  inquireForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var name = document.getElementById("inqName");
    var email = document.getElementById("inqEmail");
    var message = document.getElementById("inqMessage");
    if (!name.value || !email.checkValidity() || !message.value) {
      showToast("Please fill in your name, email, and a short message.");
      return;
    }
    showToast("Thanks, " + name.value.split(" ")[0] + "! Your message is on its way.");
    inquireForm.reset();
  });

})();

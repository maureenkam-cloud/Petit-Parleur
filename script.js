(function () {
  "use strict";

  /* ---------- Mobile nav ---------- */
  var navToggle = document.getElementById("navToggle");
  var navLinks = document.getElementById("navLinks");
  navToggle.addEventListener("click", function () {
    var open = navLinks.classList.toggle("open");
    navToggle.setAttribute("aria-expanded", open ? "true" : "false");
  });
  Array.prototype.forEach.call(navLinks.querySelectorAll("a"), function (a) {
    a.addEventListener("click", function () {
      navLinks.classList.remove("open");
      navToggle.setAttribute("aria-expanded", "false");
    });
  });

  /* Active link highlight on scroll */
  var sections = ["home", "program", "about", "pricing", "booking", "inquire"];
  var navLinkEls = document.querySelectorAll(".nav-link");
  function updateActiveLink() {
    var pos = window.scrollY + 120;
    var current = sections[0];
    sections.forEach(function (id) {
      var el = document.getElementById(id);
      if (el && el.offsetTop <= pos) current = id;
    });
    navLinkEls.forEach(function (a) {
      a.classList.toggle("active", a.getAttribute("href") === "#" + current);
    });
  }
  window.addEventListener("scroll", updateActiveLink, { passive: true });
  updateActiveLink();

  /* ---------- Toast ---------- */
  var toastEl = document.getElementById("toast");
  var toastTimer = null;
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove("show"); }, 3800);
  }

  /* ---------- Booking data model ---------- */
  var DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  var OPEN_START_MIN = 9 * 60;   // 9:00am
  var OPEN_END_MIN = 17 * 60 + 30; // last start 5:30pm
  var STORAGE_KEY = "petitParleurBookings";

  function loadBooked() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
    } catch (e) { return {}; }
  }
  function saveBooked(data) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch (e) {}
  }
  var bookedSlots = loadBooked(); // { "YYYY-MM-DD": [ "09:00", "09:30", ... booked start-times ] }

  // Deterministic pseudo-random "already booked" seed slots so the calendar feels alive
  function seedRandom(seedStr) {
    var h = 0;
    for (var i = 0; i < seedStr.length; i++) { h = (h * 31 + seedStr.charCodeAt(i)) >>> 0; }
    return function () {
      h = (h * 1664525 + 1013904223) >>> 0;
      return h / 4294967296;
    };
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

  function getDaySlots(dateKey) {
    // returns array of { start: minutes, label, seedBooked: bool }
    var rand = seedRandom(dateKey);
    var slots = [];
    for (var t = OPEN_START_MIN; t <= OPEN_END_MIN; t += 30) {
      var seedBooked = rand() < 0.28; // ~28% pre-booked, for realism
      slots.push({ start: t, label: minutesToLabel(t), seedBooked: seedBooked });
    }
    return slots;
  }

  function isSlotRangeFree(dateKey, startMin, durationMin) {
    var slots = getDaySlots(dateKey);
    var userBooked = bookedSlots[dateKey] || [];
    var neededStarts = [];
    for (var t = startMin; t < startMin + durationMin; t += 30) neededStarts.push(t);
    return neededStarts.every(function (t) {
      var slotDef = slots.find(function (s) { return s.start === t; });
      if (!slotDef) return false; // outside open hours
      if (slotDef.seedBooked) return false;
      if (userBooked.indexOf(t) !== -1) return false;
      return true;
    });
  }

  function markRangeBooked(dateKey, startMin, durationMin) {
    if (!bookedSlots[dateKey]) bookedSlots[dateKey] = [];
    for (var t = startMin; t < startMin + durationMin; t += 30) bookedSlots[dateKey].push(t);
    saveBooked(bookedSlots);
  }

  /* ---------- Build date scroller (next 14 days) ---------- */
  var dateScroller = document.getElementById("dateScroller");
  var today = new Date();
  today.setHours(0, 0, 0, 0);
  var dateButtons = [];
  var selectedDateKey = null;

  for (var i = 0; i < 14; i++) {
    var d = new Date(today);
    d.setDate(d.getDate() + i);
    var isSunday = d.getDay() === 0;
    var key = fmtDateKey(d);
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "date-pill" + (isSunday ? " closed" : "");
    btn.setAttribute("role", "option");
    btn.disabled = isSunday;
    btn.innerHTML = '<span class="dow">' + DAY_NAMES[d.getDay()] + '</span><span class="num">' + d.getDate() + '</span>';
    btn.addEventListener("click", function (dateKey, el) {
      return function () {
        selectedDateKey = dateKey;
        dateButtons.forEach(function (b) { b.el.classList.remove("selected"); });
        el.classList.add("selected");
        renderSlots();
      };
    }(key, btn));
    dateScroller.appendChild(btn);
    dateButtons.push({ el: btn, key: key, isSunday: isSunday });
  }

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
    if (!selectedDateKey) return;
    var slots = getDaySlots(selectedDateKey);
    var anyFree = false;
    slots.forEach(function (slot) {
      // a slot is only offered as a *start* time if the full duration fits before closing
      if (slot.start + selectedDuration > OPEN_END_MIN + 30) return;
      var free = isSlotRangeFree(selectedDateKey, slot.start, selectedDuration);
      if (free) anyFree = true;
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "slot-btn";
      btn.textContent = slot.label;
      btn.disabled = !free;
      btn.setAttribute("role", "option");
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
      var msg = document.createElement("p");
      msg.className = "slot-empty";
      msg.textContent = "No " + durationLabels[selectedDuration] + " openings left on this date — try another date or a shorter duration.";
      slotGrid.appendChild(msg);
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
      confirmBtn.textContent = "Confirm & book this session";
    } else {
      summaryBox.hidden = true;
      confirmBtn.disabled = true;
      confirmBtn.textContent = "Select a date and time to continue";
    }
  }

  // auto-select first open day now that renderSlots/updateSummary exist
  var firstOpen = dateButtons.find(function (b) { return !b.isSunday; });
  if (firstOpen) { firstOpen.el.click(); }

  /* ---------- Booking form submit ---------- */
  var bookingForm = document.getElementById("bookingForm");
  var myBookingsWrap = document.getElementById("myBookings");
  var myBookingsList = document.getElementById("myBookingsList");
  var sessionBookings = [];

  bookingForm.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!selectedDateKey || selectedStartMin === null) return;
    var emailInput = document.getElementById("parentEmail");
    if (!emailInput.value || !emailInput.checkValidity()) {
      emailInput.focus();
      showToast("Please enter a valid email to confirm your booking.");
      return;
    }
    if (!isSlotRangeFree(selectedDateKey, selectedStartMin, selectedDuration)) {
      showToast("Sorry, that slot was just taken. Please pick another.");
      renderSlots();
      return;
    }
    markRangeBooked(selectedDateKey, selectedStartMin, selectedDuration);

    var d = new Date(selectedDateKey + "T00:00:00");
    var dateLabel = d.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
    var whenLabel = dateLabel + ", " + minutesToLabel(selectedStartMin) + "–" + minutesToLabel(selectedStartMin + selectedDuration);
    var amountLabel = "$" + durationPrices[selectedDuration].toFixed(2) + " CAD";

    sessionBookings.push({ when: whenLabel, amount: amountLabel, email: emailInput.value });
    renderMyBookings();
    openConfirmationModal(emailInput.value, whenLabel, durationLabels[selectedDuration], amountLabel);

    // reset selection so a parent can book another slot right away
    selectedStartMin = null;
    renderSlots();
    bookingForm.reset();
  });

  function renderMyBookings() {
    if (!sessionBookings.length) { myBookingsWrap.hidden = true; return; }
    myBookingsWrap.hidden = false;
    myBookingsList.innerHTML = "";
    sessionBookings.forEach(function (b) {
      var chip = document.createElement("div");
      chip.className = "booking-chip";
      chip.innerHTML = '<span class="who">' + b.when + '</span><span class="status">Confirmed</span>';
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
    showToast("Thanks, " + name.value.split(" ")[0] + "! Your message is on its way — expect a reply by email soon.");
    inquireForm.reset();
  });

})();

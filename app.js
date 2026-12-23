const ROWS = ["A", "B", "C", "D", "E", "F"];
const PODS = [
  [1, 2, 3, 4],
  [5, 6, 7, 8],
  [9, 10, 11, 12],
  [13, 14, 15, 16],
];

// Consistently blocked (選択不可) in Screen 10 across all 4DX2D shows
const BLOCKED_SEATS = new Set([
  "C1", "C2", "C3", "C4",
  "D9", "D10", "D11", "D12",
]);

// Source: unitedcinemas.jp/canalcity/daily.php (checked 2026-12-23)
// availableCount: null = tickets not on sale yet, so seat availability is unknown
const SHOWTIMES = [
  {
    id: "sat-dub-pm",
    dateIso: "2026-12-26",
    dayLabel: "Thứ Bảy, 26/12/2026",
    time: "15:05 – 17:51",
    formatKey: "dub",
    formatLabel: "Lồng tiếng Nhật (吹替)",
    shortFormat: "4DX2D Lồng tiếng (吹替)",
    badge: "✨ Giờ đẹp nhất",
    badgeWarn: false,
    availableCount: null,
    note: "Suất chiều thứ Bảy, xem xong vừa kịp đi ăn tối.",
    bestPair: ["E7", "E8"],
    sold: [],
  },
  {
    id: "sat-sub-night",
    dateIso: "2026-12-26",
    dayLabel: "Thứ Bảy, 26/12/2026",
    time: "21:30 – 00:16",
    formatKey: "sub",
    formatLabel: "Phụ đề Nhật (字幕) • Tiếng Anh gốc",
    shortFormat: "4DX2D Phụ đề (字幕)",
    badge: "Suất khuya",
    badgeWarn: true,
    availableCount: null,
    note: "Bản tiếng Anh gốc duy nhất trong ngày; tan lúc 00:16 rạng sáng, nhớ tính đường về.",
    bestPair: ["E7", "E8"],
    sold: [],
  },
  {
    id: "sun-dub-pm",
    dateIso: "2026-12-27",
    dayLabel: "Chủ Nhật, 27/12/2026",
    time: "15:05 – 17:51",
    formatKey: "dub",
    formatLabel: "Lồng tiếng Nhật (吹替)",
    shortFormat: "4DX2D Lồng tiếng (吹替)",
    badge: "Suất chiều",
    badgeWarn: false,
    availableCount: null,
    note: "Suất chiều Chủ Nhật, về sớm nghỉ ngơi thoải mái.",
    bestPair: ["E7", "E8"],
    sold: [],
  },
  {
    id: "sun-sub-night",
    dateIso: "2026-12-27",
    dayLabel: "Chủ Nhật, 27/12/2026",
    time: "21:30 – 00:16",
    formatKey: "sub",
    formatLabel: "Phụ đề Nhật (字幕) • Tiếng Anh gốc",
    shortFormat: "4DX2D Phụ đề (字幕)",
    badge: "Suất khuya",
    badgeWarn: true,
    availableCount: null,
    note: "Bản tiếng Anh gốc duy nhất trong ngày; tan lúc 00:16 rạng sáng thứ Hai.",
    bestPair: ["E7", "E8"],
    sold: [],
  },
  {
    id: "sat-dub-am",
    dateIso: "2026-12-26",
    dayLabel: "Thứ Bảy, 26/12/2026",
    time: "08:45 – 11:31",
    formatKey: "dub",
    formatLabel: "Lồng tiếng Nhật (吹替)",
    shortFormat: "4DX2D Lồng tiếng (吹替)",
    badge: "Suất sáng sớm",
    badgeWarn: false,
    availableCount: null,
    note: "Dậy sớm xem phim, xong là vừa giờ ăn trưa.",
    bestPair: ["E7", "E8"],
    sold: [],
  },
  {
    id: "sun-dub-am",
    dateIso: "2026-12-27",
    dayLabel: "Chủ Nhật, 27/12/2026",
    time: "08:45 – 11:31",
    formatKey: "dub",
    formatLabel: "Lồng tiếng Nhật (吹替)",
    shortFormat: "4DX2D Lồng tiếng (吹替)",
    badge: "Suất sáng sớm",
    badgeWarn: false,
    availableCount: null,
    note: "Suất sáng Chủ Nhật, còn nguyên buổi chiều đi chơi tiếp.",
    bestPair: ["E7", "E8"],
    sold: [],
  },
];

const SHY_LINES = [
  "Ủa ai cho đi với anh SÁNG? Chọn lại 'OK luôn Ní' đi nè 😤",
  "Nút này bị lỗi rồi, không bấm được đâu nha! 😂",
  "Chạy tiếp nè, đừng hòng bấm trúng 🏃‍♂️💨",
  "Anh SÁNG bận rồi, đi xem Avengers 4DX với tui mới vui chứ! ♥",
  "Thôi bấm 'OK luôn Ní' đi mà, để tui bao bắp nước luôn đó 🥺",
];

const state = {
  filter: "all",
  selectedShowtimeId: SHOWTIMES[0].id,
  selectedSeats: [...SHOWTIMES[0].bestPair],
  selectedExtras: new Set(["Bắp phô mai & Nước ngọt"]),
  shyClicks: 0,
  confirmed: false,
};

// DOM references
const showtimeGrid = document.getElementById("showtimeGrid");
const seatMapEl = document.getElementById("seatMap");
const seatMapScroll = document.getElementById("seatMapScroll");
const activeShowtimePill = document.getElementById("activeShowtimePill");
const seatFeedback = document.getElementById("seatFeedback");
const summaryShowtime = document.getElementById("summaryShowtime");
const summarySeats = document.getElementById("summarySeats");
const loveNoteInput = document.getElementById("loveNote");
const confirmToast = document.getElementById("confirmToast");
const shyMessage = document.getElementById("shyMessage");

function getCurrentShowtime() {
  return SHOWTIMES.find((s) => s.id === state.selectedShowtimeId) || SHOWTIMES[0];
}

function isPrimeSeat(row, col) {
  return ["C", "D", "E", "F"].includes(row) && col >= 5 && col <= 12;
}

function sortSeatIds(seats) {
  return [...seats].sort((a, b) => {
    const rowDiff = a.charCodeAt(0) - b.charCodeAt(0);
    if (rowDiff !== 0) return rowDiff;
    return parseInt(a.slice(1), 10) - parseInt(b.slice(1), 10);
  });
}

function renderShowtimes() {
  const filtered = SHOWTIMES.filter(
    (s) => state.filter === "all" || s.formatKey === state.filter
  );

  showtimeGrid.innerHTML = filtered
    .map((show) => {
      const isSelected = show.id === state.selectedShowtimeId;
      return `
        <button
          type="button"
          class="showtime-card ${isSelected ? "selected" : ""}"
          data-id="${show.id}"
          aria-pressed="${isSelected}"
        >
          <div class="showtime-top">
            <span class="showtime-day">${show.dayLabel}</span>
            <span class="showtime-badge ${show.badgeWarn ? "warn" : ""}">${show.badge}</span>
          </div>
          <div class="showtime-time">${show.time}</div>
          <div class="showtime-meta-row">
            <span class="format-pill ${show.formatKey}">${show.formatLabel}</span>
            <span class="seats-count">${show.availableCount === null ? "Chưa mở bán vé" : `Còn ${show.availableCount}/88 ghế`}</span>
          </div>
          <p class="showtime-note">${show.note}</p>
        </button>
      `;
    })
    .join("");

  showtimeGrid.querySelectorAll(".showtime-card").forEach((card) => {
    card.addEventListener("click", () => {
      const nextId = card.dataset.id;
      if (nextId === state.selectedShowtimeId) return;
      state.selectedShowtimeId = nextId;
      const nextShow = getCurrentShowtime();
      state.selectedSeats = [...nextShow.bestPair];
      state.confirmed = false;
      renderShowtimes();
      renderSeatMap();
      updateTicket();
      seatFeedback.textContent = `Đã gợi ý sẵn cặp ghế đẹp ${state.selectedSeats.join(" & ")} cho suất ${nextShow.time} ✨`;
    });
  });
}

function renderSeatMap() {
  const show = getCurrentShowtime();
  const soldSet = new Set(show.sold);

  activeShowtimePill.textContent = `${show.dayLabel} • ${show.time} • ${show.shortFormat}`;

  seatMapEl.innerHTML = "";

  ROWS.forEach((row) => {
    const rowEl = document.createElement("div");
    rowEl.className = "seat-row";

    const leftLabel = document.createElement("span");
    leftLabel.className = "row-label";
    leftLabel.textContent = row;
    rowEl.appendChild(leftLabel);

    PODS.forEach((pod, podIdx) => {
      const podEl = document.createElement("div");
      podEl.className = `pod-group ${podIdx === 1 || podIdx === 2 ? "center-pod" : ""}`;

      pod.forEach((col) => {
        const seatId = `${row}${col}`;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "seat-btn";
        btn.textContent = col;
        btn.dataset.seat = seatId;

        const isBlocked = BLOCKED_SEATS.has(seatId);
        const isSold = soldSet.has(seatId);
        const isSelected = state.selectedSeats.includes(seatId);
        const prime = isPrimeSeat(row, col);

        if (isBlocked) {
          btn.classList.add("is-blocked");
          btn.disabled = true;
          btn.title = `${seatId} — Khóa (選択不可)`;
        } else if (isSold) {
          btn.classList.add("is-sold");
          btn.disabled = true;
          btn.title = `${seatId} — Đã có người đặt`;
        } else {
          if (prime) btn.classList.add("is-prime");
          if (isSelected) btn.classList.add("is-selected");
          btn.title = prime
            ? `${seatId} — Vị trí trung tâm đẹp nhất`
            : `${seatId} — Ghế trống`;

          btn.addEventListener("click", () => toggleSeat(seatId, row, col));
        }

        podEl.appendChild(btn);
      });

      rowEl.appendChild(podEl);
    });

    const rightLabel = document.createElement("span");
    rightLabel.className = "row-label";
    rightLabel.textContent = row;
    rowEl.appendChild(rightLabel);

    seatMapEl.appendChild(rowEl);
  });
}

function toggleSeat(seatId, row, col) {
  state.confirmed = false;
  const idx = state.selectedSeats.indexOf(seatId);
  if (idx >= 0) {
    state.selectedSeats.splice(idx, 1);
    seatFeedback.textContent = state.selectedSeats.length
      ? `Đang chọn ghế ${sortSeatIds(state.selectedSeats).join(" & ")}. Chọn thêm 1 ghế nữa nhé!`
      : "Bạn hãy bấm chọn 2 ghế mình thích trên sơ đồ nhé.";
  } else {
    if (state.selectedSeats.length >= 2) {
      // Replace the oldest selected seat so choosing a new pair feels effortless
      state.selectedSeats.shift();
    }
    state.selectedSeats.push(seatId);
    const sorted = sortSeatIds(state.selectedSeats);
    const quality = isPrimeSeat(row, col) ? " (góc nhìn trung tâm cực đẹp!)" : "";
    seatFeedback.textContent = `Đã chọn: ${sorted.join(" & ")}${quality}`;
  }

  renderSeatMap();
  updateTicket();
}

function updateTicket() {
  const show = getCurrentShowtime();
  const sortedSeats = sortSeatIds(state.selectedSeats);

  summaryShowtime.textContent = `${show.dayLabel} • ${show.time} (${show.shortFormat})`;
  summarySeats.textContent = sortedSeats.length
    ? `${sortedSeats.join(" & ")} (${sortedSeats.length} ghế)`
    : "Chưa chọn ghế";

  if (!state.confirmed && confirmDateBtn) {
    confirmDateBtn.classList.remove("is-confirmed");
    confirmDateBtn.textContent = "Chốt kèo này luôn ♥";
  }
}

// Direct U-ONLINE ticket page for one showing. Seats cannot be preselected by URL.
// Before tickets go on sale the cinema redirects this link to its home page.
const BOOKING_MOVIE_CODES = { sub: "25704", dub: "25705" };

function buildBookingUrl(show) {
  const date = show.dateIso.replaceAll("-", "");
  const start = show.time.slice(0, 5).replace(":", "");
  const params = new URLSearchParams({
    tc: "014", // Canal City 13
    sd: date,
    sc: "010", // Screen 10
    st: `${date}${start}00`,
    mc: BOOKING_MOVIE_CODES[show.formatKey],
  });
  return `https://www.unitedcinemas.jp/all/cc.php?${params}`;
}

function buildReplyMessage() {
  const show = getCurrentShowtime();
  const sortedSeats = sortSeatIds(state.selectedSeats);
  const note = loveNoteInput ? loveNoteInput.value.trim() : "";

  const lines = [
    "Chốt kèo đi xem Avengers: Doomsday (4DX2D) nha! ♥",
    "• Rạp: United Cinemas Canal City 13 (Screen 10)",
    `• Thời gian: ${show.dayLabel} | ${show.time}`,
    `• Phiên bản: ${show.shortFormat}`,
    `• Ghế chọn: ${sortedSeats.length ? sortedSeats.join(" & ") : "Để tui chọn giúp"}`,
  ];

  if (note) {
    lines.push(`• Lời nhắn: ${note}`);
  }

  return lines.join("\n");
}

// Celebratory romantic confetti animation
function launchConfetti() {
  const canvas = document.getElementById("confettiCanvas");
  const ctx = canvas.getContext("2d");
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;

  const colors = ["#ff5c8a", "#f48fb1", "#f0c987", "#ffffff", "#86efac"];
  const particles = Array.from({ length: 90 }, () => ({
    x: Math.random() * canvas.width,
    y: -20 - Math.random() * 180,
    size: 5 + Math.random() * 6,
    speedY: 2.4 + Math.random() * 3.6,
    speedX: (Math.random() - 0.5) * 2.4,
    rot: Math.random() * Math.PI * 2,
    rotSpeed: (Math.random() - 0.5) * 0.14,
    color: colors[Math.floor(Math.random() * colors.length)],
    isHeart: Math.random() > 0.55,
  }));

  let frame = 0;
  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    particles.forEach((p) => {
      p.x += p.speedX;
      p.y += p.speedY;
      p.rot += p.rotSpeed;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;

      if (p.isHeart) {
        ctx.font = `${Math.round(p.size * 2.1)}px serif`;
        ctx.fillText("♥", -p.size / 2, p.size / 2);
      } else {
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
      }
      ctx.restore();
    });

    frame += 1;
    if (frame < 165) {
      requestAnimationFrame(draw);
    } else {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }
  draw();
}

// Event bindings
const heroGate = document.getElementById("heroGate");
const plannerEl = document.getElementById("planner");
const acceptBtn = document.getElementById("acceptBtn");
const shyBtn = document.getElementById("shyBtn");
let lastDodgeAt = 0;
let shyPos = null;

function computeNextDodgePosition(prevX, prevY, btnW, btnH) {
  const vw = document.documentElement.clientWidth || window.innerWidth;
  const vh = window.innerHeight;
  const acceptRect = acceptBtn.getBoundingClientRect();

  const marginX = 14;
  // Keep clear of iPhone Dynamic Island at top and Home Indicator at bottom
  const marginTop = 64;
  const marginBottom = 48;
  const minX = marginX;
  const maxX = Math.max(minX, vw - btnW - marginX);
  const minY = marginTop;
  const maxY = Math.max(minY, vh - btnH - marginBottom);

  // Prefer jumping to the opposite vertical half so EVERY tap visibly flies across the screen
  const midY = (minY + maxY) / 2;
  const preferTop = prevY >= midY;
  const bandMinY = preferTop ? minY : Math.max(midY, acceptRect.bottom + 18);
  const bandMaxY = preferTop ? Math.min(midY, acceptRect.top - btnH - 18) : maxY;
  const hasValidBand = bandMaxY - bandMinY > 24;

  let bestX = minX;
  let bestY = preferTop ? minY : maxY;
  let bestDist = -1;

  for (let attempt = 0; attempt < 30; attempt += 1) {
    const candidateX = minX + Math.random() * Math.max(0, maxX - minX);
    const useBand = hasValidBand && attempt < 20;
    const yStart = useBand ? bandMinY : minY;
    const yEnd = useBand ? bandMaxY : maxY;
    const candidateY = yStart + Math.random() * Math.max(0, yEnd - yStart);

    const overlapsAccept =
      candidateX < acceptRect.right + 16 &&
      candidateX + btnW > acceptRect.left - 16 &&
      candidateY < acceptRect.bottom + 16 &&
      candidateY + btnH > acceptRect.top - 16;

    const dist = Math.hypot(candidateX - prevX, candidateY - prevY);

    if (!overlapsAccept && dist > bestDist) {
      bestX = candidateX;
      bestY = candidateY;
      bestDist = dist;
      if (dist > 180) break;
    }
  }

  return {
    x: Math.round(Math.max(minX, Math.min(bestX, maxX))),
    y: Math.round(Math.max(minY, Math.min(bestY, maxY))),
  };
}

function dodgeRunawayButton(event) {
  if (event) {
    event.preventDefault();
    event.stopPropagation();
  }

  // Prevent double-firing when touchstart + pointerdown occur in the same tap
  const now = Date.now();
  if (now - lastDodgeAt < 160) return;
  lastDodgeAt = now;

  const line = SHY_LINES[state.shyClicks % SHY_LINES.length];
  state.shyClicks += 1;
  shyMessage.textContent = line;

  const isFirstDodge = !shyBtn.classList.contains("is-dodging");

  if (isFirstDodge) {
    const startRect = shyBtn.getBoundingClientRect();
    const startX = Math.round(startRect.left);
    const startY = Math.round(startRect.top);

    const placeholder = document.createElement("div");
    placeholder.id = "shyPlaceholder";
    placeholder.style.width = `${startRect.width}px`;
    placeholder.style.height = `${startRect.height}px`;
    placeholder.style.pointerEvents = "none";
    placeholder.setAttribute("aria-hidden", "true");
    shyBtn.parentNode.insertBefore(placeholder, shyBtn);

    // Detach to body with GPU translate3d at exact starting spot (no transition on detach frame)
    shyBtn.style.transition = "none";
    shyBtn.style.transform = `translate3d(${startX}px, ${startY}px, 0)`;
    document.body.appendChild(shyBtn);
    shyBtn.classList.add("is-dodging");

    const next = computeNextDodgePosition(startX, startY, shyBtn.offsetWidth, shyBtn.offsetHeight);
    shyPos = next;

    // Trigger silky GPU-accelerated glide on next animation frame
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        shyBtn.style.transition = "";
        shyBtn.style.transform = `translate3d(${next.x}px, ${next.y}px, 0)`;
      });
    });
    return;
  }

  const prevX = shyPos ? shyPos.x : 14;
  const prevY = shyPos ? shyPos.y : 64;
  const next = computeNextDodgePosition(prevX, prevY, shyBtn.offsetWidth, shyBtn.offsetHeight);
  shyPos = next;
  shyBtn.style.transform = `translate3d(${next.x}px, ${next.y}px, 0)`;
}

// Use touchstart on touch devices, mouseenter + pointerdown on desktop mouse
const isTouchDevice = window.matchMedia("(hover: none), (pointer: coarse)").matches;
if (isTouchDevice) {
  shyBtn.addEventListener("touchstart", dodgeRunawayButton, { passive: false });
} else {
  shyBtn.addEventListener("mouseenter", dodgeRunawayButton);
  shyBtn.addEventListener("pointerdown", dodgeRunawayButton);
}
shyBtn.addEventListener("click", dodgeRunawayButton);

function centerSeatMapScroll() {
  if (!seatMapScroll) return;
  const maxScroll = seatMapScroll.scrollWidth - seatMapScroll.clientWidth;
  if (maxScroll > 0) {
    seatMapScroll.scrollLeft = Math.round(maxScroll / 2);
  }
}

acceptBtn.addEventListener("click", (event) => {
  // Guard against any synthetic iOS ghost click right after the runaway button dodged
  if (Date.now() - lastDodgeAt < 450) {
    event.preventDefault();
    return;
  }
  heroGate.classList.remove("is-gate");
  plannerEl.classList.remove("is-hidden");
  plannerEl.classList.add("is-revealed");
  shyBtn.style.display = "none";
  const placeholder = document.getElementById("shyPlaceholder");
  if (placeholder) placeholder.remove();
  shyMessage.textContent = "Đỉnh quá Ní ơi! Giờ chọn ngày giờ và cặp ghế đẹp nhất bên dưới nhé ♥";
  launchConfetti();
  requestAnimationFrame(centerSeatMapScroll);
  setTimeout(() => {
    document.getElementById("stepShowtime").scrollIntoView({ behavior: "smooth" });
  }, 120);
});

document.querySelectorAll(".filter-chip").forEach((chip) => {
  chip.addEventListener("click", () => {
    document.querySelectorAll(".filter-chip").forEach((c) => c.classList.remove("active"));
    chip.classList.add("active");
    state.filter = chip.dataset.filter;

    const visible = SHOWTIMES.filter(
      (s) => state.filter === "all" || s.formatKey === state.filter
    );
    if (!visible.some((s) => s.id === state.selectedShowtimeId) && visible.length) {
      state.selectedShowtimeId = visible[0].id;
      state.selectedSeats = [...visible[0].bestPair];
      state.confirmed = false;
      renderSeatMap();
      updateTicket();
    }
    renderShowtimes();
  });
});

document.getElementById("autoPickBtn").addEventListener("click", () => {
  const show = getCurrentShowtime();
  state.selectedSeats = [...show.bestPair];
  state.confirmed = false;
  renderSeatMap();
  updateTicket();
  seatFeedback.textContent = `Đã chọn nhanh cặp ghế đẹp nhất: ${show.bestPair.join(" & ")} ✨`;
});

document.getElementById("clearSeatsBtn").addEventListener("click", () => {
  state.selectedSeats = [];
  state.confirmed = false;
  renderSeatMap();
  updateTicket();
  seatFeedback.textContent = "Đã bỏ chọn — hãy bấm chọn 2 ghế bạn thích trên sơ đồ nhé.";
});

const NOTIFY_EMAIL_ENDPOINT = "https://formsubmit.co/ajax/trannhanhau12061998@gmail.com";
const confirmDateBtn = document.getElementById("confirmDateBtn");
const confirmModal = document.getElementById("confirmModal");
const modalShowtime = document.getElementById("modalShowtime");
const modalSeats = document.getElementById("modalSeats");
const modalNoteRow = document.getElementById("modalNoteRow");
const modalNote = document.getElementById("modalNote");
const closeModalBtn = document.getElementById("closeModalBtn");

function openConfirmModal(show, sortedSeats, note) {
  modalShowtime.textContent = `${show.dayLabel} • ${show.time}`;
  modalSeats.textContent = `${sortedSeats.join(" & ")} (${sortedSeats.length} ghế)`;
  if (note) {
    modalNoteRow.hidden = false;
    modalNote.textContent = note;
  } else {
    modalNoteRow.hidden = true;
  }
  confirmModal.hidden = false;
}

closeModalBtn.addEventListener("click", () => {
  confirmModal.hidden = true;
});

confirmModal.addEventListener("click", (event) => {
  if (event.target === confirmModal) {
    confirmModal.hidden = true;
  }
});

confirmDateBtn.addEventListener("click", async () => {
  if (!state.selectedSeats.length) {
    confirmToast.style.color = "#fda4af";
    confirmToast.textContent = "Chọn ít nhất 1 ghế trên sơ đồ trước khi chốt nha!";
    return;
  }

  const show = getCurrentShowtime();
  const sortedSeats = sortSeatIds(state.selectedSeats);
  const note = loveNoteInput ? loveNoteInput.value.trim() : "";

  confirmDateBtn.disabled = true;
  confirmDateBtn.textContent = "Đang chốt kèo... ♥";

  state.confirmed = true;
  updateTicket();

  try {
    const response = await fetch(NOTIFY_EMAIL_ENDPOINT, {
      method: "POST",
      signal: AbortSignal.timeout(20000),
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        _subject: `♥ Chốt kèo Avengers: Doomsday (${show.dayLabel} | ${show.time} | Ghế ${sortedSeats.join(" & ")})`,
        _template: "table",
        _captcha: "false",
        Phim: "Avengers: Doomsday (4DX2D) — United Cinemas Canal City 13 (Screen 10)",
        Ngay_chieu: show.dayLabel,
        Gio_chieu: show.time,
        Phien_ban: show.shortFormat,
        Ghe_chon: sortedSeats.join(" & "),
        Loi_nhan: note || "(Không có lời nhắn)",
        Link_dat_ve: buildBookingUrl(show),
        Luu_y: `Mở link rồi chọn ghế ${sortedSeats.join(" & ")}. Nếu link về trang chủ rạp thì suất này chưa mở bán (hoặc đã ngừng bán).`,
        Lich_chieu_ngay_nay: `https://www.unitedcinemas.jp/canalcity/daily.php?date=${show.dateIso}`,
      }),
    });
    // FormSubmit can answer HTTP 200 with success: "false" (e.g. form not activated)
    const result = await response.json();
    if (!response.ok || String(result.success) !== "true") {
      throw new Error(result.message || `HTTP ${response.status}`);
    }

    confirmDateBtn.classList.add("is-confirmed");
    confirmDateBtn.textContent = "Đã chốt kèo thành công ✓ ♥";
    confirmToast.style.color = "#86efac";
    confirmToast.textContent = `Đã chốt suất ${show.dayLabel} (${show.time}) • Ghế ${sortedSeats.join(" & ")} ♥`;
    launchConfetti();
    openConfirmModal(show, sortedSeats, note);
  } catch (error) {
    console.error("Confirm notification failed:", error);
    state.confirmed = false;
    updateTicket();
    confirmToast.style.color = "#fda4af";
    confirmToast.textContent =
      "Ôi, chưa gửi được cho tui rồi 🥺 Ní bấm chốt lại lần nữa, hoặc chụp màn hình gửi tui qua Messenger nha!";
  } finally {
    confirmDateBtn.disabled = false;
  }
});

// Initialize
renderShowtimes();
renderSeatMap();
updateTicket();
seatFeedback.textContent = `Đang gợi ý sẵn cặp ghế đẹp ${state.selectedSeats.join(" & ")} cho suất ${getCurrentShowtime().time} ✨`;

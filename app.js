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

// Written every ~30 minutes by .github/workflows/update-showtimes.yml
const SHOWTIMES_URL =
  "https://raw.githubusercontent.com/Binz-Da-poet/avengers-date/data/showtimes.json";
const SHOWTIMES_REFRESH_MS = 5 * 60 * 1000;

// Used until SHOWTIMES_URL loads, or when it cannot be reached
const FALLBACK_DATA = {
  checkedAt: "2026-12-23T09:03:00Z",
  shows: [
    { date: "2026-12-26", start: "08:45", end: "11:31", format: "dub", status: "upcoming" },
    { date: "2026-12-26", start: "15:05", end: "17:51", format: "dub", status: "upcoming" },
    { date: "2026-12-26", start: "21:30", end: "24:16", format: "sub", status: "upcoming" },
    { date: "2026-12-27", start: "08:45", end: "11:31", format: "dub", status: "upcoming" },
    { date: "2026-12-27", start: "15:05", end: "17:51", format: "dub", status: "upcoming" },
    { date: "2026-12-27", start: "21:30", end: "24:16", format: "sub", status: "upcoming" },
  ],
};

// Seat maps are entered by hand: the cinema's robots.txt disallows automated
// access to its ticket pages. Key = show id, for example:
// "20261226-1505-dub": { checkedAt: "2026-12-24T09:00:00+09:00", sold: ["E7", "E8"] }
const MANUAL_SEATS = {};

const FORMATS = {
  sub: {
    label: "Phụ đề Nhật (字幕) • Tiếng Anh gốc",
    short: "4DX2D Phụ đề (字幕)",
    movieCode: "25704",
  },
  dub: {
    label: "Lồng tiếng Nhật (吹替)",
    short: "4DX2D Lồng tiếng (吹替)",
    movieCode: "25705",
  },
};

const STATUS_LABELS = {
  upcoming: "Chưa mở bán vé",
  open: "🎟️ Đang mở bán vé",
  closed: "Đã hết vé hoặc ngừng bán",
};

const WEEKDAYS = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];

function isValidShow(raw) {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(raw?.date) &&
    /^\d{2}:\d{2}$/.test(raw.start) &&
    /^\d{2}:\d{2}$/.test(raw.end) &&
    Object.hasOwn(FORMATS, raw.format) &&
    Object.hasOwn(STATUS_LABELS, raw.status)
  );
}

function startTimestamp(raw) {
  const [hours, minutes] = raw.start.split(":").map(Number);
  return Date.parse(`${raw.date}T00:00:00+09:00`) + (hours * 60 + minutes) * 60000;
}

// The cinema writes times after midnight as 24:16
function formatClock(time) {
  const [hours, minutes] = time.split(":");
  return `${String(Number(hours) % 24).padStart(2, "0")}:${minutes}`;
}

function describeTimeOfDay(raw) {
  const hour = Number(raw.start.slice(0, 2));
  const late = Number(raw.end.slice(0, 2)) >= 24;
  if (late) {
    return {
      badge: "Suất khuya",
      warn: true,
      note: `Tan lúc ${formatClock(raw.end)} rạng sáng hôm sau, nhớ tính đường về nha.`,
    };
  }
  if (hour < 11) return { badge: "Suất sáng", note: "Dậy sớm xem phim, còn nguyên buổi chiều đi chơi tiếp." };
  if (hour < 14) return { badge: "Suất trưa", note: "Xem xong vẫn còn cả buổi chiều bên nhau." };
  if (hour < 18) return { badge: "✨ Giờ đẹp", note: "Suất chiều, xem xong vừa kịp đi ăn tối." };
  return { badge: "Suất tối", note: "Ăn tối nhẹ rồi vào rạp là đẹp." };
}

function findBestPair(sold) {
  const rowCost = { A: 6, B: 4, C: 2, D: 1, E: 0, F: 1.5 };
  let best = [];
  let bestCost = Infinity;
  ROWS.forEach((row) => {
    PODS.forEach((pod) => {
      pod.slice(0, -1).forEach((col) => {
        const pair = [`${row}${col}`, `${row}${col + 1}`];
        if (pair.some((seat) => sold.includes(seat) || BLOCKED_SEATS.has(seat))) return;
        const cost = rowCost[row] + Math.abs(col + 0.5 - 8.5);
        if (cost < bestCost) {
          best = pair;
          bestCost = cost;
        }
      });
    });
  });
  return best;
}

function buildShowtimes(data) {
  return data.shows
    .filter((raw) => isValidShow(raw) && startTimestamp(raw) > Date.now())
    .sort((a, b) => startTimestamp(a) - startTimestamp(b))
    .map((raw) => {
      const [year, month, day] = raw.date.split("-");
      const id = `${raw.date.replaceAll("-", "")}-${raw.start.replace(":", "")}-${raw.format}`;
      const seats = MANUAL_SEATS[id] || null;
      const sold = seats ? seats.sold : [];
      const { badge, warn = false, note } = describeTimeOfDay(raw);
      return {
        id,
        dateIso: raw.date,
        start: raw.start,
        dayLabel: `${WEEKDAYS[new Date(`${raw.date}T00:00:00Z`).getUTCDay()]}, ${day}/${month}/${year}`,
        time: `${formatClock(raw.start)} – ${formatClock(raw.end)}`,
        formatKey: raw.format,
        formatLabel: FORMATS[raw.format].label,
        shortFormat: FORMATS[raw.format].short,
        movieCode: /^\d+$/.test(raw.movieCode) ? raw.movieCode : FORMATS[raw.format].movieCode,
        status: raw.status,
        badge,
        badgeWarn: warn,
        note,
        seatsCheckedAt: seats ? seats.checkedAt : null,
        availableCount: seats ? 88 - sold.length : null,
        bestPair: findBestPair(sold),
        sold,
      };
    });
}

// Afternoon first, then anything still bookable
function pickDefaultShow(shows) {
  const bookable = shows.filter((s) => s.status !== "closed");
  const isAfternoon = (s) => s.start >= "11:00" && s.start < "18:00";
  return bookable.find(isAfternoon) || bookable[0] || null;
}

let scheduleData = FALLBACK_DATA;
let SHOWTIMES = buildShowtimes(scheduleData);
const initialShow = pickDefaultShow(SHOWTIMES);

const SHY_LINES = [
  "Ủa ai cho đi với anh SÁNG? Chọn lại 'OK luôn Ní' đi nè 😤",
  "Nút này bị lỗi rồi, không bấm được đâu nha! 😂",
  "Chạy tiếp nè, đừng hòng bấm trúng 🏃‍♂️💨",
  "Anh SÁNG bận rồi, đi xem Avengers 4DX với tui mới vui chứ! ♥",
  "Thôi bấm 'OK luôn Ní' đi mà, để tui bao bắp nước luôn đó 🥺",
];

const state = {
  filter: "all",
  selectedShowtimeId: initialShow ? initialShow.id : null,
  selectedSeats: initialShow ? [...initialShow.bestPair] : [],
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
const seatDataNote = document.getElementById("seatDataNote");
const summaryShowtime = document.getElementById("summaryShowtime");
const summarySeats = document.getElementById("summarySeats");
const loveNoteInput = document.getElementById("loveNote");
const confirmToast = document.getElementById("confirmToast");
const shyMessage = document.getElementById("shyMessage");

function getCurrentShowtime() {
  return SHOWTIMES.find((s) => s.id === state.selectedShowtimeId) || null;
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

  if (!filtered.length) {
    showtimeGrid.innerHTML = `<p class="showtime-empty">${
      SHOWTIMES.length
        ? "Cuối tuần này không còn suất nào của phiên bản này."
        : "Rạp chưa ra lịch cho cuối tuần tới, Ní quay lại sau nha ♥"
    }</p>`;
    return;
  }

  showtimeGrid.innerHTML = filtered
    .map((show) => {
      const isSelected = show.id === state.selectedShowtimeId;
      return `
        <button
          type="button"
          class="showtime-card ${isSelected ? "selected" : ""}"
          data-id="${show.id}"
          aria-pressed="${isSelected}"
          ${show.status === "closed" ? "disabled" : ""}
        >
          <div class="showtime-top">
            <span class="showtime-day">${show.dayLabel}</span>
            <span class="showtime-badge ${show.badgeWarn ? "warn" : ""}">${show.badge}</span>
          </div>
          <div class="showtime-time">${show.time}</div>
          <div class="showtime-meta-row">
            <span class="format-pill ${show.formatKey}">${show.formatLabel}</span>
            <span class="seats-count">${STATUS_LABELS[show.status]}${show.availableCount === null ? "" : ` • Còn ${show.availableCount}/88 ghế`}</span>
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
  if (!show) {
    activeShowtimePill.textContent = "Chưa có suất chiếu";
    seatMapEl.innerHTML = "";
    seatDataNote.textContent = "";
    return;
  }
  const soldSet = new Set(show.sold);
  seatDataNote.textContent = show.seatsCheckedAt
    ? `Ghế đã đặt tính đến ${formatCheckedAt(show.seatsCheckedAt)}, ghế thực tế xem lúc đặt vé.`
    : "Sơ đồ chưa có dữ liệu ghế đã bán, ghế thực tế xem lúc đặt vé nha.";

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

  summaryShowtime.textContent = show
    ? `${show.dayLabel} • ${show.time} (${show.shortFormat})`
    : "Chưa có suất chiếu";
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
function buildBookingUrl(show) {
  const date = show.dateIso.replaceAll("-", "");
  const start = show.start.replace(":", "");
  const params = new URLSearchParams({
    tc: "014", // Canal City 13
    sd: date,
    sc: "010", // Screen 10
    st: `${date}${start}00`,
    mc: show.movieCode,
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
    const nextShow = pickDefaultShow(visible);
    if (!visible.some((s) => s.id === state.selectedShowtimeId) && nextShow) {
      state.selectedShowtimeId = nextShow.id;
      state.selectedSeats = [...nextShow.bestPair];
      state.confirmed = false;
      renderSeatMap();
      updateTicket();
    }
    renderShowtimes();
  });
});

document.getElementById("autoPickBtn").addEventListener("click", () => {
  const show = getCurrentShowtime();
  if (!show || !show.bestPair.length) return;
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
  if (!getCurrentShowtime()) {
    confirmToast.style.color = "#fda4af";
    confirmToast.textContent = "Chưa có suất chiếu nào để chốt, Ní quay lại sau nha!";
    return;
  }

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

function formatCheckedAt(iso) {
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Tokyo",
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    hourCycle: "h23",
  }).format(new Date(iso));
}

function renderScheduleInfo() {
  document.getElementById("scheduleUpdated").textContent =
    `Tất cả là lịch chiếu 4DX2D thực tế tại Screen 10 (cập nhật ${formatCheckedAt(scheduleData.checkedAt)}, giờ Nhật).`;
  document.getElementById("filterAll").textContent = `Tất cả (${SHOWTIMES.length} suất)`;

  const dates = [...new Set(SHOWTIMES.map((s) => s.dateIso))];
  if (dates.length) {
    const [year, month, day] = dates.at(-1).split("-");
    const [, firstMonth, firstDay] = dates[0].split("-");
    const first = dates.length === 1 ? "" : firstMonth === month ? `${firstDay}–` : `${firstDay}/${firstMonth}–`;
    document.getElementById("heroDates").textContent =
      `Lời Mời Hẹn Hò Cuối Tuần • ${first}${day}/${month}/${year}`;
  }
}

function announceSuggestedSeats() {
  const show = getCurrentShowtime();
  seatFeedback.textContent = show
    ? `Đang gợi ý sẵn cặp ghế đẹp ${state.selectedSeats.join(" & ")} cho suất ${show.time} ✨`
    : "";
}

function applySchedule(data) {
  scheduleData = data;
  SHOWTIMES = buildShowtimes(data);

  // Keep the guest's choice unless that showing is gone or no longer sold
  const current = getCurrentShowtime();
  if (!current || (current.status === "closed" && !state.confirmed)) {
    const next = pickDefaultShow(SHOWTIMES);
    const hadChoice = Boolean(state.selectedShowtimeId);
    state.selectedShowtimeId = next ? next.id : null;
    state.selectedSeats = next ? [...next.bestPair] : [];
    if (!state.confirmed) {
      announceSuggestedSeats();
      if (hadChoice && next) {
        seatFeedback.textContent = `Suất trước không còn nữa, đổi sang ${next.dayLabel} • ${next.time} nha ✨`;
      }
    }
    state.confirmed = false;
  }

  renderScheduleInfo();
  renderShowtimes();
  renderSeatMap();
  updateTicket();
}

async function refreshSchedule() {
  let data = scheduleData;
  try {
    const response = await fetch(SHOWTIMES_URL, { cache: "no-cache", signal: AbortSignal.timeout(10000) });
    const latest = response.ok ? await response.json() : null;
    if (Array.isArray(latest?.shows) && Date.parse(latest.checkedAt) >= Date.parse(scheduleData.checkedAt)) {
      data = latest;
    }
  } catch (error) {
    console.warn("Could not refresh showtimes:", error);
  }
  // Do not swap the showing while a confirmation is being sent
  if (!confirmDateBtn.disabled) applySchedule(data);
}

// Initialize
applySchedule(FALLBACK_DATA);
announceSuggestedSeats();
refreshSchedule();
setInterval(refreshSchedule, SHOWTIMES_REFRESH_MS);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") refreshSchedule();
});

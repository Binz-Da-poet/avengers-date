// Reads the cinema's public schedule page and writes the coming weekend's
// 4DX2D showings to a JSON file. Run by hand, then commit the result:
//   node scripts/update-showtimes.mjs showtimes.json
//
// Not scheduled on GitHub Actions: the cinema answers HTTP 403 to its runners.
//
// Only /canalcity/daily.php is requested. The ticket pages (/all/cc.php and
// /sticket/, which hold the seat maps) are disallowed by the cinema's
// robots.txt, so never fetch them from here.
import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { pathToFileURL } from "node:url";

const DAILY_URL = "https://www.unitedcinemas.jp/canalcity/daily.php?date=";
const DAY_MS = 24 * 60 * 60 * 1000;
const JST_MS = 9 * 60 * 60 * 1000;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const isoDay = (jstMs) => new Date(jstMs).toISOString().slice(0, 10);

/** Saturday and Sunday (JST) of the current or coming weekend, plus the one after. */
export function weekends(now) {
  const jst = now.getTime() + JST_MS;
  const dow = new Date(jst).getUTCDay();
  const saturday = jst + (dow === 0 ? -1 : 6 - dow) * DAY_MS;
  return [0, 7].map((offset) => [
    isoDay(saturday + offset * DAY_MS),
    isoDay(saturday + (offset + 1) * DAY_MS),
  ]);
}

/** Start times may run past midnight (e.g. 24:10 belongs to the previous day). */
export function startMs(show) {
  const [h, m] = show.start.split(":").map(Number);
  return Date.parse(`${show.date}T00:00:00+09:00`) + (h * 60 + m) * 60000;
}

export function parseDay(html, date) {
  const shows = [];
  for (const block of html.split(/(?=<h3>)/).slice(1)) {
    const title = block.match(/film\.php\?film=\d+[^>]*>([^<]*)</)?.[1] ?? "";
    if (!title.includes("ドゥームズデイ") || !title.includes("4DX2D")) continue;
    const format = title.includes("吹替") ? "dub" : "sub";

    for (const m of block.matchAll(
      /startTime">\s*(\d{1,2}:\d{2})[\s\S]*?endTime">\D*(\d{1,2}:\d{2})([\s\S]*?)<\/ul>/g
    )) {
      const [, start, end, icons] = m;
      const status = icons.includes("販売期間外")
        ? "upcoming"
        : icons.includes("/all/cc.php")
          ? "open"
          : "closed";
      const show = { date, start: start.padStart(5, "0"), end: end.padStart(5, "0"), format, status };
      const movieCode = icons.match(/[?&;]mc=(\d+)/)?.[1];
      if (movieCode) show.movieCode = movieCode;
      shows.push(show);
    }
  }
  return shows;
}

async function fetchDay(date) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      const res = await fetch(DAILY_URL + date, {
        headers: { "User-Agent": "Mozilla/5.0 (compatible; showtimes-checker)" },
        signal: AbortSignal.timeout(20000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const bytes = await res.arrayBuffer();
      let html;
      try {
        html = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
      } catch {
        html = new TextDecoder("shift_jis").decode(bytes);
      }
      if (!html.includes("calendarScroll")) throw new Error("not a schedule page");
      return html;
    } catch (error) {
      if (attempt === 3) throw new Error(`${date}: ${error.message}`);
      await sleep(3000 * attempt);
    }
  }
}

export async function collect(now, getDay = fetchDay) {
  // Today always has films; if none parse, the page layout changed and an
  // empty result must not overwrite the last good data.
  const today = isoDay(now.getTime() + JST_MS);
  const todayHtml = await getDay(today);
  if (!/film\.php\?film=\d+/.test(todayHtml) || !todayHtml.includes('startTime">')) {
    throw new Error("No films found for today: the schedule page layout may have changed");
  }

  for (const days of weekends(now)) {
    const shows = [];
    for (const date of days) {
      if (date < today) continue;
      const html = date === today ? todayHtml : await getDay(date);
      shows.push(...parseDay(html, date));
    }
    const coming = shows
      .filter((s) => startMs(s) > now.getTime())
      .sort((a, b) => startMs(a) - startMs(b));
    if (coming.length) return { checkedAt: now.toISOString(), shows: coming };
  }
  return { checkedAt: now.toISOString(), shows: [] };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = process.argv[2];
  if (!output) throw new Error("Usage: node update-showtimes.mjs <output.json>");
  const data = await collect(new Date());
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, `${JSON.stringify(data, null, 2)}\n`);
  console.log(JSON.stringify(data, null, 2));
}

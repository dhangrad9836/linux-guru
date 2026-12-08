import { modules, lessons, totalLessons } from "./curriculum.js";
import { cheatsheet } from "./data/cheatsheet.js";

/* ------------------------------------------------------------------ */
/* helpers                                                             */
/* ------------------------------------------------------------------ */

const $ = (sel, root = document) => root.querySelector(sel);
const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const moduleById = new Map(modules.map((m) => [m.id, m]));
const lessonByKey = new Map(lessons.map((l) => [l.key, l]));

/* ------------------------------------------------------------------ */
/* progress                                                            */
/* ------------------------------------------------------------------ */

const STORE_KEY = "terminalguru.progress.v1";
let completed = loadProgress();

function loadProgress() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORE_KEY) || "[]");
    return new Set(Array.isArray(raw) ? raw.filter((k) => lessonByKey.has(k)) : []);
  } catch {
    return new Set();
  }
}

function saveProgress() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify([...completed]));
  } catch {
    /* private mode: progress just won't persist */
  }
}

const isDone = (key) => completed.has(key);
const doneInModule = (m) => m.lessons.filter((l) => isDone(`${m.id}/${l.id}`)).length;

function updateHeaderProgress() {
  const n = completed.size;
  $("#topProgressText").textContent = `${n} / ${totalLessons}`;
  $("#topProgressFill").style.width = `${totalLessons ? (n / totalLessons) * 100 : 0}%`;
}

/* ------------------------------------------------------------------ */
/* markdown-lite renderer                                              */
/* ------------------------------------------------------------------ */

function inline(text) {
  return esc(text)
    .replace(/\[\[([^\]]+)\]\]/g, "<code>$1</code>")
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*\n]+)\*/g, "<em>$1</em>")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
}

function codeBlock(code, lang) {
  const lines = code.replace(/\n$/, "").split("\n").map((line) => {
    let rest = line;
    let prefix = "";
    if (/^\$ /.test(line)) {
      prefix = '<span class="prompt">$ </span>';
      rest = line.slice(2);
    } else if (/^# /.test(line)) {
      prefix = '<span class="comment"># </span>';
      rest = line.slice(2);
    }
    return prefix + esc(rest);
  });
  return `<div class="cmd">
    <div class="cmd-bar"><span class="lang">${esc(lang || "terminal")}</span><button class="copy-btn" type="button" data-copy>copy</button></div>
    <pre><code>${lines.join("\n")}</code></pre>
  </div>`;
}

const CALLOUTS = {
  try: { label: "try it", cls: "try" },
  warn: { label: "watch out", cls: "warn" },
  note: { label: "note", cls: "note" },
};

function renderBody(md) {
  const lines = String(md).replace(/\r\n/g, "\n").split("\n");
  const out = [];
  let i = 0;
  let para = [];

  const flushPara = () => {
    if (para.length) {
      out.push(`<p>${inline(para.join(" "))}</p>`);
      para = [];
    }
  };

  while (i < lines.length) {
    const line = lines[i];

    if (line.trim() === "") {
      flushPara();
      i++;
      continue;
    }

    // fenced code (~~~ or ```)
    if (/^(~~~|```)/.test(line.trim())) {
      flushPara();
      const fence = line.trim().slice(0, 3);
      const lang = line.trim().slice(3).trim();
      const buf = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith(fence)) {
        buf.push(lines[i]);
        i++;
      }
      i++; // closing fence
      out.push(codeBlock(buf.join("\n"), lang));
      continue;
    }

    // callout
    if (line.trim().startsWith(":::")) {
      flushPara();
      const type = line.trim().slice(3).trim().toLowerCase();
      const meta = CALLOUTS[type] || CALLOUTS.note;
      const buf = [];
      i++;
      while (i < lines.length && lines[i].trim() !== ":::") {
        buf.push(lines[i]);
        i++;
      }
      i++; // closing :::
      out.push(
        `<div class="callout ${meta.cls}"><p class="callout-title">${esc(meta.label)}</p>${renderBody(buf.join("\n"))}</div>`,
      );
      continue;
    }

    // headings
    if (/^##\s+/.test(line)) {
      flushPara();
      out.push(`<h2>${inline(line.replace(/^##\s+/, ""))}</h2>`);
      i++;
      continue;
    }
    if (/^###\s+/.test(line)) {
      flushPara();
      out.push(`<h3>${inline(line.replace(/^###\s+/, ""))}</h3>`);
      i++;
      continue;
    }
    if (/^(---|\*\*\*)\s*$/.test(line)) {
      flushPara();
      out.push('<hr class="hr-soft" />');
      i++;
      continue;
    }

    // tables
    if (line.trim().startsWith("|")) {
      flushPara();
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        rows.push(lines[i].trim());
        i++;
      }
      const cells = (row) =>
        row
          .replace(/^\||\|$/g, "")
          .split("|")
          .map((c) => c.trim());
      const header = cells(rows[0]);
      const bodyRows = rows.slice(1).filter((r) => !/^\|[\s:|-]+\|$/.test(r));
      out.push(`<div class="table-wrap"><table><thead><tr>${header
        .map((h) => `<th>${inline(h)}</th>`)
        .join("")}</tr></thead><tbody>${bodyRows
        .map((r) => `<tr>${cells(r).map((c) => `<td>${inline(c)}</td>`).join("")}</tr>`)
        .join("")}</tbody></table></div>`);
      continue;
    }

    // lists
    if (/^[-*]\s+/.test(line)) {
      flushPara();
      const items = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i])) {
        items.push(`<li>${inline(lines[i].replace(/^[-*]\s+/, ""))}</li>`);
        i++;
      }
      out.push(`<ul>${items.join("")}</ul>`);
      continue;
    }
    if (/^\d+\.\s+/.test(line)) {
      flushPara();
      const items = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i])) {
        items.push(`<li>${inline(lines[i].replace(/^\d+\.\s+/, ""))}</li>`);
        i++;
      }
      out.push(`<ol>${items.join("")}</ol>`);
      continue;
    }

    // paragraph text
    para.push(line.trim());
    i++;
  }
  flushPara();
  return out.join("\n");
}

/* ------------------------------------------------------------------ */
/* sidebar                                                             */
/* ------------------------------------------------------------------ */

function route() {
  const raw = location.hash.replace(/^#\/?/, "");
  const [pathPart, queryPart] = raw.split("?");
  const segs = pathPart.split("/").filter(Boolean).map(decodeURIComponent);
  const params = new URLSearchParams(queryPart || "");

  if (segs[0] === "cheatsheet") return { view: "cheatsheet" };
  if (segs[0] === "search") return { view: "search", q: params.get("q") || "" };
  if (segs[0] === "m" && segs[1] && moduleById.has(segs[1])) {
    const mod = moduleById.get(segs[1]);
    if (segs[2]) {
      const lesson = mod.lessons.find((l) => l.id === segs[2]);
      if (lesson) return { view: "lesson", mod, lesson };
      return { view: "module", mod };
    }
    return { view: "module", mod };
  }
  return { view: "home" };
}

function renderSidebar(current) {
  const activeMod = current.mod ? current.mod.id : null;
  const activeKey = current.lesson ? `${current.mod.id}/${current.lesson.id}` : null;

  const html = modules
    .map((m) => {
      const done = doneInModule(m);
      const expanded = activeMod === m.id;
      const lessonItems = expanded
        ? `<div class="nav-lessons">${m.lessons
            .map((l) => {
              const key = `${m.id}/${l.id}`;
              return `<a class="nav-lesson ${isDone(key) ? "is-done" : ""} ${
                key === activeKey ? "is-current" : ""
              }" href="#/m/${m.id}/${l.id}"><span class="tick" aria-hidden="true">✓</span><span class="nav-lesson-title">${esc(
                l.title,
              )}</span></a>`;
            })
            .join("")}</div>`
        : "";
      return `<div class="nav-mod ${expanded ? "is-active" : ""}">
        <a class="nav-mod-link" href="#/m/${m.id}">
          <span class="nav-num">${String(m.number).padStart(2, "0")}</span>
          <span>${esc(m.title)}</span>
          <span class="nav-done ${done === m.lessons.length ? "is-full" : ""}">${done}/${m.lessons.length}</span>
        </a>
        ${lessonItems}
      </div>`;
    })
    .join("");

  $("#moduleNav").innerHTML = `<p class="nav-label">The course</p>${html}`;
}

/* ------------------------------------------------------------------ */
/* views                                                               */
/* ------------------------------------------------------------------ */

function homeView() {
  const firstKey = `${lessons[0].mod.id}/${lessons[0].id}`;
  const next = lessons.find((l) => !isDone(`${l.mod.id}/${l.id}`));
  const resumeHref = next ? `#/m/${next.mod.id}/${next.id}` : `#/m/${lessons[0].mod.id}/${lessons[0].id}`;
  const startLabel = completed.size === 0 ? "Start lesson 1" : "Continue where you left off";
  void firstKey;

  const cards = modules
    .map((m) => {
      const done = doneInModule(m);
      const pct = Math.round((done / m.lessons.length) * 100);
      const chips = m.lessons
        .map(
          (l) =>
            `<li class="${isDone(`${m.id}/${l.id}`) ? "is-done" : ""}">${esc(l.short || l.title)}</li>`,
        )
        .join("");
      return `<article class="mod-card">
        <div class="mod-card-top">
          <span class="mod-card-num">${String(m.number).padStart(2, "0")}</span>
          <h3><a href="#/m/${m.id}">${esc(m.title)}</a></h3>
        </div>
        <p>${esc(m.blurb)}</p>
        <ul class="mini-list">${chips}</ul>
        <div class="mod-card-foot">
          <span>${done}/${m.lessons.length}</span>
          <span class="progress-track"><span class="progress-fill" style="width:${pct}%"></span></span>
          <span>${m.lessons.length} lessons</span>
        </div>
      </article>`;
    })
    .join("");

  return `<section class="hero">
      <div>
        <p class="eyebrow">A terminal course, in order</p>
        <h1>Become the person who <em>lives in the terminal</em>.</h1>
        <p class="hero-lede">
          Ten modules that take you from your first <code>ls</code> to writing scripts you trust,
          debugging a running server and slicing data with <code>awk</code> and <code>jq</code>.
          Built for CS students heading into <strong>software</strong> or
          <strong>data engineering</strong> — every lesson has commands to type, not just screenshots
          to read.
        </p>
        <div class="hero-actions">
          <a class="btn btn-primary" href="${resumeHref}">${startLabel} →</a>
          <a class="btn btn-quiet" href="#/cheatsheet">Open the cheatsheet</a>
        </div>
        <ul class="hero-meta">
          <li>${modules.length} modules</li>
          <li>${totalLessons} lessons</li>
          <li>~7 hours total</li>
          <li>Progress saved locally</li>
        </ul>
      </div>
      <div class="term" aria-hidden="true">
        <div class="term-bar">
          <span class="term-dot"></span><span class="term-dot"></span><span class="term-dot"></span>
          <span class="term-title">you@laptop: ~/lab</span>
        </div>
        <div class="term-body"><span class="p">$ </span><span class="c">cd lab &amp;&amp; ls</span>
<span class="o">notes.txt  server.log  data.csv</span>
<span class="p">$ </span><span class="c">grep -c " 500 " server.log</span>
<span class="o">37</span>
<span class="p">$ </span><span class="c">awk -F, 'NR&gt;1 {s+=$3} END {print s/NR}' data.csv</span>
<span class="o">41.82</span>
<span class="p">$ </span><span class="c">chmod +x backup.sh &amp;&amp; ./backup.sh</span>
<span class="o">backed up 214 files to /srv/backups</span>
<span class="p">$ </span><span class="cursor"></span></div>
      </div>
    </section>

    <div class="section-head">
      <h2>The roadmap</h2>
      <p>Work top to bottom. Each module assumes the one before it.</p>
    </div>
    <section class="roadmap">${cards}</section>

    <div class="hr-soft"></div>
    <div class="prose">
      <h2 style="margin-top:0">Before lesson one</h2>
      <p>
        You need a Linux machine you can break. Any of these is fine: a virtual machine (VirtualBox
        or Multipass), WSL2 on Windows, a $5 cloud VPS, a Raspberry Pi, or the Linux lab machines at
        your university. macOS works for most lessons because it ships the same POSIX tools, but
        package management and <code>systemd</code> are different — those lessons say so.
      </p>
      <p>
        Commands are shown with a <code>$</code> when you should type them. Lines without it are
        output. Examples use Debian/Ubuntu; where Fedora or Arch differ, the alternative is shown
        inline.
      </p>
    </div>`;
}

function moduleView(mod) {
  const done = doneInModule(mod);
  const next = mod.lessons.find((l) => !isDone(`${mod.id}/${l.id}`)) || mod.lessons[0];
  const rows = mod.lessons
    .map((l, idx) => {
      const key = `${mod.id}/${l.id}`;
      return `<li class="lesson-row ${isDone(key) ? "is-done" : ""}">
        <span class="idx">${String(idx + 1).padStart(2, "0")}</span>
        <span class="body">
          <a class="title" href="#/m/${mod.id}/${l.id}">${esc(l.title)}</a>
          <span class="goal">${esc(l.goal)}</span>
        </span>
        <span class="mins">${l.minutes} min</span>
      </li>`;
    })
    .join("");

  return `<div class="crumbs"><a href="#/">Course</a><span class="sep">/</span><span>Module ${String(
    mod.number,
  ).padStart(2, "0")}</span></div>
    <h1 class="page-title">${esc(mod.title)}</h1>
    <p class="page-lede">${esc(mod.blurb)}</p>
    <div class="meta-row">
      <span>${mod.lessons.length} lessons</span><span class="dot">·</span>
      <span>${done} completed</span><span class="dot">·</span>
      <span>~${mod.lessons.reduce((a, l) => a + l.minutes, 0)} min</span>
    </div>
    <p><a class="btn btn-primary" href="#/m/${mod.id}/${next.id}">${
      done === 0 ? "Start module" : done === mod.lessons.length ? "Review module" : "Continue module"
    } →</a></p>
    <h2 style="margin:30px 0 12px;font-size:15px;color:#b3bcc8">Lessons</h2>
    <ul class="lesson-list">${rows}</ul>`;
}

function lessonView(mod, lesson, idxInModule) {
  const key = `${mod.id}/${lesson.id}`;
  const flatIdx = lessons.findIndex((l) => l.mod.id === mod.id && l.id === lesson.id);
  const prev = flatIdx > 0 ? lessons[flatIdx - 1] : null;
  const next = flatIdx < lessons.length - 1 ? lessons[flatIdx + 1] : null;
  const done = isDone(key);

  const pager = next
    ? `<a class="next-link" href="#/m/${next.mod.id}/${next.id}"><span>Next lesson</span><strong>${esc(
        next.title,
      )} →</strong></a>`
    : `<a class="next-link" href="#/cheatsheet"><span>You reached the end</span><strong>Keep the cheatsheet open →</strong></a>`;

  return `<div class="crumbs">
      <a href="#/">Course</a><span class="sep">/</span>
      <a href="#/m/${mod.id}">${esc(mod.title)}</a><span class="sep">/</span>
      <span>Lesson ${idxInModule + 1}</span>
    </div>
    <header class="lesson-head">
      <h1 class="page-title">${esc(lesson.title)}</h1>
      <div class="meta-row">
        <span>${lesson.minutes} min</span><span class="dot">·</span>
        <span>Lesson ${idxInModule + 1} of ${mod.lessons.length}</span>
        ${done ? '<span class="dot">·</span><span style="color:#4ade80">completed</span>' : ""}
      </div>
      <p class="goal-line"><b>Goal</b><span>${esc(lesson.goal)}</span></p>
    </header>
    <article class="prose">${renderBody(lesson.body)}</article>
    <footer class="lesson-foot">
      <button class="done-btn ${done ? "is-done" : ""}" type="button" data-complete="${key}" aria-pressed="${done}">
        <span class="box" aria-hidden="true">✓</span>
        <span>${done ? "Completed" : "Mark lesson complete"}</span>
      </button>
      ${pager}
      ${
        prev
          ? `<p class="lesson-foot-note">← Previous: <a href="#/m/${prev.mod.id}/${prev.id}">${esc(
              prev.title,
            )}</a></p>`
          : ""
      }
    </footer>`;
}

function cheatsheetView() {
  const groups = cheatsheet
    .map(
      (group) => `<section class="cheat-group" data-group>
      <h2>${esc(group.title)}</h2>
      <table class="cheat-table"><tbody>
        ${group.items
          .map(
            (item) => `<tr>
            <td class="c" data-cheat="${esc(item.cmd)}" title="Click to copy">${esc(item.cmd)}</td>
            <td class="d">${esc(item.desc)}</td>
          </tr>`,
          )
          .join("")}
      </tbody></table>
    </section>`,
    )
    .join("");

  return `<h1 class="page-title">The cheatsheet</h1>
    <p class="page-lede">Every command worth keeping within reach, grouped the way you actually reach for them. Click a command to copy it.</p>
    <div class="cheat-tools">
      <input id="cheatFilter" type="search" placeholder="Filter commands — try “find”, “ssh”, “chmod”" aria-label="Filter commands" autocomplete="off" />
      <span class="count" id="cheatCount"></span>
    </div>
    <div id="cheatBody">${groups}</div>`;
}

/* ------------------------------------------------------------------ */
/* search                                                              */
/* ------------------------------------------------------------------ */

function stripMarkup(md) {
  return String(md)
    .replace(/(~~~|```)[\s\S]*?\1/g, " ")
    .replace(/:::[a-z]*/g, " ")
    .replace(/\[\[|\]\]/g, "")
    .replace(/[#*`>|]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const searchIndex = lessons.map((l) => ({
  key: `${l.mod.id}/${l.id}`,
  mod: l.mod,
  lesson: l,
  text: `${l.title} ${l.goal} ${stripMarkup(l.body)}`.toLowerCase(),
}));

function searchView(q) {
  const query = q.trim().toLowerCase();
  if (!query) {
    return `<h1 class="page-title">Search</h1>
      <p class="page-lede">Type a command, a concept or a problem — “permissions”, “rsync”, “sort by column”.</p>`;
  }
  const terms = query.split(/\s+/).filter(Boolean);
  const hits = searchIndex
    .map((entry) => {
      const score = terms.reduce((acc, t) => {
        if (entry.lesson.title.toLowerCase().includes(t)) return acc + 5;
        if (entry.lesson.goal.toLowerCase().includes(t)) return acc + 2;
        if (entry.text.includes(t)) return acc + 1;
        return acc - 100;
      }, 0);
      return { entry, score };
    })
    .filter((h) => h.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 30);

  const results = hits
    .map(({ entry }) => {
      const plain = stripMarkup(entry.lesson.body);
      const pos = plain.toLowerCase().indexOf(terms[0]);
      let snippet = plain.slice(Math.max(0, pos - 60), Math.max(0, pos - 60) + 200);
      if (pos > 60) snippet = `…${snippet}`;
      let html = esc(snippet);
      for (const t of terms) {
        html = html.replace(new RegExp(`(${t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "gi"), "<mark>$1</mark>");
      }
      return `<li class="result">
        <span class="where">Module ${String(entry.mod.number).padStart(2, "0")} · ${esc(entry.mod.title)}</span>
        <h3><a href="#/m/${entry.key}">${esc(entry.lesson.title)}</a></h3>
        <p>${html}</p>
      </li>`;
    })
    .join("");

  return `<h1 class="page-title">${hits.length} result${hits.length === 1 ? "" : "s"} for “${esc(q.trim())}”</h1>
    <p class="page-lede">Matching lesson titles, goals and body text.</p>
    ${
      hits.length
        ? `<ul class="results">${results}</ul>`
        : `<div class="empty-state"><h2>Nothing matched.</h2><p>Try a command name like <code>chmod</code>, or browse the <a href="#/cheatsheet">cheatsheet</a>.</p></div>`
    }`;
}

/* ------------------------------------------------------------------ */
/* routing + events                                                    */
/* ------------------------------------------------------------------ */

function render() {
  const current = route();
  let html;
  let title = "Terminal Guru — learn the Linux command line, step by step";
  const main = $("#main");

  if (current.view === "home") {
    html = homeView();
  } else if (current.view === "module") {
    html = moduleView(current.mod);
    title = `${current.mod.title} — Terminal Guru`;
  } else if (current.view === "lesson") {
    const idx = current.mod.lessons.findIndex((l) => l.id === current.lesson.id);
    html = lessonView(current.mod, current.lesson, idx);
    title = `${current.lesson.title} — Terminal Guru`;
  } else if (current.view === "cheatsheet") {
    html = cheatsheetView();
    title = "Cheatsheet — Terminal Guru";
  } else {
    html = searchView(current.q);
    title = `Search: ${current.q} — Terminal Guru`;
  }

  main.innerHTML = html;
  document.title = title;
  renderSidebar(current);
  updateHeaderProgress();
  document.body.classList.remove("nav-open");
  $("#scrim").hidden = true;
  $("#menuBtn").setAttribute("aria-expanded", "false");
  window.scrollTo({ top: 0 });

  if (current.view === "cheatsheet") {
    initCheatFilter();
  }
  if (current.view === "search") {
    const input = $("#search");
    if (document.activeElement !== input) input.value = current.q;
  } else if (document.activeElement !== $("#search")) {
    // keep the old query visible when moving around
  }
}

function initCheatFilter() {
  const input = $("#cheatFilter");
  const count = $("#cheatCount");
  const total = cheatsheet.reduce((a, g) => a + g.items.length, 0);

  const apply = () => {
    const q = input.value.trim().toLowerCase();
    let shown = 0;
    document.querySelectorAll("[data-group]").forEach((group) => {
      let visible = 0;
      group.querySelectorAll("tr").forEach((row) => {
        const match = !q || row.textContent.toLowerCase().includes(q);
        row.hidden = !match;
        if (match) visible++;
      });
      group.hidden = visible === 0;
      shown += visible;
    });
    count.textContent = q ? `${shown} of ${total} commands` : `${total} commands`;
  };

  input.addEventListener("input", apply);
  apply();
}

/* copy buttons */
document.addEventListener("click", async (event) => {
  const copyBtn = event.target.closest("[data-copy]");
  if (copyBtn) {
    const pre = copyBtn.closest(".cmd")?.querySelector("pre");
    if (!pre) return;
    const clone = pre.cloneNode(true);
    clone.querySelectorAll(".prompt").forEach((el) => el.remove());
    const text = clone.textContent.replace(/\n{3,}/g, "\n\n").trimEnd();
    try {
      await navigator.clipboard.writeText(text);
      copyBtn.textContent = "copied";
    } catch {
      copyBtn.textContent = "press ⌘C";
    }
    copyBtn.classList.add("is-copied");
    setTimeout(() => {
      copyBtn.textContent = "copy";
      copyBtn.classList.remove("is-copied");
    }, 1400);
    return;
  }

  const cheatCell = event.target.closest("[data-cheat]");
  if (cheatCell) {
    try {
      await navigator.clipboard.writeText(cheatCell.dataset.cheat);
      const old = cheatCell.textContent;
      cheatCell.textContent = "copied ✓";
      setTimeout(() => {
        cheatCell.textContent = old;
      }, 900);
    } catch {
      /* clipboard blocked; nothing to do */
    }
    return;
  }

  const doneBtn = event.target.closest("[data-complete]");
  if (doneBtn) {
    const key = doneBtn.dataset.complete;
    if (completed.has(key)) completed.delete(key);
    else completed.add(key);
    saveProgress();
    render();
    const again = document.querySelector(`[data-complete="${key}"]`);
    if (again) again.focus({ preventScroll: true });
  }
});

/* navigation */
window.addEventListener("hashchange", render);
$("#menuBtn").addEventListener("click", () => {
  const open = document.body.classList.toggle("nav-open");
  $("#menuBtn").setAttribute("aria-expanded", String(open));
  $("#scrim").hidden = !open;
});
$("#scrim").addEventListener("click", () => {
  document.body.classList.remove("nav-open");
  $("#scrim").hidden = true;
  $("#menuBtn").setAttribute("aria-expanded", "false");
});

$("#resetBtn").addEventListener("click", () => {
  if (!completed.size) return;
  if (confirm("Clear all completed lessons?")) {
    completed = new Set();
    saveProgress();
    render();
  }
});

/* search box */
let searchTimer;
const searchInput = $("#search");
searchInput.addEventListener("input", () => {
  clearTimeout(searchTimer);
  const value = searchInput.value.trim();
  searchTimer = setTimeout(() => {
    if (!value) {
      if (route().view === "search") location.hash = "#/";
      return;
    }
    location.hash = `#/search?q=${encodeURIComponent(value)}`;
  }, 180);
});

/* keyboard */
document.addEventListener("keydown", (event) => {
  const typing =
    /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || "") ||
    document.activeElement?.isContentEditable;

  if (event.key === "/" && !typing) {
    event.preventDefault();
    searchInput.focus();
    return;
  }
  if (event.key === "Escape") {
    if (typing && document.activeElement === searchInput) {
      searchInput.blur();
      return;
    }
    if (document.body.classList.contains("nav-open")) {
      document.body.classList.remove("nav-open");
      $("#scrim").hidden = true;
      $("#menuBtn").setAttribute("aria-expanded", "false");
    }
    return;
  }
  if (typing) return;

  const current = route();
  if (current.view !== "lesson") return;
  const flatIdx = lessons.findIndex((l) => l.mod.id === current.mod.id && l.id === current.lesson.id);

  if (event.key === "ArrowRight" && flatIdx < lessons.length - 1) {
    const n = lessons[flatIdx + 1];
    location.hash = `#/m/${n.mod.id}/${n.id}`;
  } else if (event.key === "ArrowLeft" && flatIdx > 0) {
    const p = lessons[flatIdx - 1];
    location.hash = `#/m/${p.mod.id}/${p.id}`;
  }
});

/* start */
if (!location.hash) location.hash = "#/";
render();

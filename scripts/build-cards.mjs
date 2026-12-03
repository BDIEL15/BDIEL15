// Generates the profile cards in assets/ (header, inventory, project map, adventure log) from live GitHub data.
// Usage: node scripts/build-cards.mjs   (optional env: GITHUB_TOKEN, GH_USER)
import { mkdir, readFile, writeFile } from "node:fs/promises";

const USER = process.env.GH_USER || "BDIEL15";
const TYPING = [
  "I'm a Computer Engineering student @ UI",
  "I'm a Full Stack Web Developer",
  "I build Embedded Systems & Digital Logic",
  "I do Competitive Programming in C++",
];

const headers = { "User-Agent": "profile-cards", Accept: "application/vnd.github+json" };
if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

// Local runs without a token cache API answers for an hour (60 requests/hour limit). CI always fetches fresh.
const CACHE = !process.env.GITHUB_TOKEN && !process.env.CI ? ".cache" : null;
const gh = async (path) => {
  const file = CACHE && `${CACHE}/${path.replace(/[^\w.-]+/g, "_")}.json`;
  if (file) {
    try {
      const { at, body } = JSON.parse(await readFile(file, "utf8"));
      if (Date.now() - at < 3600e3) return body;
    } catch {}
  }
  const r = await fetch(`https://api.github.com${path}`, { headers });
  if (!r.ok) throw new Error(`${path}: ${r.status}`);
  const body = await r.json();
  if (file) await mkdir(CACHE, { recursive: true }).then(() => writeFile(file, JSON.stringify({ at: Date.now(), body })));
  return body;
};

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const trunc = (s, n) => (s.length > n ? s.slice(0, n - 1) + "…" : s);

const LANG_COLORS = {
  C: "#39c5bb", "C++": "#f34b7d", TypeScript: "#3178c6", JavaScript: "#f1e05a", HTML: "#e34c26",
  CSS: "#663399", VHDL: "#adb2cb", Python: "#3572A5", Java: "#b07219", Verilog: "#b2b7f8",
};
const langColor = (l) => LANG_COLORS[l] || "#484f58";

const user = await gh(`/users/${USER}`);
const repos = (await gh(`/users/${USER}/repos?per_page=100&sort=pushed`))
  .filter((r) => !r.fork && r.name.toLowerCase() !== USER.toLowerCase());
const stars = repos.reduce((a, r) => a + r.stargazers_count, 0);

const avatarRes = await fetch(`${user.avatar_url}&s=200`);
const avatar = `data:${avatarRes.headers.get("content-type") || "image/png"};base64,${Buffer.from(await avatarRes.arrayBuffer()).toString("base64")}`;

// ---------- header.svg (name + typing animation) ----------
const W = 1000, H = 260;
const FS = 24, CW = FS * 0.6, TX = 76, TY = 182, SLOT = 4.2, D = TYPING.length * SLOT;
const allKf = [];
const typingSvg = TYPING.map((line, i) => {
  const L = line.length, start = i * SLOT, step = Math.min(0.07, 2 / L), del = 0.5 / L;
  const kf = [[0, 0]];
  for (let k = 1; k <= L; k++) kf.push([start + 0.15 + k * step, k * CW]);
  for (let k = L - 1; k >= 0; k--) kf.push([start + SLOT - 0.75 + (L - k) * del, k * CW]);
  const keyTimes = kf.map(([t]) => (t / D).toFixed(4)).join(";");
  const w = kf.map(([, v]) => v.toFixed(1)).join(";");
  const anim = (attr, values) => `<animate attributeName="${attr}" values="${values}" keyTimes="${keyTimes}" dur="${D}s" calcMode="discrete" repeatCount="indefinite"/>`;
  allKf.push(...(i ? kf.slice(1) : kf));
  return `<clipPath id="ty${i}"><rect x="${TX}" y="${TY - FS}" width="0" height="${FS + 10}">${anim("width", w)}</rect></clipPath>
  <text x="${TX}" y="${TY}" class="ty" textLength="${(L * CW).toFixed(1)}" lengthAdjust="spacingAndGlyphs" clip-path="url(#ty${i})">${esc(line)}</text>`;
}).join("\n  ");
const cursorSvg = `<rect class="cur" x="${TX + 2}" y="${TY - FS + 3}" width="3" height="${FS + 2}"><animate attributeName="x" values="${allKf.map(([, v]) => (TX + v + 2).toFixed(1)).join(";")}" keyTimes="${allKf.map(([t]) => (t / D).toFixed(4)).join(";")}" dur="${D}s" calcMode="discrete" repeatCount="indefinite"/></rect>`;

const header = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(user.name || USER)}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0.4" y2="1">
      <stop offset="0" stop-color="#0d1117"/><stop offset="1" stop-color="#0d1117"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.85" cy="0.5" r="0.45">
      <stop offset="0" stop-color="#ff5c5c" stop-opacity="0.07"/><stop offset="1" stop-color="#ff5c5c" stop-opacity="0"/>
    </radialGradient>
    <clipPath id="av"><circle cx="880" cy="130" r="74"/></clipPath>
    <style>
      .k{font:700 13px 'Segoe UI',Ubuntu,Arial,sans-serif;letter-spacing:4px;fill:#ff5c5c}
      .n{font:800 54px 'Segoe UI',Ubuntu,Arial,sans-serif;fill:#f0f6fc;letter-spacing:-.5px}
      .p{font:600 ${FS}px Consolas,'Fira Code','Courier New',monospace;fill:#ff5c5c}
      .ty{font:500 ${FS}px Consolas,'Fira Code','Courier New',monospace;fill:#e6edf3}
      .cur{fill:#ff5c5c;animation:blink 1s step-end infinite}
      .m{font:400 14px Consolas,'Fira Code',monospace;fill:#8b949e}
      .f{opacity:0;animation:in .7s ease-out forwards}
      .d1{animation-delay:.1s}.d2{animation-delay:.25s}.d4{animation-delay:.55s}
      @keyframes in{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
      @keyframes blink{50%{opacity:0}}
      .ring{animation:spin 18s linear infinite;transform-origin:880px 130px}
      @keyframes spin{to{transform:rotate(360deg)}}
    </style>
  </defs>
  <rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="18" fill="url(#bg)" stroke="#30363d"/>
  <rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="18" fill="url(#glow)"/>
  <text x="50" y="62" class="k f d1">HELLO, WORLD · I'M</text>
  <text x="46" y="128" class="n f d2">${esc(user.name || USER)}</text>
  <text x="50" y="${TY}" class="p">&gt;</text>
  ${typingSvg}
  ${cursorSvg}
  <text x="50" y="226" class="m f d4">${user.followers} followers · ${repos.length} repositories · ★ ${stars} stars · Depok, Indonesia</text>
  <circle cx="880" cy="130" r="84" fill="none" stroke="#ff5c5c" stroke-width="3" stroke-dasharray="40 14" class="ring"/>
  <circle cx="880" cy="130" r="77" fill="#fff"/>
  <image href="${avatar}" x="806" y="56" width="148" height="148" clip-path="url(#av)" preserveAspectRatio="xMidYMid slice"/>
</svg>
`;

// ---------- project-map.svg (radial repo graph) ----------
const MW = 1000, MH = 680, cx = MW / 2, cy = 380;
const sorted = [...repos].sort((a, b) => (a.language || "~").localeCompare(b.language || "~") || a.name.localeCompare(b.name));
const N = sorted.length;
const maxStars = Math.max(1, ...sorted.map((r) => r.stargazers_count));
const nodes = sorted.map((r, i) => {
  const ang = -Math.PI / 2 + (i / N) * Math.PI * 2;
  const rad = i % 2 ? 165 : 225;
  return {
    r, ang, x: cx + Math.cos(ang) * rad * 1.35, y: cy + Math.sin(ang) * rad * 0.95,
    size: 10 + 10 * Math.sqrt(r.stargazers_count / maxStars), color: langColor(r.language),
  };
});

const edges = [];
for (let i = 0; i < N; i++)
  for (let j = i + 1; j < N; j++) {
    const a = nodes[i].r, b = nodes[j].r;
    const shareTopic = a.topics?.some((t) => b.topics?.includes(t));
    if ((a.language && a.language === b.language) || shareTopic) edges.push([nodes[i], nodes[j]]);
  }

const curve = (p, q) => {
  const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2;
  const qx = mx + (cx - mx) * 0.45, qy = my + (cy - my) * 0.45;
  return `M${p.x.toFixed(1)} ${p.y.toFixed(1)} Q${qx.toFixed(1)} ${qy.toFixed(1)} ${q.x.toFixed(1)} ${q.y.toFixed(1)}`;
};

const langCounts = {};
for (const r of repos) if (r.language) langCounts[r.language] = (langCounts[r.language] || 0) + 1;
const legend = Object.entries(langCounts).sort((a, b) => b[1] - a[1]);
let lx = 48;
const legendSvg = legend.map(([l, c]) => {
  const label = `${l} · ${c}`;
  const g = `<circle cx="${lx + 6}" cy="${MH - 36}" r="6" fill="${langColor(l)}"/><text x="${lx + 18}" y="${MH - 31}" class="lg">${esc(label)}</text>`;
  lx += 30 + label.length * 8.2;
  return g;
}).join("\n  ");

const map = `<svg xmlns="http://www.w3.org/2000/svg" width="${MW}" height="${MH}" viewBox="0 0 ${MW} ${MH}" role="img" aria-label="Project map of ${esc(USER)}">
  <defs>
    <radialGradient id="bg" cx="0.5" cy="0.45" r="0.75"><stop offset="0" stop-color="#161b22"/><stop offset="1" stop-color="#0d1117"/></radialGradient>
    <clipPath id="av"><circle cx="${cx}" cy="${cy}" r="40"/></clipPath>
    <style>
      .k{font:600 12px Consolas,'Fira Code',monospace;letter-spacing:3px;fill:#ff5c5c}
      .h{font:700 26px 'Segoe UI',Ubuntu,Arial,sans-serif;fill:#e6edf3}
      .s{font:400 14px 'Segoe UI',Ubuntu,Arial,sans-serif;fill:#8b949e}
      .lb{font:600 13px 'Segoe UI',Ubuntu,Arial,sans-serif;fill:#e6edf3}
      .st{font:400 11px Consolas,monospace;fill:#8b949e}
      .lg{font:400 13px Consolas,'Fira Code',monospace;fill:#c9d1d9}
      .e{fill:none;stroke-width:1.8;stroke-opacity:.6;stroke-dasharray:700;stroke-dashoffset:700;animation:draw 1.8s ease-out 1.5s forwards}
      .sp{fill:none;stroke:#30363d;stroke-width:1;stroke-dasharray:400;stroke-dashoffset:400;animation:draw 1s ease-out .2s forwards}
      .nd{opacity:0;animation-duration:1.1s;animation-timing-function:cubic-bezier(.34,1.56,.64,1);animation-fill-mode:forwards}
      .fl{animation:float ease-in-out infinite}
      @keyframes draw{to{stroke-dashoffset:0}}
      @keyframes float{50%{transform:translate(0,-4px)}}
      ${nodes.map((n, i) => `@keyframes fly${i}{from{opacity:0;transform:translate(${(cx - n.x).toFixed(1)}px,${(cy - n.y).toFixed(1)}px) scale(.2)}to{opacity:1;transform:none}}`).join("\n      ")}
      .pulse{animation:pulse 3s ease-in-out infinite;transform-origin:${cx}px ${cy}px}
      @keyframes pulse{50%{transform:scale(1.08);opacity:.4}}
    </style>
  </defs>
  <rect x="1" y="1" width="${MW - 2}" height="${MH - 2}" rx="18" fill="url(#bg)" stroke="#30363d"/>
  <text x="48" y="48" class="k">PROJECT MAP</text>
  <text x="48" y="82" class="h">Everything I build, and how it connects</text>
  <text x="48" y="106" class="s">Size is stars. Lines join projects that share a language or topics.</text>
  <circle cx="${cx}" cy="${cy}" r="70" fill="none" stroke="#30363d" class="pulse"/>
  ${nodes.map((n) => `<line x1="${cx}" y1="${cy}" x2="${n.x.toFixed(1)}" y2="${n.y.toFixed(1)}" class="sp"/>`).join("\n  ")}
  ${edges.map(([p, q]) => `<path d="${curve(p, q)}" class="e" stroke="${p.color}"/>`).join("\n  ")}
  ${nodes.map((n, i) => {
    const right = Math.cos(n.ang) > 0.15, left = Math.cos(n.ang) < -0.15;
    const anchor = right ? "start" : left ? "end" : "middle";
    const below = Math.sin(n.ang) > 0.3 || (!right && !left && Math.sin(n.ang) > 0);
    const tx = n.x + (right ? n.size + 8 : left ? -(n.size + 8) : 0);
    const ty = !right && !left ? (below ? n.y + n.size + 18 : n.y - n.size - 22) : n.y + 2;
    return `<g class="nd" style="animation-name:fly${i};animation-delay:${(0.2 + i * 0.06).toFixed(2)}s"><g class="fl" style="animation-duration:${(3 + (i % 4) * 0.7).toFixed(1)}s;animation-delay:${(i * 0.3).toFixed(1)}s">
    <circle cx="${n.x.toFixed(1)}" cy="${n.y.toFixed(1)}" r="${(n.size + 6).toFixed(1)}" fill="${n.color}" opacity=".15"/>
    <circle cx="${n.x.toFixed(1)}" cy="${n.y.toFixed(1)}" r="${n.size.toFixed(1)}" fill="${n.color}"/>
    <text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="${anchor}" class="lb">${esc(trunc(n.r.name, 24))}</text>
    <text x="${tx.toFixed(1)}" y="${(ty + 15).toFixed(1)}" text-anchor="${anchor}" class="st">★ ${n.r.stargazers_count}${n.r.language ? " · " + esc(n.r.language) : ""}</text>
  </g></g>`;
  }).join("\n  ")}
  <circle cx="${cx}" cy="${cy}" r="44" fill="#fff"/>
  <image href="${avatar}" x="${cx - 40}" y="${cy - 40}" width="80" height="80" clip-path="url(#av)" preserveAspectRatio="xMidYMid slice"/>
  ${legendSvg}
</svg>
`;

// ---------- shared card frame ----------
const frame = (w, h, inner, extraStyle = "") => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="#0d1117"/><stop offset="1" stop-color="#0d1117"/></linearGradient>
    <style>
      .k{font:700 13px 'Segoe UI',Ubuntu,Arial,sans-serif;letter-spacing:4px;fill:#ff5c5c}
      .nm{font:700 17px 'Segoe UI',Ubuntu,Arial,sans-serif;fill:#f0f6fc}
      .sm{font:400 12px Consolas,'Fira Code',monospace;fill:#8b949e}
      .lb{font:600 11px Consolas,'Fira Code',monospace;letter-spacing:2px;fill:#8b949e}
      .big{font:800 26px 'Segoe UI',Ubuntu,Arial,sans-serif;fill:#f0f6fc}
      .f{opacity:0;animation:in .6s ease-out forwards}
      @keyframes in{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
      ${extraStyle}
    </style>
  </defs>
  <rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="18" fill="url(#bg)" stroke="#30363d"/>
  ${inner}
</svg>
`;

// ---------- inventory.svg (languages by bytes) ----------
const ICONS = { JavaScript: "js", TypeScript: "ts", Java: "java", CSS: "css", HTML: "html", C: "c", "C++": "cpp", Python: "py", Go: "go", Rust: "rust", Kotlin: "kotlin", PHP: "php", Dart: "dart", Shell: "bash" };
const bytes = {};
for (const r of repos) for (const [l, b] of Object.entries(await gh(`/repos/${r.owner.login}/${r.name}/languages`))) bytes[l] = (bytes[l] || 0) + b;
const totalBytes = Object.values(bytes).reduce((a, b) => a + b, 0) || 1;
const topLangs = Object.entries(bytes).sort((a, b) => b[1] - a[1]).slice(0, 6);
const icon = async (l) => {
  if (!ICONS[l]) return null;
  const r = await fetch(`https://skillicons.dev/icons?i=${ICONS[l]}&theme=dark`);
  return r.ok ? `data:image/svg+xml;base64,${Buffer.from(await r.arrayBuffer()).toString("base64")}` : null;
};
const IW = 1000, cols = 3, gap = 16, cardW = (IW - 96 - gap * (cols - 1)) / cols, cardH = 78;
const invRows = Math.ceil(topLangs.length / cols), IH = 84 + invRows * (cardH + gap) + 24;
const invCards = [];
for (const [i, [l, b]] of topLangs.entries()) {
  const x = 48 + (i % cols) * (cardW + gap), y = 84 + Math.floor(i / cols) * (cardH + gap);
  const pct = (b * 100) / totalBytes, ic = await icon(l), col = langColor(l);
  const iconSvg = ic
    ? `<image href="${ic}" x="${x + 16}" y="${y + 17}" width="44" height="44"/>`
    : `<rect x="${x + 16}" y="${y + 17}" width="44" height="44" rx="10" fill="${col}"/><text x="${x + 38}" y="${y + 45}" text-anchor="middle" style="font:700 16px 'Segoe UI',Arial,sans-serif;fill:#0d0820">${esc(l.slice(0, 2))}</text>`;
  invCards.push(`<g class="f" style="animation-delay:${(0.1 + i * 0.08).toFixed(2)}s">
    <rect x="${x}" y="${y}" width="${cardW.toFixed(1)}" height="${cardH}" rx="10" fill="#161b22" stroke="#30363d"/>
    ${iconSvg}
    <text x="${x + 76}" y="${y + 34}" class="nm">${esc(l)}</text>
    <text x="${x + 76}" y="${y + 53}" class="sm">${pct < 1 ? pct.toFixed(1) : Math.round(pct)}% of my code</text>
    <rect x="${x + 76}" y="${y + 61}" width="${(cardW - 96).toFixed(1)}" height="3" rx="1.5" fill="#21262d"/>
    <rect x="${x + 76}" y="${y + 61}" width="${Math.max(3, ((cardW - 96) * pct) / 100).toFixed(1)}" height="3" rx="1.5" fill="#ff5c5c"/>
  </g>`);
}
const inventory = frame(IW, IH, `<text x="48" y="52" class="k">INVENTORY · TECH STACK</text>
  ${invCards.join("\n  ")}`);

// ---------- adventure-log.svg (contribution heatmap) ----------
const html = await (await fetch(`https://github.com/users/${USER}/contributions`, { headers: { "User-Agent": "profile-cards" } })).text();
const counts = {};
for (const m of html.matchAll(/<tool-tip[^>]*for="(contribution-day-component-[\d-]+)"[^>]*>([^<]*)/g)) {
  const n = m[2].match(/^(\d+) contribution/);
  counts[m[1]] = n ? +n[1] : 0;
}
const days = [...html.matchAll(/data-date="([\d-]+)"\s+id="(contribution-day-component-[\d-]+)"\s+data-level="(\d)"/g)]
  .map(([, date, id, level]) => ({ date, level: +level, count: counts[id] ?? 0 }))
  .sort((a, b) => a.date.localeCompare(b.date));
const xpYear = days.reduce((a, d) => a + d.count, 0);
let longest = 0, run = 0;
for (const d of days) { run = d.count ? run + 1 : 0; longest = Math.max(longest, run); }
let current = 0;
for (let i = days.length - 1; i >= 0; i--) {
  if (days[i].count) current++;
  else if (i === days.length - 1) continue; // today not done yet
  else break;
}
const WEEKS = 26, CELL = 16, CG = 4, GX = 48, GY = 80;
const lastDay = new Date(days.at(-1).date + "T00:00:00Z");
const gridStart = new Date(lastDay); gridStart.setUTCDate(lastDay.getUTCDate() - lastDay.getUTCDay() - (WEEKS - 1) * 7);
const LEVEL = ["#161b22", "#5c1f1f", "#8f2a2a", "#c93c3c", "#ff5c5c"];
const cells = days.filter((d) => new Date(d.date + "T00:00:00Z") >= gridStart).map((d) => {
  const dt = new Date(d.date + "T00:00:00Z"), idx = Math.round((dt - gridStart) / 864e5);
  const c = Math.floor(idx / 7), r = idx % 7;
  return `<rect x="${GX + c * (CELL + CG)}" y="${GY + r * (CELL + CG)}" width="${CELL}" height="${CELL}" rx="3" fill="${LEVEL[d.level]}"${d.level ? ` class="lit" style="animation-delay:${(c * 0.04).toFixed(2)}s"` : ""}/>`;
});
const SX = GX + WEEKS * (CELL + CG) + 50, AH = GY + 7 * (CELL + CG) + 36;
const stat = (y, label, value) => `<text x="${SX}" y="${y}" class="lb">${label}</text><text x="${SX}" y="${y + 30}" class="big">${value}</text>`;
const adventure = frame(IW, AH, `<text x="48" y="52" class="k">ADVENTURE LOG</text>
  ${cells.join("\n  ")}
  ${stat(GY + 8, "DAYS QUESTING", `${current} day${current === 1 ? "" : "s"}`)}
  ${stat(GY + 62, "LONGEST QUEST", `${longest} day${longest === 1 ? "" : "s"}`)}
  ${stat(GY + 116, "XP THIS YEAR", xpYear)}`,
  `.lit{animation:glow 3s ease-in-out infinite}@keyframes glow{50%{opacity:.55}}`);

await mkdir("assets", { recursive: true });
await writeFile("assets/header.svg", header);
await writeFile("assets/project-map.svg", map);
await mkdir("docs", { recursive: true });
await writeFile("docs/map-data.json", JSON.stringify({
  user: { login: user.login, name: user.name || user.login, avatar: user.avatar_url, url: user.html_url },
  nodes: sorted.map((r) => ({ name: r.name, description: r.description || "", language: r.language, color: langColor(r.language), stars: r.stargazers_count, url: r.html_url, pushed: r.pushed_at })),
  links: edges.map(([p, q]) => [sorted.indexOf(p.r), sorted.indexOf(q.r)]),
}, null, 1));
await writeFile("assets/inventory.svg", inventory);
await writeFile("assets/adventure-log.svg", adventure);
console.log(`ok: ${repos.length} repos, ${edges.length} links, ${stars} stars, langs ${topLangs.map(([l]) => l)}, xp ${xpYear}, streak ${current}/${longest}`);

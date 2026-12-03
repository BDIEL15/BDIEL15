// Generates assets/header.svg and assets/project-map.svg from live GitHub data.
// Usage: node scripts/build-cards.mjs   (optional env: GITHUB_TOKEN, GH_USER)
import { mkdir, writeFile } from "node:fs/promises";

const USER = process.env.GH_USER || "BDIEL15";
const TAGLINE = "Computer Engineering student at Universitas Indonesia.";
const TAGLINE2 = "Building web apps, embedded systems and digital logic.";

const headers = { "User-Agent": "profile-cards", Accept: "application/vnd.github+json" };
if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

const gh = async (path) => {
  const r = await fetch(`https://api.github.com${path}`, { headers });
  if (!r.ok) throw new Error(`${path}: ${r.status}`);
  return r.json();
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

// ---------- header.svg (dark purple card) ----------
const W = 1000, H = 260;
const header = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(user.name || USER)}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0.4" y2="1">
      <stop offset="0" stop-color="#0d0820"/><stop offset="1" stop-color="#2a0f3d"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.85" cy="0.5" r="0.45">
      <stop offset="0" stop-color="#f472b6" stop-opacity="0.18"/><stop offset="1" stop-color="#f472b6" stop-opacity="0"/>
    </radialGradient>
    <clipPath id="av"><circle cx="880" cy="130" r="74"/></clipPath>
    <style>
      .k{font:700 13px 'Segoe UI',Ubuntu,Arial,sans-serif;letter-spacing:4px;fill:#f472b6}
      .n{font:800 42px 'Segoe UI',Ubuntu,Arial,sans-serif;fill:#fdf4ff}
      .t{font:400 19px 'Segoe UI',Ubuntu,Arial,sans-serif;fill:#c4b5d9}
      .m{font:400 14px Consolas,'Fira Code',monospace;fill:#a78bfa}
      .f{opacity:0;animation:in .7s ease-out forwards}
      .d1{animation-delay:.1s}.d2{animation-delay:.25s}.d3{animation-delay:.4s}.d4{animation-delay:.55s}
      @keyframes in{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
      .ring{animation:spin 18s linear infinite;transform-origin:880px 130px}
      @keyframes spin{to{transform:rotate(360deg)}}
    </style>
  </defs>
  <rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="18" fill="url(#bg)" stroke="#6b2a6b" stroke-opacity="0.6"/>
  <rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="18" fill="url(#glow)"/>
  <text x="48" y="64" class="k f d1">HELLO, WORLD · DEPOK, INDONESIA</text>
  <text x="46" y="122" class="n f d2">${esc(user.name || USER)}</text>
  <text x="48" y="160" class="t f d3">${esc(TAGLINE)}</text>
  <text x="48" y="186" class="t f d3">${esc(TAGLINE2)}</text>
  <text x="48" y="222" class="m f d4">${user.followers} followers · ${repos.length} repositories · ★ ${stars} stars</text>
  <circle cx="880" cy="130" r="84" fill="none" stroke="#f472b6" stroke-width="3" stroke-dasharray="40 14" class="ring"/>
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
      .k{font:600 12px Consolas,'Fira Code',monospace;letter-spacing:3px;fill:#3fb950}
      .h{font:700 26px 'Segoe UI',Ubuntu,Arial,sans-serif;fill:#e6edf3}
      .s{font:400 14px 'Segoe UI',Ubuntu,Arial,sans-serif;fill:#8b949e}
      .lb{font:600 13px 'Segoe UI',Ubuntu,Arial,sans-serif;fill:#e6edf3}
      .st{font:400 11px Consolas,monospace;fill:#8b949e}
      .lg{font:400 13px Consolas,'Fira Code',monospace;fill:#c9d1d9}
      .e{fill:none;stroke-width:1.6;stroke-opacity:.55;stroke-dasharray:600;stroke-dashoffset:600;animation:draw 2.2s ease-out .4s forwards}
      .sp{fill:none;stroke:#30363d;stroke-width:1}
      .nd{opacity:0;animation:pop .5s ease-out forwards}
      @keyframes draw{to{stroke-dashoffset:0}}
      @keyframes pop{to{opacity:1}}
      .pulse{animation:pulse 3s ease-in-out infinite;transform-origin:${cx}px ${cy}px}
      @keyframes pulse{50%{transform:scale(1.08);opacity:.4}}
    </style>
  </defs>
  <rect width="${MW}" height="${MH}" rx="16" fill="url(#bg)"/>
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
    return `<g class="nd" style="animation-delay:${(0.3 + i * 0.07).toFixed(2)}s">
    <circle cx="${n.x.toFixed(1)}" cy="${n.y.toFixed(1)}" r="${(n.size + 6).toFixed(1)}" fill="${n.color}" opacity=".15"/>
    <circle cx="${n.x.toFixed(1)}" cy="${n.y.toFixed(1)}" r="${n.size.toFixed(1)}" fill="${n.color}"/>
    <text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" text-anchor="${anchor}" class="lb">${esc(trunc(n.r.name, 24))}</text>
    <text x="${tx.toFixed(1)}" y="${(ty + 15).toFixed(1)}" text-anchor="${anchor}" class="st">★ ${n.r.stargazers_count}${n.r.language ? " · " + esc(n.r.language) : ""}</text>
  </g>`;
  }).join("\n  ")}
  <circle cx="${cx}" cy="${cy}" r="44" fill="#fff"/>
  <image href="${avatar}" x="${cx - 40}" y="${cy - 40}" width="80" height="80" clip-path="url(#av)" preserveAspectRatio="xMidYMid slice"/>
  ${legendSvg}
</svg>
`;

await mkdir("assets", { recursive: true });
await writeFile("assets/header.svg", header);
await writeFile("assets/project-map.svg", map);
console.log(`ok: ${repos.length} repos, ${edges.length} links, ${stars} stars`);

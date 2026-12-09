const styles = `
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  html { -webkit-text-size-adjust: 100%; }
  body { font-family: system-ui, "Segoe UI", Tahoma, sans-serif; background:#0f172a; color:#e2e8f0; margin:0; touch-action: manipulation; -webkit-tap-highlight-color: rgba(148,163,184,.2); }
  .nav { position: sticky; top: 0; z-index: 30; display:flex; align-items:center; gap:10px; padding:8px 12px; background:rgba(15,23,42,.92); backdrop-filter: blur(8px); border-bottom:1px solid #334155; }
  .nav .brand { font-weight:700; color:#e2e8f0; text-decoration:none; white-space:nowrap; }
  .menu-btn { background:#1e293b; color:#e2e8f0; border:1px solid #334155; border-radius:8px; width:38px; height:38px; padding:0; font-size:18px; line-height:1; margin:0; }
  .app { padding-right: 240px; transition: padding-right .2s; }
  body.menu-hidden .app { padding-right: 0; }
  .sidebar { position: fixed; top:54px; right:0; width:240px; height:calc(100vh - 54px); background:#111c33; border-left:1px solid #334155; z-index:20; padding:12px; overflow:auto; transition: transform .2s; }
  body.menu-hidden .sidebar { transform: translateX(100%); }
  .sidebar .brand { display:block; font-weight:700; padding:6px 8px; color:#e2e8f0; text-decoration:none; }
  .sidebar nav { display:flex; flex-direction:column; gap:2px; margin-top:8px; }
  .sidebar nav a { padding:9px 10px; border-radius:8px; color:#94a3b8; text-decoration:none; font-size:14px; }
  .sidebar nav a:hover { background:#1e293b; color:#e2e8f0; text-decoration:none; }
  .sidebar nav a.active { background:#1e293b; color:#93c5fd; }
  .overlay { display:none; position:fixed; inset:0; background:rgba(0,0,0,.5); z-index:19; }
  @media (max-width: 720px) {
    .app { padding-right: 0; }
    .sidebar { transform: translateX(100%); box-shadow: -8px 0 24px rgba(0,0,0,.4); }
    body.menu-open .sidebar { transform: translateX(0); }
    body.menu-open .overlay { display:block; }
    .wrap { margin: 16px auto; padding: 0 12px; }
    .card { padding:16px; }
    .balance { font-size: 24px; }
  }
  .wrap { max-width: 720px; margin: 24px auto; padding: 0 16px; }
  .wrap.wide { max-width: 1100px; }
  .table-wrap { overflow-x: auto; }
  .card { background:#1e293b; border:1px solid #334155; border-radius:12px; padding:20px; margin-bottom:16px; }
  h1 { font-size: 20px; margin: 0 0 16px; text-wrap: balance; }
  h2 { font-size: 16px; margin: 20px 0 8px; text-wrap: balance; }
  label { display:block; font-size:13px; color:#94a3b8; margin: 12px 0 4px; }
  input, select, textarea { width:100%; padding:10px; border-radius:8px; border:1px solid #334155; background:#0f172a; color:#e2e8f0; }
  button { margin-top:16px; padding:10px 16px; border-radius:8px; border:0; background:#2563eb; color:white; cursor:pointer; font-size:14px; }
  button:hover { background:#1d4ed8; }
  a { color:#93c5fd; text-decoration: none; }
  a:hover { text-decoration: underline; }
  :focus-visible { outline: 2px solid #93c5fd; outline-offset: 2px; }
  .error { color:#fca5a5; font-size:13px; margin-top:8px; }
  .muted { color:#94a3b8; font-size:14px; }
  .balance { font-size: 30px; font-weight: 700; font-variant-numeric: tabular-nums; }
  .row { display:flex; gap:8px; margin-top:8px; flex-wrap:wrap; }
  .grid { display:grid; grid-template-columns: repeat(auto-fill, minmax(160px,1fr)); gap:12px; }
  .grid a { display:block; background:#0f172a; border:1px solid #334155; border-radius:10px; padding:14px; color:#e2e8f0; text-decoration:none; font-weight:500; }
  .grid a:hover { border-color:#475569; background:#111c33; text-decoration:none; }
  #accounts { display:grid; grid-template-columns: repeat(auto-fill, minmax(240px,1fr)); gap:12px; margin-top:12px; }
  .acct-card { position:relative; background:#0f172a; border:1px solid #334155; border-radius:12px; padding:14px; cursor:pointer; transition: transform .15s, box-shadow .15s, border-color .15s; min-width:0; }
  .acct-card:hover { transform: translateY(-2px); box-shadow: 0 8px 24px rgba(0,0,0,.35); }
  .acct-card.selected { border-color:#3b82f6; box-shadow: 0 0 0 2px rgba(59,130,246,.5); }
  .acct-card:focus-within { outline: 2px solid #93c5fd; outline-offset: 2px; }
  .acct-card.crypto.selected { border-color:#f59e0b; box-shadow: 0 0 0 2px rgba(245,158,11,.5); }
  .acct-radio { position:absolute; opacity:0; pointer-events:none; }
  .acct-head { display:flex; align-items:center; justify-content:space-between; gap:8px; }
  .badge { font-size:11px; padding:2px 8px; border-radius:999px; background:rgba(59,130,246,.15); color:#93c5fd; white-space:nowrap; }
  .crypto .badge { background:rgba(245,158,11,.15); color:#fbbf24; }
  .acct-name { font-size:13px; color:#94a3b8; margin-top:6px; overflow-wrap:anywhere; }
  .acct-num { display:flex; align-items:center; gap:8px; margin-top:10px; font-family: ui-monospace, monospace; font-size:15px; font-variant-numeric: tabular-nums; min-width:0; }
  .acct-num span { flex:1; overflow-wrap:anywhere; min-width:0; }
  .copy { background:transparent; border:1px solid #334155; color:#93c5fd; border-radius:6px; padding:2px 8px; cursor:pointer; font-size:12px; margin:0; width:auto; }
  .copy:hover { background:#1e293b; }
  .pay { margin:0; width:auto; padding:6px 12px; font-size:13px; }
  .acct-row { display:flex; gap:8px; align-items:center; font-size:12px; color:#94a3b8; margin-top:6px; min-width:0; }
  .acct-row span:first-child { color:#64748b; white-space:nowrap; }
  .acct-row span:nth-child(2) { overflow-wrap:anywhere; min-width:0; }
  .acct-desc { margin-top:10px; font-size:12px; color:#cbd5e1; white-space:pre-wrap; overflow-wrap:anywhere; }
  .pay-desc { font-size:16px; font-weight:500; color:#E6EDF7; background:rgba(45,212,191,.08); border:1px solid #24365C; padding:12px; border-radius:10px; margin:0 0 12px; white-space:pre-wrap; overflow-wrap:anywhere; }
  .acct-equiv { margin-top:8px; font-size:13px; color:#5EEAD4; font-variant-numeric: tabular-nums; }
  .pay-amount { font-size:30px; font-weight:800; color:#2DD4BF; font-variant-numeric: tabular-nums; }
  .charts { display:grid; grid-template-columns: repeat(auto-fit,minmax(260px,1fr)); gap:16px; }
  .charts canvas { max-height:240px; }
  .filters { display:flex; justify-content:center; gap:8px; margin:12px 0; flex-wrap:wrap; }
  .filters a { padding:6px 12px; border:1px solid #24365C; border-radius:8px; }
  .filters a.active { background:#1B2A4A; color:#2DD4BF; }
  .card { position:relative; }
  .links { position:absolute; top:16px; left:16px; display:flex; flex-direction:column; gap:6px; }
  .links a { display:block; padding:8px 12px; background:#0F1A2E; border:1px solid #24365C; border-radius:8px; }
  .links a:hover { border-color:#2DD4BF; }
  table { width:100%; border-collapse: collapse; margin-top: 12px; }
  th, td { text-align:right; padding:8px; border-bottom:1px solid #334155; font-size:14px; font-variant-numeric: tabular-nums; }
  .table-wrap { max-width:100%; }
  @media (prefers-reduced-motion: reduce) {
    .acct-card { transition: none; }
    .acct-card:hover { transform: none; }
    .wrap { animation: none; }
  }
  body { font-family: "Vazirmatn", system-ui, "Segoe UI", Tahoma, sans-serif; background:#0B1220; color:#E6EDF7; }
  h1, h2, .brand { font-family: "Vazirmatn", system-ui, sans-serif; }
  h1 { font-weight: 800; letter-spacing: -.01em; }
  .nav { background: rgba(11,18,32,.92); border-color:#24365C; }
  .menu-btn { background:#141F36; border-color:#24365C; }
  .app { background: radial-gradient(1200px 600px at 100% 0%, rgba(45,212,191,.06), transparent 60%); }
  .sidebar { background:#0F1A2E; border-color:#24365C; }
  .sidebar .brand { margin-bottom:10px; padding:14px 10px; border-radius:10px; background-color:#141F36;
    background-image:
      linear-gradient(45deg, transparent 46%, rgba(45,212,191,.18) 47% 53%, transparent 54%),
      linear-gradient(-45deg, transparent 46%, rgba(245,184,65,.14) 47% 53%, transparent 54%);
    background-size:16px 16px; }
  .sidebar nav a:hover { background:#1B2A4A; color:#E6EDF7; }
  .sidebar nav a.active { background:#1B2A4A; color:#2DD4BF; font-weight:600; }
  .card { background:#141F36; border-color:#24365C; border-radius:14px; box-shadow:0 10px 30px rgba(0,0,0,.22); }
  a { color:#7DD3FC; }
  a:hover { color:#BAE6FD; }
  input, select, textarea { background:#0B1220; border-color:#24365C; }
  button { background:#0D9488; }
  button:hover { background:#0F766E; }
  .balance { color:#2DD4BF; display:inline-block; padding-bottom:4px; border-bottom:3px solid transparent; border-image: linear-gradient(90deg,#2DD4BF,#F5B841) 1; }
  .grid a { background:#0F1A2E; border-color:#24365C; }
  .grid a:hover { border-color:#2DD4BF; background:#12203A; }
  .acct-card { background:#0F1A2E; border-color:#24365C; }
  .acct-card.selected { border-color:#2DD4BF; box-shadow:0 0 0 2px rgba(45,212,191,.45); }
  .acct-card.crypto.selected { border-color:#F5B841; box-shadow:0 0 0 2px rgba(245,184,65,.45); }
  .badge { background:rgba(45,212,191,.15); color:#5EEAD4; }
  .crypto .badge { background:rgba(245,184,65,.15); color:#F5B841; }
  .copy { border-color:#24365C; }
  th, td { border-color:#24365C; }
  .wrap { animation: rise .28s ease both; }
  @keyframes rise { from { opacity:0; transform: translateY(6px); } to { opacity:1; transform:none; } }
  .sidebar { display:flex; flex-direction:column; }
  .profile { margin-right:auto; position:relative; }
  .profile-btn { display:flex; align-items:center; gap:8px; background:#141F36; border:1px solid #24365C; color:#E6EDF7; padding:4px 8px; margin:0; width:auto; }
  .avatar { width:30px; height:30px; border-radius:50%; display:grid; place-items:center; background:linear-gradient(135deg,#2DD4BF,#F5B841); color:#0B1220; font-weight:800; font-size:14px; }
  .profile-name { font-size:14px; font-weight:600; }
  .chev { color:#94a3b8; font-size:12px; }
  .profile-menu { position:absolute; top:calc(100% + 6px); left:0; width:220px; background:#141F36; border:1px solid #24365C; border-radius:10px; box-shadow:0 10px 30px rgba(0,0,0,.4); padding:8px; z-index:40; }
  .profile-info { padding:8px; border-bottom:1px solid #24365C; margin-bottom:6px; display:flex; flex-direction:column; gap:2px; }
  .logout { width:100%; background:transparent; color:#fca5a5; border:1px solid #24365C; margin:0; }
  .logout:hover { background:#7f1d1d; color:#fff; }
  .side-logout { margin-top:auto; padding-top:12px; }
  .side-logout button { width:100%; margin:0; }
  @media (max-width:480px) { .profile-name, .chev { display:none; } }
  .toast-wrap { position:fixed; inset-inline-start:16px; bottom:calc(16px + env(safe-area-inset-bottom)); display:flex; flex-direction:column; gap:8px; z-index:80; max-width:min(92vw,360px); }
  .toast { background:#141F36; color:#E6EDF7; border:1px solid #2DD4BF; border-radius:10px; padding:10px 12px; box-shadow:0 12px 30px rgba(0,0,0,.35); font-size:13px; }
  .toast.error { border-color:#f87171; color:#fecaca; }
  dialog { border:1px solid #24365C; border-radius:14px; background:#141F36; color:#E6EDF7; padding:0; width:min(92vw,480px); max-height:85dvh; }
  dialog::backdrop { background:rgba(2,6,23,.65); }
  .dialog-body { padding:18px; }
  .dialog-actions { display:flex; gap:8px; justify-content:flex-end; margin-top:14px; flex-wrap:wrap; }
  .dialog-actions button { margin:0; }
  .conv-main { flex:1; min-width:0; background:transparent; border:0; color:inherit; text-align:inherit; padding:2px; margin:0; font-size:inherit; overflow-wrap:anywhere; }
  .conv-main:hover { background:transparent; }
  .chart-fallback { font-size:13px; color:#94A3BF; margin-top:8px; }
  .chart-fallback li { margin:4px 0; }
  button { min-height:40px; }
  .acts button, .copy { min-height:32px; }
  .wrap { padding-bottom: calc(24px + env(safe-area-inset-bottom)); }
  :root { --bg:#070D1A; --panel:#111C33; --panel-2:#0F1A2E; --line:#24365C; --line-soft:rgba(125,211,252,.14); --text:#E6EDF7; --muted:#94A3BF; --accent:#2DD4BF; --accent-2:#F5B841; --danger:#f87171; --radius:16px; --shadow:0 18px 45px rgba(0,0,0,.28); }
  body { background: radial-gradient(900px 480px at 100% -10%, rgba(45,212,191,.10), transparent 60%), radial-gradient(800px 500px at 0% 110%, rgba(245,184,65,.07), transparent 55%), var(--bg); line-height:1.65; }
  .skip-link { position:absolute; inset-inline-start:12px; top:-48px; z-index:100; background:var(--accent); color:#04211D; padding:8px 12px; border-radius:8px; font-weight:700; transition:top .15s; }
  .skip-link:focus { top:8px; text-decoration:none; }
  .sidebar { width:min(252px, 86vw); background:linear-gradient(180deg,#0D1830,#0A1326); padding:16px 12px; box-shadow:12px 0 35px rgba(0,0,0,.18); }
  .sidebar .brand { margin-bottom:10px; padding:14px 10px; border-radius:10px; background-color:#141F36; background-image:linear-gradient(45deg, transparent 46%, rgba(45,212,191,.18) 47% 53%, transparent 54%), linear-gradient(-45deg, transparent 46%, rgba(245,184,65,.14) 47% 53%, transparent 54%); background-size:16px 16px; }
  .sidebar nav a { display:flex; align-items:center; gap:10px; min-height:42px; border:1px solid transparent; }
  .sidebar nav a:hover { border-color:var(--line-soft); }
  .sidebar nav a.active { border-color:rgba(45,212,191,.28); background:linear-gradient(90deg, rgba(45,212,191,.14), rgba(45,212,191,.04)); }
  .nav-icon { width:20px; height:20px; flex:0 0 20px; display:grid; place-items:center; }
  .nav-icon svg { width:19px; height:19px; }
  .nav { min-height:54px; box-shadow:0 8px 24px rgba(0,0,0,.16); }
  .menu-btn, .profile-btn { min-height:42px; }
  .card { border-radius:var(--radius); border-color:var(--line-soft); background:linear-gradient(180deg, rgba(255,255,255,.025), rgba(255,255,255,0)), var(--panel); box-shadow:var(--shadow); }
  .card:hover { border-color:rgba(125,211,252,.22); }
  .wrap > .card:first-child { overflow:hidden; }
  input, select, textarea { border-radius:10px; transition:border-color .15s, box-shadow .15s; }
  input:focus, select:focus, textarea:focus { border-color:var(--accent); box-shadow:0 0 0 3px rgba(45,212,191,.18); outline:none; }
  button { border-radius:10px; font-weight:600; transition:transform .15s, background .15s, border-color .15s; }
  button:hover { transform:translateY(-1px); }
  button:disabled { opacity:.55; cursor:not-allowed; transform:none; }
  .btn-primary { display:inline-flex; align-items:center; justify-content:center; min-height:42px; padding:9px 16px; border-radius:10px; background:linear-gradient(135deg,#0D9488,#14B8A6); color:#fff; font-weight:700; text-decoration:none; }
  .btn-primary:hover { text-decoration:none; filter:brightness(1.08); }
  .btn-ghost { display:inline-flex; align-items:center; justify-content:center; min-height:42px; padding:9px 16px; border-radius:10px; border:1px solid var(--line); color:var(--text); text-decoration:none; background:rgba(255,255,255,.02); }
  .btn-ghost:hover { border-color:var(--accent); text-decoration:none; }
  .eyebrow { color:var(--accent); font-size:12px; font-weight:700; margin:0 0 4px; }
  .hero { display:grid; grid-template-columns:minmax(0,1.35fr) minmax(220px,.65fr); gap:20px; align-items:end; }
  .hero .filters { grid-column:1 / -1; }
  .hero-actions { display:flex; gap:10px; flex-wrap:wrap; margin-top:18px; }
  .stat-grid { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:10px; margin-top:14px; }
  .stat { background:rgba(2,6,23,.38); border:1px solid var(--line-soft); border-radius:12px; padding:12px; min-width:0; }
  .stat strong { display:block; font-size:18px; font-variant-numeric:tabular-nums; overflow-wrap:anywhere; }
  .stat span { color:var(--muted); font-size:12px; }
  .table-wrap { border-radius:12px; }
  thead th { position:sticky; top:0; background:#0D1830; z-index:1; }
  tbody tr:hover { background:rgba(45,212,191,.045); }
  .conv-main.active { background:rgba(45,212,191,.13); color:#99F6E4; border-radius:8px; }
  .aside-title { font-size:14px; margin:0 0 10px; color:var(--muted); }
  .chat aside { background:linear-gradient(180deg,#111C33,#0D1830); }
  .chat main { background:linear-gradient(180deg,#111C33,#0C162A); box-shadow:var(--shadow); }
  .bubble.user { background:linear-gradient(135deg,#0D9488,#2563EB); box-shadow:0 8px 20px rgba(13,148,136,.22); }
  .bubble.assistant { background:#0A1326; box-shadow:0 8px 20px rgba(0,0,0,.18); }
  .composer { position:sticky; bottom:0; background:linear-gradient(180deg, transparent, rgba(10,19,38,.92) 28%); padding-top:10px; }
  .chart-fallback ul { padding-inline-start:18px; margin:6px 0; }
  @media (max-width:720px) {
    .sidebar { width:min(252px, 86vw); }
    .hero { grid-template-columns:1fr; }
    .stat-grid { grid-template-columns:1fr 1fr; }
    .stat:last-child { grid-column:1 / -1; }
    .bubble { max-width:92%; }
    .hero-actions .btn-primary, .hero-actions .btn-ghost { flex:1; }
  }
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after { animation-duration:.01ms !important; transition-duration:.01ms !important; scroll-behavior:auto !important; }
  }
`;

const esc = (value: string) =>
  value.replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string,
  );

const fmt = (value: string | number) =>
  new Intl.NumberFormat("fa-IR", {
    numberingSystem: "latn",
    minimumFractionDigits: 6,
    maximumFractionDigits: 6,
  }).format(Number(value));

const navItems: [string, string][] = [
  ["/", "داشبورد"],
  ["/chat", "گفتگو"],
  ["/keys", "کلیدها"],
  ["/topup", "شارژ حساب"],
  ["/wallet", "پرداخت و مصرف"],
  ["/models", "مدل‌ها"],
];

const navIcons: Record<string, string> = {
  "/": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
  "/chat": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5c-1.5 0-3-.4-4.2-1.1L3 20l1.1-5.3A8.5 8.5 0 1 1 21 11.5Z"/></svg>',
  "/keys": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3M14 9l3 3"/></svg>',
  "/topup": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h4"/></svg>',
  "/wallet": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
  "/models": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5"/></svg>',
};

export function layout(title: string, body: string, wide = false, nav = true): string {
  const active = navItems.find(([, label]) => label === title)?.[0];
  const links = navItems
    .map(
      ([href, label]) =>
        `<a href="${href}"${href === active ? ' class="active"' : ""}${href === active ? ' aria-current="page"' : ""}><span class="nav-icon" aria-hidden="true">${navIcons[href] ?? ""}</span><span>${label}</span></a>`,
    )
    .join("");
  const content = nav
    ? `<a class="skip-link" href="#main">رفتن به محتوای اصلی</a>
      <div class="app">
        <aside class="sidebar" id="sidebar" aria-label="منوی اصلی">
          <a class="brand" href="/">مسیریاب هوش مصنوعی</a>
          <nav aria-label="ناوبری اصلی">${links}</nav>
          <form method="post" action="/logout" class="side-logout"><button type="submit">خروج</button></form>
        </aside>
        <div class="overlay" id="overlay"></div>
        <header class="nav">
          <button class="menu-btn" id="menuBtn" aria-label="باز و بسته کردن منو" aria-expanded="true" aria-controls="sidebar">☰</button>
          <a class="brand" href="/">مسیریاب</a>
          <div class="profile">
            <button class="profile-btn" id="profileBtn" aria-haspopup="menu" aria-expanded="false" aria-label="منوی کاربر">
              <span class="avatar" id="avatar">?</span>
              <span class="profile-name" id="profileName">کاربر</span>
              <span class="chev" aria-hidden="true">▾</span>
            </button>
            <div class="profile-menu" id="profileMenu" role="menu" hidden>
              <div class="profile-info"><strong id="menuName">کاربر</strong><span id="menuEmail" class="muted"></span><span id="menuBalance" class="muted"></span></div>
              <form method="post" action="/logout"><button type="submit" class="logout">خروج</button></form>
            </div>
          </div>
        </header>
        <main class="wrap${wide ? " wide" : ""}" id="main" tabindex="-1">${body}</main>
      </div>`
    : `<main class="wrap${wide ? " wide" : ""}" id="main" tabindex="-1">${body}</main>`;
  return `<!doctype html>
<html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#0B1220">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;500;700;800&display=swap" rel="stylesheet">
<title>${title} · مسیریاب هوش مصنوعی</title><style>${styles}</style>
<script>
window.toast = function (message, type) {
  var wrap = document.querySelector(".toast-wrap");
  if (!wrap) { wrap = document.createElement("div"); wrap.className = "toast-wrap"; wrap.setAttribute("aria-live", "polite"); document.addEventListener("DOMContentLoaded", function () { document.body.appendChild(wrap); }); if (document.body) document.body.appendChild(wrap); }
  var el = document.createElement("div");
  el.className = "toast" + (type === "error" ? " error" : "");
  el.setAttribute("role", type === "error" ? "alert" : "status");
  el.textContent = message;
  wrap.appendChild(el);
  setTimeout(function () { el.remove(); }, 3200);
};
window.apiFetch = async function (url, init) {
  const res = await fetch(url, init);
  const text = await res.text();
  let data = null;
  if (text) { try { data = JSON.parse(text); } catch { data = text; } }
  if (res.status === 401) { location.href = "/login"; throw new Error("نشست منقضی شده است"); }
  if (!res.ok) throw new Error((data && typeof data === "object" && (data.error || data.message)) || (typeof data === "string" && data ? data.slice(0, 200) : "خطایی رخ داده است"));
  return data;
};
</script></head>
<body>${content}
<script>
(function () {
  var b = document.getElementById("menuBtn"), o = document.getElementById("overlay"), body = document.body;
  if (b) {
    function syncMenuAria() {
      var open = window.innerWidth <= 720 ? body.classList.contains("menu-open") : !body.classList.contains("menu-hidden");
      b.setAttribute("aria-expanded", String(open));
    }
    if (localStorage.getItem("menu") === "hidden" && window.innerWidth > 720) body.classList.add("menu-hidden");
    syncMenuAria();
    b.addEventListener("click", function () {
      if (window.innerWidth <= 720) body.classList.toggle("menu-open");
      else {
        body.classList.toggle("menu-hidden");
        localStorage.setItem("menu", body.classList.contains("menu-hidden") ? "hidden" : "shown");
      }
      syncMenuAria();
    });
    if (o) o.addEventListener("click", function () { body.classList.remove("menu-open"); });
    document.querySelectorAll(".sidebar nav a").forEach(function (a) {
      a.addEventListener("click", function () { body.classList.remove("menu-open"); });
    });
    var pb = document.getElementById("profileBtn"), pm = document.getElementById("profileMenu");
    if (pb && pm) {
      apiFetch("/api/me").then(function (u) {
        var email = u.email || "";
        var name = email.split("@")[0] || "کاربر";
        document.getElementById("avatar").textContent = name.charAt(0).toUpperCase();
        document.getElementById("profileName").textContent = name;
        document.getElementById("menuName").textContent = name;
        document.getElementById("menuEmail").textContent = email;
        var mb = document.getElementById("menuBalance");
        if (mb && u.balance !== undefined) mb.textContent = "موجودی: " + Number(u.balance).toFixed(6);
      }).catch(function () {});
      function closeProfile() { pm.hidden = true; pb.setAttribute("aria-expanded", "false"); }
      pb.addEventListener("click", function (e) {
        e.stopPropagation();
        var open = pm.hidden;
        pm.hidden = !open;
        pb.setAttribute("aria-expanded", String(open));
      });
      document.addEventListener("click", function (e) {
        if (!pm.contains(e.target) && e.target !== pb) closeProfile();
      });
      document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeProfile(); });
    }
  }
})();
</script>
<script>document.querySelectorAll('time[data-iso]').forEach(function(el){el.textContent=new Date(el.dataset.iso).toLocaleString('fa-IR');});</script>
</body></html>`;
}

export function loginPage(error: boolean, registered = false): string {
  return layout(
    "ورود",
    `<div class="card">
      <h1>ورود</h1>
      ${registered ? '<div class="error" style="color:#86efac">ثبت‌نام انجام شد. اکنون وارد شوید.</div>' : ""}
      ${error ? '<div class="error">ایمیل یا رمز عبور نامعتبر است.</div>' : ""}
      <form method="post" action="/login">
        <label for="email">ایمیل</label>
        <input id="email" name="email" type="email" autocomplete="username" required>
        <label for="password">رمز عبور</label>
        <input id="password" name="password" type="password" autocomplete="current-password" required>
        <button type="submit">ورود</button>
      </form>
      <p class="muted">حساب ندارید؟ <a href="/register">ثبت‌نام</a></p>
    </div>`,
    false,
    false,
  );
}

export function registerPage(error?: string): string {
  return layout(
    "ثبت‌نام",
    `<div class="card">
      <h1>ثبت‌نام</h1>
      ${error ? `<div class="error">${esc(error)}</div>` : ""}
      <form method="post" action="/register">
        <label for="email">ایمیل</label>
        <input id="email" name="email" type="email" autocomplete="username" required>
        <label for="password">رمز عبور</label>
        <input id="password" name="password" type="password" autocomplete="new-password" minlength="8" required>
        <button type="submit">ثبت‌نام</button>
      </form>
      <p class="muted">حساب دارید؟ <a href="/login">ورود</a></p>
    </div>`,
    false,
    false,
  );
}

export type TxRow = {
  kind: string;
  amount: string;
  balanceAfter: string;
  note: string | null;
  createdAt: Date;
};

export type UsageRow = {
  clientModelName: string;
  status: string;
  promptTokens: number;
  completionTokens: number;
  cachedTokens: number;
  actualSell: string;
  apiKeyName: string | null;
  createdAt: Date;
};

const kindLabels: Record<string, string> = {
  topup: "شارژ",
  test_budget: "بودجه تست",
  usage: "مصرف",
  refund: "بازگشت",
  reserve: "رزرو",
  settle: "تسویه",
};

const statusLabels: Record<string, string> = {
  completed: "تکمیل شده",
  pending: "در انتظار",
  failed: "ناموفق",
};

export function walletPage(user: {
  email: string;
  balance: string;
  totalGranted: string;
  totalSpent: string;
  transactions: TxRow[];
  usage: UsageRow[];
}): string {
  const rows = user.transactions.length
    ? user.transactions
        .map(
          (t) => `<tr>
            <td>${kindLabels[t.kind] ?? t.kind}</td>
            <td>${fmt(t.amount)}</td>
            <td>${fmt(t.balanceAfter)}</td>
            <td class="muted">${esc(t.note ?? "")}</td>
            <td class="muted"><time data-iso="${t.createdAt.toISOString()}">${t.createdAt.toISOString()}</time></td>
          </tr>`,
        )
        .join("")
    : `<tr><td colspan="5" class="muted">تراکنشی وجود ندارد.</td></tr>`;

  const usageRows = user.usage.length
    ? user.usage
        .map(
          (u) => `<tr>
            <td>${esc(u.clientModelName)}</td>
            <td>${esc(u.apiKeyName || "گفتگو")}</td>
            <td>${u.promptTokens}</td>
            <td>${u.completionTokens}</td>
            <td>${u.cachedTokens}</td>
            <td>${fmt(u.actualSell)}</td>
            <td>${statusLabels[u.status] ?? u.status}</td>
            <td class="muted"><time data-iso="${u.createdAt.toISOString()}">${u.createdAt.toISOString()}</time></td>
          </tr>`,
        )
        .join("")
    : `<tr><td colspan="8" class="muted">درخواستی وجود ندارد.</td></tr>`;

  return layout(
    "پرداخت و مصرف",
    `<div class="card">
      <p class="eyebrow">پرداخت و مصرف</p>
      <h1>کیف پول</h1>
      <p class="muted">کاربر: <strong>${esc(user.email)}</strong></p>
      <p class="muted">موجودی قابل استفاده</p>
      <div class="balance">${fmt(user.balance)}</div>
      <div class="stat-grid" aria-label="خلاصه کیف پول">
        <div class="stat"><strong>${fmt(user.balance)}</strong><span>موجودی فعلی</span></div>
        <div class="stat"><strong>${fmt(user.totalGranted)}</strong><span>مجموع شارژ شده</span></div>
        <div class="stat"><strong>${fmt(user.totalSpent)}</strong><span>مجموع مصرف شده</span></div>
      </div>
      <div class="hero-actions">
        <a class="btn-primary" href="/topup">شارژ حساب</a>
        <a class="btn-ghost" href="/">بازگشت به داشبورد</a>
      </div>
      <form method="post" action="/logout"><button type="submit">خروج</button></form>
    </div>

    <div class="card">
      <h2>تراکنش‌ها</h2>
      <div class="table-wrap">
      <table>
        <thead><tr><th>نوع</th><th>مبلغ</th><th>موجودی پس از</th><th>یادداشت</th><th>زمان</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      </div>
    </div>

    <div class="card">
      <h2>مصرف</h2>
      <div class="table-wrap">
      <table>
        <thead><tr><th>مدل</th><th>کلید</th><th>توکن ورودی</th><th>توکن خروجی</th><th>کش‌شده</th><th>هزینه</th><th>وضعیت</th><th>زمان</th></tr></thead>
        <tbody>${usageRows}</tbody>
      </table>
      </div>
    </div>`,
    true,
  );
}

export function dashboardPage(
  user: {
    email: string;
    balance: string;
    totalGranted?: string;
    totalSpent?: string;
    totalRequests?: number;
  },
  period = "month",
): string {
  const periods: [string, string][] = [
    ["week", "هفته"],
    ["month", "ماه"],
    ["year", "سال"],
  ];
  return layout(
    "داشبورد",
    `<div class="card hero">
      <div class="links">
        <a href="/wallet">پرداخت</a>
        <a href="/chat">گفتگو</a>
      </div>
      <div>
        <p class="eyebrow">نمای کلی حساب</p>
        <h1>داشبورد</h1>
        <p class="muted">کاربر: <strong>${esc(user.email)}</strong></p>
        <p class="muted">موجودی قابل استفاده</p>
        <div class="balance">${fmt(user.balance)}</div>
        <div class="hero-actions">
          <a class="btn-primary" href="/chat">شروع گفتگو</a>
          <a class="btn-ghost" href="/topup">شارژ حساب</a>
        </div>
      </div>
      <div class="stat-grid" aria-label="خلاصه مصرف">
        <div class="stat"><strong>${fmt(user.totalGranted ?? "0")}</strong><span>مجموع شارژ شده</span></div>
        <div class="stat"><strong>${fmt(user.totalSpent ?? "0")}</strong><span>مجموع مصرف شده</span></div>
        <div class="stat"><strong>${user.totalRequests ?? 0}</strong><span>تعداد درخواست</span></div>
      </div>
      <div class="filters">
        ${periods
          .map(
            ([value, label]) =>
              `<a href="/?period=${value}" class="${value === period ? "active" : ""}">${label}</a>`,
          )
          .join("")}
      </div>
    </div>
    <div class="card">
      <div class="charts">
        <div><h2>مصرف به تفکیک مدل</h2><canvas id="modelChart" role="img" aria-label="نمودار مصرف به تفکیک مدل"></canvas><div id="modelSummary" class="chart-fallback">در حال بارگذاری…</div></div>
        <div><h2>مصرف به تفکیک کلید</h2><canvas id="keyChart" role="img" aria-label="نمودار مصرف به تفکیک کلید"></canvas><div id="keySummary" class="chart-fallback">در حال بارگذاری…</div></div>
        <div><h2>وب‌چت / API</h2><canvas id="surfaceChart" role="img" aria-label="نمودار وب‌چت و API"></canvas><div id="surfaceSummary" class="chart-fallback">در حال بارگذاری…</div></div>
      </div>
    </div>
    <script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js"></script>
    <script>
      const colors = ["#2DD4BF", "#F5B841", "#60A5FA", "#F472B6", "#A78BFA", "#34D399"];
      function makeChart(id, stats, type, summaryId) {
        const el = document.getElementById(id);
        if (!el) return;
        const clean = stats.filter(function (x) { return x && x.label !== undefined && x.label !== null; });
        const summary = document.getElementById(summaryId);
        const summaryHtml = clean.length
          ? "<ul>" + clean.map(function (x) { return "<li>" + String(x.label) + ": " + (Number(x.value) || 0).toFixed(6) + "</li>"; }).join("") + "</ul>"
          : "داده‌ای برای نمایش وجود ندارد.";
        if (!window.Chart) {
          if (summary) summary.innerHTML = summaryHtml;
          return;
        }
        if (summary) summary.innerHTML = "";
        new Chart(el, {
          type: type,
          data: {
            labels: clean.map(function (x) {
              return type === "doughnut"
                ? String(x.label) + " (" + (Number(x.value) || 0).toFixed(6) + ")"
                : String(x.label);
            }),
            datasets: [{
              label: "مصرف",
              data: clean.map(function (x) { return Number(x.value) || 0; }),
              backgroundColor: colors,
              borderColor: "#0F1A2E",
              borderWidth: 2
            }]
          },
          options: {
            plugins: { legend: { labels: { color: "#E6EDF7" } } },
            scales: type === "bar" ? {
              x: { ticks: { color: "#94A3BF" } },
              y: { ticks: { color: "#94A3BF" } }
            } : undefined
          }
        });
      }
      fetch("/api/usage/stats?period=${period}")
        .then(function (r) { return r.json(); })
        .then(function (s) {
          makeChart("modelChart", s.byModel, "doughnut", "modelSummary");
          makeChart("keyChart", s.byKey, "doughnut", "keySummary");
          makeChart("surfaceChart", s.bySurface, "doughnut", "surfaceSummary");
        })
        .catch(function () {
          ["modelSummary", "keySummary", "surfaceSummary"].forEach(function (id) {
            const el = document.getElementById(id);
            if (el) el.textContent = "خطا در بارگذاری نمودار";
          });
        });
    </script>`,
    true,
  );
}

export type CatalogItem = {
  name: string;
  sellIn: string;
  sellCache: string;
  sellOut: string;
  capabilities: string;
};

export function catalogPage(items: CatalogItem[]): string {
  const rows = items.length
    ? items
        .map(
          (m) =>
            `<tr><td>${esc(m.name)} <span class="badge">${esc(m.capabilities)}</span></td><td>${fmt(m.sellIn)}</td><td>${fmt(m.sellCache)}</td><td>${fmt(m.sellOut)}</td></tr>`,
        )
        .join("")
    : `<tr><td colspan="4" class="muted">مدلی موجود نیست.</td></tr>`;

  return layout(
    "مدل‌ها",
    `<div class="card">
      <h1>مدل‌های موجود</h1>
      <p class="muted">قیمت‌ها به ازای هر ۱ میلیون توکن است.</p>
      <div class="table-wrap">
      <table>
        <thead><tr><th>مدل</th><th>ورودی</th><th>کش</th><th>خروجی</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      </div>
    </div>`,
  );
}

export function chatPage(models: { name: string; capabilities: string }[]): string {
  const options = models
    .map((m) => `<option value="${esc(m.name)}">${esc(m.name)} · ${esc(m.capabilities)}</option>`)
    .join("");
  return layout(
    "گفتگو",
    `<style>
      .chat { display:flex; gap:12px; height: calc(100dvh - 170px); min-height: 420px; }
      .chat aside { width: 260px; background:#1e293b; border:1px solid #334155; border-radius:12px; padding:12px; overflow:auto; }
      .chat main { flex:1; min-width:0; background:#1e293b; border:1px solid #334155; border-radius:12px; padding:12px; display:flex; flex-direction:column; }
      .chat .row { display:flex; gap:8px; margin-bottom:8px; }
      .chat .row select { flex:1; padding:8px; border-radius:8px; border:1px solid #334155; background:#0f172a; color:#e2e8f0; min-width:0; }
      .chat ul { list-style:none; padding:0; margin:0; }
      .chat li { padding:8px; border-radius:8px; cursor:pointer; font-size:14px; overflow-wrap:anywhere; display:flex; align-items:center; justify-content:space-between; gap:6px; }
      .chat li .del { width:20px; height:20px; padding:0; margin:0; border-radius:50%; background:transparent; color:#fca5a5; border:1px solid #334155; font-size:14px; line-height:18px; }
      .chat li:hover { background:#0f172a; }
      #msgs { flex:1; overflow:auto; overscroll-behavior: contain; display:flex; flex-direction:column; gap:8px; padding:4px; }
      .bubble { padding:10px; border-radius:10px; max-width: 80%; white-space: pre-wrap; overflow-wrap:anywhere; }
      .bubble.user { background:#2563eb; align-self: flex-start; }
      .bubble.assistant { background:#0f172a; border:1px solid #334155; align-self: flex-end; }
      .meta { font-size:12px; color:#94a3b8; margin-top:6px; font-variant-numeric: tabular-nums; }
      .acts { display:flex; gap:6px; margin-top:6px; }
      .acts button { width:auto; padding:2px 8px; margin:0; font-size:12px; background:transparent; border:1px solid #334155; color:#93c5fd; }
      .bubble.assistant pre { background:#020617; padding:8px; border-radius:8px; overflow:auto; }
      .bubble.assistant code { font-family: ui-monospace, monospace; }
      .bubble.assistant p { margin:4px 0; }
      .bubble h1 { font-size: 16px; } .bubble h2 { font-size: 15px; } .bubble h3 { font-size: 14px; }
      .bubble ul { margin: 4px 0; padding-right: 18px; }
      .bubble pre { direction: ltr; text-align: left; }
      .bubble code { display: inline; background: #020617; padding: 1px 4px; border-radius: 4px; }
      .bubble pre code { background: transparent; padding: 0; }
      .attach { display:block; max-width: 220px; max-height: 220px; border-radius:8px; margin-top:6px; }
      .composer { display:flex; flex-direction:column; gap:8px; margin-top:8px; }
      .choose { display:inline-flex; align-items:center; gap:6px; align-self:flex-start; background:#1e293b; border:1px solid #334155; border-radius:8px; padding:6px 10px; cursor:pointer; font-size:13px; color:#93c5fd; margin:0; }
      .choose:hover { border-color:#2DD4BF; }
      .thumbs { display:flex; gap:6px; flex-wrap:wrap; }
      .thumbs .attach { width:64px; height:64px; object-fit:cover; margin:0; }
      .thumb { position:relative; }
      .thumb .rm { position:absolute; top:-6px; left:-6px; width:20px; height:20px; padding:0; margin:0; border-radius:50%; background:#dc2626; color:#fff; font-size:14px; line-height:18px; }
      #composer { display:flex; gap:8px; margin:0; }
      #composer textarea { flex:1; min-width:0; padding:10px; border-radius:8px; border:1px solid #334155; background:#0f172a; color:#e2e8f0; }
      .typing { display:flex; gap:4px; }
      .typing span { width:6px; height:6px; border-radius:50%; background:#94a3b8; animation: blink 1.2s infinite; }
      .typing span:nth-child(2) { animation-delay: .2s; }
      .typing span:nth-child(3) { animation-delay: .4s; }
      @keyframes blink { 0%, 80%, 100% { opacity: .2; } 40% { opacity: 1; } }
      @media (prefers-reduced-motion: reduce) { .typing span { animation: none; opacity: 1; } }
      @media (max-width: 720px) { .chat { flex-direction:column; height:auto; min-height:0; } .chat aside { width:auto; max-height:190px; } .chat main { min-height: 420px; } }
    </style>
    <div class="chat">
      <aside aria-label="فهرست گفتگوها">
        <h2 class="aside-title">گفتگوها</h2>
        <div class="row">
          <select id="model" aria-label="مدل">${options}</select>
          <button type="button" onclick="newChat()">جدید</button>
        </div>
        <ul id="convs"></ul>
      </aside>
      <main>
        <div id="msgs" role="log" aria-label="پیام‌های گفتگو" aria-live="polite"></div>
        <div class="composer">
          <label class="choose">＋ افزودن تصویر<input type="file" id="fileInput" accept="image/*" hidden></label>
          <div id="attachment" class="thumbs"></div>
          <form id="composer">
            <textarea id="inp" rows="1" aria-label="متن پیام" placeholder="پیام خود را بنویسید…"></textarea>
            <button type="submit">ارسال</button>
            <button type="button" id="stopBtn" onclick="stopGen()" style="display:none">توقف</button>
          </form>
        </div>
      </main>
    </div>
    <dialog id="editDialog">
      <form method="dialog" id="editForm">
        <div class="dialog-body">
          <h2>ویرایش پیام</h2>
          <label for="editText">متن پیام</label>
          <textarea id="editText" rows="4" required></textarea>
          <div class="dialog-actions">
            <button type="button" id="editCancel">انصراف</button>
            <button type="submit">ذخیره و ارسال دوباره</button>
          </div>
        </div>
      </form>
    </dialog>
    <script>
      const $ = (id) => document.getElementById(id);
      let convId = null;
      let uploadedFileId = null;
      let controller = null;
      let editingId = null;
      let oldest = null;
      let hasMore = false;
      let loading = false;
      const esc = (s) => (s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
      const F = String.fromCharCode(96);
      function mdText(t) {
        let x = esc(t);
        const inline = x.split(F);
        x = inline.map(function (p, i) { return i % 2 ? "<code>" + p.replace(/\\n/g, " ").trim() + "</code>" : p; }).join("");
        x = x.replace(/^### (.*)$/gm, "<h3>$1</h3>");
        x = x.replace(/^## (.*)$/gm, "<h2>$1</h2>");
        x = x.replace(/^# (.*)$/gm, "<h1>$1</h1>");
        x = x.replace(/^\\s*[-*] (.*)$/gm, "<li>$1</li>");
        x = x.replace(/^\\s*\\d+\\. (.*)$/gm, "<li>$1</li>");
        x = x.replace(/(<li>[\\s\\S]*?<\\/li>)(?!\\s*<li>)/g, "<ul>$1</ul>");
        x = x.replace(/\\*\\*([^*]+)\\*\\*/g, "<strong>$1</strong>");
        x = x.replace(/\\*([^*]+)\\*/g, "<em>$1</em>");
        x = x.replace(/\\[([^\\]]+)\\]\\(([^)]+)\\)/g, '<a href="$2" target="_blank">$1</a>');
        x = x.replace(/\\n{2,}/g, "</p><p>");
        return "<p>" + x + "</p>";
      }
      function md(s) {
        const fence = F + F + F;
        const parts = String(s || "").split(fence);
        let out = "";
        for (let i = 0; i < parts.length; i++) {
          if (i % 2 === 1) {
            const code = parts[i].replace(/^[^\\n]*\\n/, "").replace(/\\n$/, "");
            out += '<pre dir="ltr"><code>' + esc(code) + "</code></pre>";
          } else {
            out += mdText(parts[i]);
          }
        }
        return out;
      }
      let messagesById = {};
      async function loadConvs() {
        try {
          const items = await apiFetch("/api/conversations");
          $("convs").innerHTML = items.map((c) => '<li><button type="button" class="conv-main' + (c.id === convId ? ' active' : '') + '" onclick="selectConv(\\'' + c.id + '\\')">' + esc(c.title) + '</button><button type="button" class="del" aria-label="حذف گفتگو" onclick="event.stopPropagation();delConv(\\'' + c.id + '\\')">×</button></li>').join("");
        } catch (err) { toast(err.message, "error"); }
      }
      async function delConv(id) {
        try {
          await apiFetch("/api/conversations/" + id + "/delete", { method: "POST" });
          if (convId === id) { convId = null; $("msgs").innerHTML = ""; oldest = null; hasMore = false; }
          toast("گفتگو حذف شد");
          await loadConvs();
        } catch (err) { toast(err.message, "error"); }
      }
      async function newChat() {
        if (!$("model").value) { toast("ابتدا یک مدل انتخاب کنید", "error"); return; }
        try {
          const conv = await apiFetch("/api/conversations", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ clientModelName: $("model").value }) });
          convId = conv.id;
          await loadConvs();
          await loadMsgs();
        } catch (err) { toast(err.message, "error"); }
      }
      async function selectConv(id) { convId = id; await loadMsgs(); }
      async function loadMsgs() {
        if (!convId) { $("msgs").innerHTML = ""; return; }
        try {
          const data = await apiFetch("/api/conversations/" + convId);
          $("model").value = data.conversation.clientModelName;
          messagesById = {};
          data.messages.forEach(function (m) { messagesById[m.id] = m.content; });
          $("msgs").innerHTML = data.messages.map(function (m, i) { return renderMsg(m, i === data.messages.length - 1); }).join("");
          oldest = data.messages.length ? data.messages[0].createdAt : null;
          hasMore = !!data.hasMore;
          $("msgs").scrollTop = $("msgs").scrollHeight;
        } catch (err) { toast(err.message, "error"); }
      }
      async function loadOlder() {
        if (!convId || !hasMore || loading || !oldest) return;
        loading = true;
        const prevHeight = $("msgs").scrollHeight;
        const prevTop = $("msgs").scrollTop;
        try {
          const data = await apiFetch("/api/conversations/" + convId + "?before=" + encodeURIComponent(oldest));
          data.messages.forEach(function (m) { messagesById[m.id] = m.content; });
          $("msgs").insertAdjacentHTML("afterbegin", data.messages.map(function (m) { return renderMsg(m, false); }).join(""));
          if (data.messages.length) oldest = data.messages[0].createdAt;
          hasMore = !!data.hasMore;
          $("msgs").scrollTop = prevTop + ($("msgs").scrollHeight - prevHeight);
        } catch (err) { toast(err.message, "error"); }
        loading = false;
      }
      $("msgs").addEventListener("scroll", function () {
        if ($("msgs").scrollTop <= 40) loadOlder();
      });
      function renderMsg(m, last) {
        const cls = m.role === "user" ? "user" : "assistant";
        let meta = "";
        if (m.role !== "user" && m.promptTokens !== null) {
          meta = '<div class="meta">توکن ورودی: ' + m.promptTokens + " · خروجی: " + m.completionTokens + " · کش: " + m.cachedTokens + " · هزینه: " + Number(m.actualSell).toFixed(6) + "</div>";
        }
        const files = (m.attachments || []).map(function (a) {
          return '<img class="attach" src="/api/files/' + a.id + '" alt="' + esc(a.name) + '">';
        }).join("");
        const body = cls === "assistant" ? md(m.content) : esc(m.content);
        const acts = '<div class="acts"><button type="button" onclick="copyMsg(this)">کپی</button>' +
          (cls === "user"
            ? '<button type="button" onclick="editMsg(\\'' + m.id + '\\')">ویرایش</button>'
            : last ? '<button type="button" onclick="regen()">بازتولید</button>' : "") +
          "</div>";
        const rtl = /[\u0600-\u06FF]/.test(m.content || "");
        return '<div class="bubble ' + cls + '" dir="' + (rtl ? "rtl" : "ltr") + '" data-mid="' + m.id + '">' + body + files + meta + acts + "</div>";
      }
      $("model").addEventListener("change", async () => {
        if (!convId) return;
        try {
          await apiFetch("/api/conversations/" + convId, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ clientModelName: $("model").value }) });
          toast("مدل به‌روز شد");
        } catch (err) { toast(err.message, "error"); }
      });
      async function uploadFile(file) {
        const form = new FormData();
        form.append("file", file);
        try {
          const data = await apiFetch("/api/files", { method: "POST", body: form });
          uploadedFileId = data.id;
          $("attachment").innerHTML = '<div class="thumb"><img class="attach" src="' + data.url + '" alt="' + esc(data.name) + '"><button type="button" class="rm" aria-label="حذف تصویر" onclick="removeAttachment()">×</button></div>';
        } catch (err) { toast(err.message, "error"); }
      }
      $("fileInput").addEventListener("change", function () {
        const file = this.files && this.files[0];
        if (file) uploadFile(file);
      });
      $("inp").addEventListener("paste", function (e) {
        const items = (e.clipboardData && e.clipboardData.items) || [];
        for (const item of items) {
          if (item.type && item.type.indexOf("image/") === 0) {
            const file = item.getAsFile();
            if (file) {
              e.preventDefault();
              uploadFile(file);
              break;
            }
          }
        }
      });
      function removeAttachment() {
        uploadedFileId = null;
        $("attachment").innerHTML = "";
        $("fileInput").value = "";
      }
      async function copyMsg(btn) {
        const text = btn.closest(".bubble").textContent;
        try {
          await navigator.clipboard.writeText(text);
          toast("کپی شد");
        } catch {
          toast("کپی نشد", "error");
        }
      }
      function editMsg(id) {
        editingId = id;
        $("editText").value = messagesById[id] || "";
        $("editDialog").showModal();
        $("editText").focus();
      }
      $("editCancel").addEventListener("click", function () { $("editDialog").close(); });
      $("editForm").addEventListener("submit", async function (e) {
        e.preventDefault();
        const next = $("editText").value.trim();
        if (!next || !editingId) return;
        try {
          await apiFetch("/api/conversations/" + convId + "/messages/" + editingId, { method: "DELETE" });
          $("editDialog").close();
          await loadMsgs();
          $("inp").value = next;
          $("composer").requestSubmit();
        } catch (err) { toast(err.message, "error"); }
      });
      async function regen() {
        const assistants = document.querySelectorAll(".bubble.assistant");
        const lastAssistant = assistants[assistants.length - 1];
        const users = document.querySelectorAll(".bubble.user");
        const lastUser = users[users.length - 1];
        if (!lastAssistant || !lastUser) return;
        try {
          await apiFetch("/api/conversations/" + convId + "/messages/" + lastAssistant.dataset.mid, { method: "DELETE" });
          $("inp").value = messagesById[lastUser.dataset.mid] || lastUser.textContent;
          await loadMsgs();
          $("composer").requestSubmit();
        } catch (err) { toast(err.message, "error"); }
      }
      function stopGen() { if (controller) controller.abort(); }
      $("composer").addEventListener("submit", async (e) => {
        e.preventDefault();
        const text = $("inp").value.trim();
        if (!text) return;
        if (!convId) await newChat();
        if (!convId) return;
        $("inp").value = "";
        const btn = $("composer").querySelector("button");
        btn.disabled = true;
        btn.textContent = "در حال ارسال…";
        $("inp").disabled = true;
        const fileId = uploadedFileId;
        $("msgs").insertAdjacentHTML("beforeend", '<div class="bubble user">' + esc(text) + (fileId ? '<img class="attach" src="/api/files/' + fileId + '">' : "") + "</div>");
        uploadedFileId = null;
        $("attachment").innerHTML = "";
        $("fileInput").value = "";
        const assistant = document.createElement("div");
        assistant.className = "bubble assistant typing";
        assistant.innerHTML = "<span></span><span></span><span></span>";
        $("msgs").appendChild(assistant);
        $("msgs").scrollTop = $("msgs").scrollHeight;
        try {
          controller = new AbortController();
          $("stopBtn").style.display = "";
          const res = await fetch("/api/conversations/" + convId + "/messages", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ content: text, fileIds: fileId ? [fileId] : [] }),
            signal: controller.signal,
          });
          if (!res.ok) {
            const message = await res.text();
            assistant.textContent = message || "خطا در ارسال پیام";
            toast(assistant.textContent, "error");
            return;
          }
          if (!res.body) {
            assistant.textContent = "خطا در ارسال پیام";
            return;
          }
          const reader = res.body.getReader();
          const dec = new TextDecoder();
          let buf = "";
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buf += dec.decode(value, { stream: true });
            let idx;
            while ((idx = buf.indexOf("\\n")) >= 0) {
              const line = buf.slice(0, idx).trim();
              buf = buf.slice(idx + 1);
              if (!line.startsWith("data:")) continue;
              const data = line.slice(5).trim();
              if (!data || data === "[DONE]") continue;
              try {
                const json = JSON.parse(data);
                if (json.type === "image") {
                  assistant.classList.remove("typing");
                  assistant.innerHTML = '<img class="attach" src="' + json.url + '" alt="generated">';
                } else if (json.type === "meta") {
                  assistant.insertAdjacentHTML("beforeend", '<div class="meta">توکن ورودی: ' + json.promptTokens + " · خروجی: " + json.completionTokens + " · کش: " + json.cachedTokens + " · هزینه: " + Number(json.actualSell).toFixed(6) + "</div>");
                if (json.citations) {
                  try {
                    const cites = JSON.parse(json.citations);
                    assistant.insertAdjacentHTML("beforeend", '<div class="meta">منابع: ' + cites.map(function (c) { return '<a href="' + c.url + '" target="_blank">' + esc(c.title) + "</a>"; }).join(" · ") + "</div>");
                  } catch {}
                }
                } else {
                  if (assistant.classList.contains("typing")) {
                  assistant.classList.remove("typing");
                  assistant.textContent = "";
                }
                const delta = json.choices?.[0]?.delta?.content;
                const full = json.choices?.[0]?.message?.content;
                assistant.textContent += delta ?? full ?? "";
                }
              } catch {}
            }
            $("msgs").scrollTop = $("msgs").scrollHeight;
          }
          await loadConvs();
        } catch (err) {
          if (err && err.name === "AbortError") assistant.textContent += " (متوقف شد)";
          else assistant.textContent = "خطا در ارتباط با سرور";
        } finally {
          controller = null;
          $("stopBtn").style.display = "none";
          btn.disabled = false;
          btn.textContent = "ارسال";
          $("inp").disabled = false;
          $("inp").focus();
        }
      });
      loadConvs();
    </script>`,
    true,
  );
}

export type KeyRow = {
  id: string;
  keyPrefix: string;
  name: string;
  revoked: boolean;
  createdAt: Date;
};

export function keysPage(keys: KeyRow[], models: string[], baseUrl: string): string {
  const rows = keys.length
    ? keys
        .map(
          (k) => `<tr>
            <td>${esc(k.name || "بدون نام")}</td>
            <td>${esc(k.keyPrefix)}…</td>
            <td>${k.revoked ? "لغو شده" : "فعال"}</td>
            <td class="muted"><time data-iso="${k.createdAt.toISOString()}">${k.createdAt.toISOString()}</time></td>
            <td>${k.revoked ? "" : `<button type="button" onclick="revoke('${k.id}')">لغو</button>`}</td>
          </tr>`,
        )
        .join("")
    : `<tr><td colspan="5" class="muted">کلیدی وجود ندارد.</td></tr>`;

  const options = models.map((m) => `<option value="${esc(m)}">${esc(m)}</option>`).join("");

  return layout(
    "کلیدها",
    `<div class="card">
      <h1>کلیدهای API</h1>
      <button type="button" onclick="openKeyDialog()">ساخت کلید جدید</button>
      <div id="newKey"></div>
      <div class="table-wrap">
      <table>
        <thead><tr><th>نام</th><th>کلید</th><th>وضعیت</th><th>زمان</th><th></th></tr></thead>
        <tbody id="keyRows">${rows}</tbody>
      </table>
      </div>
    </div>

    <div class="card">
      <h2>استفاده در Kilo</h2>
      <p class="muted">آدرس پایه، کلید و نام مدل را در Kilo وارد کنید.</p>
      <label for="base">Base URL</label>
      <input id="base" value="${esc(baseUrl)}" readonly>
      <button type="button" onclick="copy($('base').value)">کپی آدرس</button>
      <label for="model">Model</label>
      <select id="model">${options}</select>
      <button type="button" onclick="copy($('model').value)">کپی نام مدل</button>
    </div>

    <dialog id="keyDialog">
      <form id="keyForm">
        <div class="dialog-body">
          <h2>ساخت کلید جدید</h2>
          <label for="keyName">نام کلید</label>
          <input id="keyName" maxlength="60" required>
          <div class="dialog-actions">
            <button type="button" id="keyCancel">انصراف</button>
            <button type="submit">ساخت کلید</button>
          </div>
        </div>
      </form>
    </dialog>

    <script>
      const $ = (id) => document.getElementById(id);
      function copy(text) {
        navigator.clipboard.writeText(text).then(function () { toast("کپی شد"); }, function () { toast("کپی نشد", "error"); });
      }
      function keyRow(k) {
        return '<tr><td>' + (k.name || "بدون نام") + '</td><td>' + k.keyPrefix + '…</td><td>' + (k.revoked ? "لغو شده" : "فعال") + '</td><td class="muted"><time data-iso="' + k.createdAt + '">' + k.createdAt + '</time></td><td>' + (k.revoked ? "" : '<button type="button" onclick="revoke(\\'' + k.id + '\\')">لغو</button>') + "</td></tr>";
      }
      async function loadKeys() {
        try {
          const keys = await apiFetch("/api/keys");
          $("keyRows").innerHTML = keys.map(keyRow).join("");
          document.querySelectorAll("time[data-iso]").forEach(function (el) { el.textContent = new Date(el.dataset.iso).toLocaleString("fa-IR"); });
        } catch (err) { toast(err.message, "error"); }
      }
      function openKeyDialog() {
        $("keyName").value = "";
        $("keyDialog").showModal();
        $("keyName").focus();
      }
      $("keyCancel").addEventListener("click", function () { $("keyDialog").close(); });
      $("keyForm").addEventListener("submit", async function (e) {
        e.preventDefault();
        const name = $("keyName").value.trim();
        if (!name) return;
        try {
          const data = await apiFetch("/api/keys", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name }) });
          $("keyDialog").close();
          $("newKey").innerHTML = '<p>کلید جدید (فقط یک بار نمایش می‌شود):</p><input id="rawKey" value="' + data.raw + '" readonly><button type="button" onclick="copy(this.previousElementSibling.value)">کپی کلید</button>';
          await loadKeys();
        } catch (err) { toast(err.message, "error"); }
      });
      async function revoke(id) {
        try {
          await apiFetch("/api/keys/" + id + "/revoke", { method: "POST" });
          toast("کلید لغو شد");
          await loadKeys();
        } catch (err) { toast(err.message, "error"); }
      }
      loadKeys();
    </script>`,
    true,
  );
}

export type TopupAccount = {
  id: string;
  bankName: string;
  accountName: string;
  accountNumber: string;
  iban: string | null;
  swift: string | null;
  currency: string;
  currencyCode: string | null;
  currencyName: string | null;
  rate: string | null;
  paymentMethod: string;
  description: string | null;
};

export type TopupRequest = {
  id: string;
  amount: string;
  currency: string;
  referenceCode: string;
  status: string;
  paidAt: Date | null;
  bankAccountId: string | null;
};

export function topupPage(accounts: TopupAccount[], requests: TopupRequest[]): string {
  const visible = requests.filter((r) => r.paidAt !== null);
  const requestRows = visible.length
    ? visible
        .map((r) => {
          const status =
            r.status === "approved"
              ? "تایید شده"
              : r.status === "rejected"
                ? "رد شده"
                : r.paidAt
                  ? "در انتظار بررسی پرداخت"
                  : "در انتظار پرداخت";
          const view =
            r.status === "pending" && r.paidAt
              ? ` · <a href="/topup/${r.id}">مشاهده</a>`
              : "";
          const account = accounts.find((a) => a.id === r.bankAccountId);
          const rate = account?.rate ? Number(account.rate) : 0;
          const equiv = rate ? Math.round(Number(r.amount) * rate).toLocaleString("fa-IR") : "";
          const amountText = equiv ? `${equiv} ${esc(account!.currencyName ?? account!.currencyCode ?? "")} (${fmt(r.amount)}$)` : `${fmt(r.amount)}$`;
          return `<div class="card">
            <p>مبلغ: ${amountText} · وضعیت: ${status}${view}</p>
            <p class="muted">کد پیگیری: <strong>${esc(r.referenceCode)}</strong></p>
          </div>`;
        })
        .join("")
    : `<p class="muted">درخواستی وجود ندارد.</p>`;

  const methods = [...new Set(accounts.map((a) => a.paymentMethod))];
  const methodAccounts = (method: string) => accounts.filter((a) => a.paymentMethod === method);
  const accountsJson = JSON.stringify(
    methods.reduce((acc, m) => ({ ...acc, [m]: methodAccounts(m) }), {}),
  ).replace(/</g, "\\u003c");

  return layout(
    "شارژ حساب",
    `<div class="card">
      <h1>شارژ حساب</h1>
      <label for="amount">مبلغ</label>
      <input id="amount" type="number" step="1" min="1" max="100" inputmode="numeric" pattern="[0-9]*" autocomplete="off">
      <div class="row">
        <button type="button" onclick="setAmount(1)">1$</button>
        <button type="button" onclick="setAmount(5)">5$</button>
        <button type="button" onclick="setAmount(10)">10$</button>
        <button type="button" onclick="setAmount(20)">20$</button>
        <button type="button" onclick="setAmount(30)">30$</button>
      </div>
      <label for="method">روش پرداخت</label>
      <select id="method" onchange="renderAccounts()">
        ${methods.map((m) => `<option value="${esc(m)}">${esc(m)}</option>`).join("")}
      </select>
      <div id="accounts"></div>
    </div>
    <div class="card">
      <h2>درخواست‌های من</h2>
      ${requestRows}
    </div>
    <script>
      const $ = (id) => document.getElementById(id);
      const accountsByMethod = ${accountsJson};
      function updateEquiv() {
        const amount = Number($("amount").value) || 0;
        document.querySelectorAll(".acct-card").forEach(function (card) {
          const rate = Number(card.dataset.rate) || 0;
          card.querySelector(".equiv").textContent = (amount * rate).toLocaleString("fa-IR", { maximumFractionDigits: 0 });
        });
      }
      function setAmount(v) { $("amount").value = v; updateEquiv(); }
      $("amount").addEventListener("input", updateEquiv);
      function selectCard(el) {
        document.querySelectorAll(".acct-card").forEach(function (c) { c.classList.remove("selected"); });
        el.classList.add("selected");
        el.querySelector('input[name="bankAccountId"]').checked = true;
      }
      document.addEventListener("change", function (e) {
        if (e.target && e.target.name === "bankAccountId") {
          document.querySelectorAll(".acct-card").forEach(function (c) { c.classList.remove("selected"); });
          var card = e.target.closest(".acct-card");
          if (card) card.classList.add("selected");
        }
      });
      function copyText(text) {
        navigator.clipboard.writeText(text).then(function () { toast("کپی شد"); }, function () { toast("کپی نشد", "error"); });
      }
      function renderAccounts() {
        const list = accountsByMethod[$("method").value] || [];
        $("accounts").innerHTML = list.length
          ? list.map(function (a) {
              const accent = a.paymentMethod === "رمز ارز" ? "crypto" : "card";
              return '<label class="acct-card ' + accent + '" data-rate="' + (a.rate || 0) + '">' +
                '<input type="radio" name="bankAccountId" value="' + a.id + '" class="acct-radio">' +
                '<div class="acct-head"><span class="badge">' + a.paymentMethod + '</span><strong>' + a.bankName + '</strong></div>' +
                '<div class="acct-name">' + a.accountName + '</div>' +
                '<div class="acct-num"><span>' + a.accountNumber + '</span>' +
                '<button type="button" class="copy" onclick="event.stopPropagation();copyText(this.dataset.copy)" data-copy="' + a.accountNumber + '">کپی</button></div>' +
                (a.iban ? '<div class="acct-row"><span>IBAN</span><span>' + a.iban + '</span><button type="button" class="copy" onclick="event.stopPropagation();copyText(this.dataset.copy)" data-copy="' + a.iban + '">کپی</button></div>' : '') +
                '<div class="acct-equiv">معادل: <span class="equiv">0</span> <span class="cur">' + (a.currencyName || a.currencyCode || a.currency) + '</span></div>' +
                '<button type="button" class="pay" onclick="event.stopPropagation();pay(\\'' + a.id + '\\')">پرداخت</button>' +
                '</label>';
            }).join("")
          : '<p class="muted">حسابی برای این روش پرداخت وجود ندارد.</p>';
      }
      async function pay(id) {
        const amount = $("amount").value;
        if (!amount) { toast("مبلغ را وارد کنید", "error"); return; }
        if (!/^[0-9]+$/.test(amount)) { toast("مبلغ باید عدد صحیح باشد", "error"); return; }
        if (Number(amount) > 100) { toast("حداکثر مبلغ ۱۰۰ دلار است", "error"); return; }
        location.href = "/topup/pay?amount=" + encodeURIComponent(amount) + "&bankAccountId=" + id;
      }
      renderAccounts();
    </script>`,
    true,
  );
}

export function topupPaymentPage(request: TopupRequest, accounts: TopupAccount[]): string {
  const rows = accounts.length
    ? accounts
        .map(
          (a) => `<tr>
            <td>${esc(a.bankName)}</td>
            <td>${esc(a.accountName)}</td>
            <td>${esc(a.accountNumber)}</td>
            <td class="muted">${esc(a.iban ?? "")}</td>
            <td class="muted">${esc(a.swift ?? "")}</td>
          </tr>`,
        )
        .join("")
    : `<tr><td colspan="5" class="muted">حسابی برای این روش پرداخت وجود ندارد.</td></tr>`;

  const descriptions = accounts
    .map((a) => a.description)
    .filter((d): d is string => !!d)
    .join("\n");

  return layout(
    "پرداخت",
    `<div class="card">
      <h1>پرداخت ${fmt(request.amount)} ${esc(request.currency)}</h1>
      <p class="muted">کد پیگیری: <strong>${esc(request.referenceCode)}</strong></p>
      <div class="table-wrap">
      <table>
        <thead><tr><th>بانک</th><th>نام صاحب حساب</th><th>شماره کارت / حساب</th><th>IBAN</th><th>SWIFT</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      </div>
      ${descriptions ? `<p style="white-space:pre-wrap">${esc(descriptions)}</p>` : ""}
      ${
        request.paidAt
          ? `<p class="muted">وضعیت: در انتظار بررسی پرداخت</p>`
          : `<button type="button" onclick="claim()">پرداخت کردم، بررسی</button>`
      }
      <p><a href="/topup">← بازگشت</a></p>
    </div>
    <script>
      async function claim() {
        try {
          await apiFetch("/api/topup/${request.id}/claim", { method: "POST" });
          location.href = "/topup";
        } catch (err) { toast(err.message, "error"); }
      }
    </script>`,
  );
}

export function topupPayPage(amount: string, account: TopupAccount): string {
  const copy = (text: string) =>
    `<button type="button" class="copy" onclick="copyText(this.dataset.copy)" data-copy="${esc(text)}">کپی</button>`;
  return layout(
    "پرداخت",
    `<div class="card">
      <h1 class="pay-amount">${(account.rate ? Math.round(Number(amount) * Number(account.rate)).toLocaleString("fa-IR") : Number(amount))} ${esc(account.currencyName ?? account.currencyCode ?? account.currency)} (${Number(amount)}$)</h1>
      ${account.description ? `<div class="pay-desc">${esc(account.description)}</div>` : ""}
      <div class="acct-head"><span class="badge">${esc(account.paymentMethod)}</span><strong>${esc(account.bankName)}</strong></div>
      <div class="acct-name">${esc(account.accountName)}</div>
      <div class="acct-num"><span>${esc(account.accountNumber)}</span>${copy(account.accountNumber)}</div>
      ${account.iban ? `<div class="acct-row"><span>IBAN</span><span>${esc(account.iban)}</span>${copy(account.iban)}</div>` : ""}
      <button type="button" onclick="claim()">پرداخت کردم، بررسی</button>
      <p><a href="/topup">← بازگشت</a></p>
    </div>
    <script>
      function copyText(text) {
        navigator.clipboard.writeText(text).then(function () { toast("کپی شد"); }, function () { toast("کپی نشد", "error"); });
      }
      async function claim() {
        try {
          await apiFetch("/api/topup/claim", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ amount: "${amount}", bankAccountId: "${account.id}" }) });
          location.href = "/topup";
        } catch (err) { toast(err.message, "error"); }
      }
    </script>`,
  );
}

export function verifyPage(email: string, error?: string): string {
  return layout(
    "تایید ایمیل",
    `<div class="card">
      <h1>تایید ایمیل</h1>
      <p class="muted">کد ارسال‌شده به <strong>${esc(email)}</strong> را وارد کنید.</p>
      ${error ? `<div class="error">${esc(error)}</div>` : ""}
      <form method="post" action="/verify">
        <label for="email">ایمیل</label>
        <input id="email" name="email" type="email" value="${esc(email)}" required>
        <label for="code">کد</label>
        <input id="code" name="code" inputmode="numeric" autocomplete="one-time-code" required>
        <button type="submit">تایید</button>
      </form>
      <form method="post" action="/verify/resend">
        <input type="hidden" name="email" value="${esc(email)}">
        <button type="submit">ارسال دوباره کد</button>
      </form>
    </div>`,
    false,
    false,
  );
}
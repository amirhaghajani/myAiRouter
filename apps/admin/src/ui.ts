const styles = `
  * { box-sizing: border-box; }
  body { font-family: system-ui, sans-serif; background:#0f172a; color:#e2e8f0; margin:0; }
  .wrap { max-width: 720px; margin: 60px auto; padding: 0 16px; }
  .wrap.wide { max-width: 1280px; }
  .table-wrap { overflow-x: auto; }
  .card { background:#1e293b; border:1px solid #334155; border-radius:12px; padding:24px; }
  h1 { font-size: 20px; margin: 0 0 16px; }
  label { display:block; font-size:13px; color:#94a3b8; margin: 12px 0 4px; }
  input { width:100%; padding:10px; border-radius:8px; border:1px solid #334155; background:#0f172a; color:#e2e8f0; }
  button { margin-top:16px; padding:10px 16px; border-radius:8px; border:0; background:#2563eb; color:white; cursor:pointer; }
  .error { color:#fca5a5; font-size:13px; margin-top:8px; }
  .muted { color:#94a3b8; font-size:14px; }
  a { color:#93c5fd; }
  table { width:100%; border-collapse: collapse; margin-top: 12px; }
  th, td { text-align:left; padding:8px; border-bottom:1px solid #334155; font-size:14px; vertical-align: middle; }
  select { width:100%; padding:10px; border-radius:8px; border:1px solid #334155; background:#0f172a; color:#e2e8f0; }
  dialog { border:1px solid #334155; border-radius:12px; background:#1e293b; color:#e2e8f0; max-width: 520px; width: 90%; max-height: 85vh; overflow: auto; }
  dialog::backdrop { background: rgba(0,0,0,0.6); }
  .inline { display:flex; align-items:center; gap:8px; margin: 8px 0 16px; }
  .inline label { margin:0; }
  .inline input { width:120px; margin:0; }
  .inline button { margin:0; width:auto; }
  .row { display:flex; gap:12px; margin:8px 0; }
  .chk { display:flex; align-items:center; gap:6px; margin:0; }
  .chk input { width:auto; margin:0; }
  .app { padding-left: 220px; transition: padding-left .2s; }
  body.menu-hidden .app { padding-left: 0; }
  .sidebar { position: fixed; top:0; left:0; width:220px; height:100vh; background:#111c33; border-right:1px solid #334155; z-index:20; padding:12px; display:flex; flex-direction:column; transition: transform .2s; }
  body.menu-hidden .sidebar { transform: translateX(-100%); }
  .sidebar .brand { display:block; font-weight:700; padding:6px 8px; color:#e2e8f0; text-decoration:none; }
  .sidebar nav { display:flex; flex-direction:column; gap:2px; margin-top:8px; }
  .sidebar nav a { padding:8px 10px; border-radius:8px; color:#94a3b8; text-decoration:none; font-size:14px; }
  .sidebar nav a:hover { background:#1e293b; color:#e2e8f0; }
  .sidebar nav a.active { background:#1e293b; color:#93c5fd; }
  .topbar { position: sticky; top:0; z-index:30; display:flex; align-items:center; gap:10px; padding:8px 12px; background:rgba(15,23,42,.92); border-bottom:1px solid #334155; }
  .menu-btn { background:#1e293b; color:#e2e8f0; border:1px solid #334155; border-radius:8px; width:38px; height:38px; padding:0; font-size:18px; margin:0; }
  .overlay { display:none; position:fixed; inset:0; background:rgba(0,0,0,.5); z-index:19; }
  .side-logout { margin-top:auto; padding-top:12px; }
  .side-logout button { width:100%; margin:0; }
  @media (max-width:720px) {
    .app { padding-left:0; }
    .sidebar { transform: translateX(-100%); box-shadow:8px 0 24px rgba(0,0,0,.4); }
    body.menu-open .sidebar { transform:translateX(0); }
    body.menu-open .overlay { display:block; }
    .wrap { margin:16px auto; padding:0 12px; }
    .card { padding:16px; }
  }
`;

const navItems: [string, string][] = [
  ["/", "Dashboard"],
  ["/providers", "Providers"],
  ["/models", "Models"],
  ["/users", "Users"],
  ["/usages", "Usages"],
  ["/transactions", "Transactions"],
  ["/bank-accounts", "Bank accounts"],
  ["/currencies", "Currencies"],
  ["/payments", "Payments"],
];

export function layout(title: string, body: string, wide = false, nav = true): string {
  const active = navItems.find(([, label]) => label === title)?.[0];
  const links = navItems
    .map(
      ([href, label]) =>
        `<a href="${href}"${href === active ? ' class="active"' : ""}>${label}</a>`,
    )
    .join("");
  const content = nav
    ? `<div class="app">
        <aside class="sidebar" id="sidebar">
          <a class="brand" href="/">AI Router</a>
          <nav>${links}</nav>
          <form method="post" action="/logout" class="side-logout"><button type="submit">Log out</button></form>
        </aside>
        <div class="overlay" id="overlay"></div>
        <header class="topbar">
          <button class="menu-btn" id="menuBtn" aria-label="Toggle menu">☰</button>
          <a class="brand" href="/">AI Router</a>
        </header>
        <div class="wrap${wide ? " wide" : ""}">${body}</div>
      </div>`
    : `<div class="wrap${wide ? " wide" : ""}">${body}</div>`;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · Admin</title><style>${styles}</style></head>
<body>${content}
<script>
(function () {
  var b = document.getElementById("menuBtn"), o = document.getElementById("overlay"), body = document.body;
  if (b) {
    if (localStorage.getItem("menu") === "hidden") body.classList.add("menu-hidden");
    b.addEventListener("click", function () {
      if (window.innerWidth <= 720) body.classList.toggle("menu-open");
      else {
        body.classList.toggle("menu-hidden");
        localStorage.setItem("menu", body.classList.contains("menu-hidden") ? "hidden" : "shown");
      }
    });
    if (o) o.addEventListener("click", function () { body.classList.remove("menu-open"); });
    document.querySelectorAll(".sidebar nav a").forEach(function (a) {
      a.addEventListener("click", function () { body.classList.remove("menu-open"); });
    });
  }
})();
</script>
<script>document.querySelectorAll('time[data-iso]').forEach(function(el){el.textContent=new Date(el.dataset.iso).toLocaleString();});</script>
</body></html>`;
}

export function loginPage(error: boolean): string {
  return layout(
    "Login",
    `<div class="card">
      <h1>Admin login</h1>
      ${error ? '<div class="error">Invalid email or password.</div>' : ""}
      <form method="post" action="/login">
        <label for="email">Email</label>
        <input id="email" name="email" type="email" autocomplete="username" required>
        <label for="password">Password</label>
        <input id="password" name="password" type="password" autocomplete="current-password" required>
        <button type="submit">Log in</button>
      </form>
    </div>`,
    false,
    false,
  );
}

export function dashboardPage(user: { email: string; isAdmin: boolean }): string {
  return layout(
    "Dashboard",
    `<div class="card">
      <h1>Admin dashboard</h1>
      <p class="muted">Signed in as <strong>${user.email}</strong> (${user.isAdmin ? "admin" : "user"})</p>
      <p><a href="/providers">Providers →</a> · <a href="/models">Models →</a> · <a href="/users">Users →</a> · <a href="/usages">Usages →</a> · <a href="/transactions">Transactions →</a> · <a href="/bank-accounts">Bank accounts →</a> · <a href="/payments">Payments →</a></p>
      <p class="muted">Models, pricing and budgets will appear in the next steps.</p>
      <form method="post" action="/logout"><button type="submit">Log out</button></form>
    </div>`,
  );
}

export type ProviderView = {
  id: string;
  name: string;
  baseUrl: string;
  budgetRemaining: string;
  currency: string;
  status: string;
};

export function providersListPage(items: ProviderView[]): string {
  const rows = items.length
    ? items
        .map(
          (p) => `<tr>
            <td>${p.name}</td>
            <td class="muted">${p.baseUrl}</td>
            <td>${Number(p.budgetRemaining).toFixed(6)} ${p.currency}</td>
            <td>${p.status}</td>
            <td><a href="/providers/${p.id}/models">Models</a> · <a href="/providers/${p.id}/edit">Edit</a></td>
            <td><form method="post" action="/providers/${p.id}/delete" onsubmit="return confirm('Delete provider?')"><button type="submit">Delete</button></form></td>
          </tr>`,
        )
        .join("")
    : `<tr><td colspan="6" class="muted">No providers yet.</td></tr>`;

  return layout(
    "Providers",
    `<div class="card">
      <h1>Providers</h1>
      <p><a href="/providers/new">+ New provider</a></p>
      <table>
        <thead><tr><th>Name</th><th>Base URL</th><th>Budget</th><th>Status</th><th></th><th></th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <p><a href="/">← Dashboard</a></p>
    </div>`,
  );
}

export function providerFormPage(
  provider: ProviderView | null,
  error?: string,
): string {
  const p = provider;
  return layout(
    p ? "Edit provider" : "New provider",
    `<div class="card">
      <h1>${p ? "Edit provider" : "New provider"}</h1>
      ${error ? `<div class="error">${error}</div>` : ""}
      <form method="post" action="${p ? `/providers/${p.id}` : "/providers"}">
        <label for="name">Name</label>
        <input id="name" name="name" value="${p?.name ?? ""}" required>
        <label for="baseUrl">Base URL</label>
        <input id="baseUrl" name="baseUrl" value="${p?.baseUrl ?? ""}" placeholder="https://api.provider.com/v1" required>
        <label for="apiKey">API token ${p ? "(leave blank to keep current)" : ""}</label>
        <input id="apiKey" name="apiKey" type="password" autocomplete="new-password" ${p ? "" : "required"}>
        <label for="budgetRemaining">Budget remaining</label>
        <input id="budgetRemaining" name="budgetRemaining" type="number" step="0.000001" min="0" value="${p ? Number(p.budgetRemaining) : 0}" required>
        <label for="currency">Currency</label>
        <input id="currency" name="currency" value="${p?.currency ?? "USD"}" maxlength="3" required>
        <label for="status">Status</label>
        <select id="status" name="status">
          <option value="active" ${p?.status === "active" ? "selected" : ""}>active</option>
          <option value="disabled" ${p?.status === "disabled" ? "selected" : ""}>disabled</option>
        </select>
        <button type="submit">Save</button>
      </form>
      <p><a href="/providers">← Providers</a></p>
    </div>`,
  );
}

export type ProviderModelView = {
  id: string;
  upstreamModelId: string;
  costIn: string;
  costCache: string;
  costOut: string;
  priority: number;
  supportsText: boolean;
  supportsImageInput: boolean;
  supportsImageGeneration: boolean;
  enabled: boolean;
  status: string;
};

export function providerModelsListPage(
  provider: { id: string; name: string },
  items: ProviderModelView[],
): string {
  const rows = items.length
    ? items
        .map(
          (m) => `<tr>
            <td>${m.upstreamModelId}</td>
            <td>${Number(m.costIn).toFixed(4)}</td>
            <td>${Number(m.costCache).toFixed(4)}</td>
            <td>${Number(m.costOut).toFixed(4)}</td>
            <td>${m.priority}</td>
            <td>${m.enabled ? "yes" : "no"}</td>
            <td><a href="/providers/${provider.id}/models/${m.id}/edit">Edit</a></td>
            <td><form method="post" action="/providers/${provider.id}/models/${m.id}/delete" onsubmit="return confirm('Delete model?')"><button type="submit">Delete</button></form></td>
          </tr>`,
        )
        .join("")
    : `<tr><td colspan="8" class="muted">No models yet.</td></tr>`;

  return layout(
    "Provider models",
    `<div class="card">
      <h1>Models · ${provider.name}</h1>
      <p class="muted">Costs are per 1M tokens.</p>
      <p><a href="/providers/${provider.id}/models/new">+ New model</a></p>
      <table>
        <thead><tr><th>Upstream model id</th><th>In</th><th>Cache</th><th>Out</th><th>Priority</th><th>Enabled</th><th></th><th></th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <p><a href="/providers">← Providers</a></p>
    </div>`,
  );
}

export function providerModelFormPage(
  provider: { id: string; name: string },
  model: ProviderModelView | null,
  error?: string,
): string {
  const m = model;
  return layout(
    m ? "Edit model" : "New model",
    `<div class="card">
      <h1>${m ? "Edit model" : "New model"} · ${provider.name}</h1>
      ${error ? `<div class="error">${error}</div>` : ""}
      <form method="post" action="${m ? `/providers/${provider.id}/models/${m.id}` : `/providers/${provider.id}/models`}">
        <label for="upstreamModelId">Upstream model id</label>
        <input id="upstreamModelId" name="upstreamModelId" value="${m?.upstreamModelId ?? ""}" placeholder="deepseek-v4.1-flash" required>
        <label for="costIn">Cost in (per 1M tokens)</label>
        <input id="costIn" name="costIn" type="number" step="0.000001" min="0" value="${m ? Number(m.costIn) : 0}" required>
        <label for="costCache">Cost cache (per 1M tokens)</label>
        <input id="costCache" name="costCache" type="number" step="0.000001" min="0" value="${m ? Number(m.costCache) : 0}" required>
        <label for="costOut">Cost out (per 1M tokens)</label>
        <input id="costOut" name="costOut" type="number" step="0.000001" min="0" value="${m ? Number(m.costOut) : 0}" required>
        <label for="priority">Priority (lower = preferred)</label>
        <input id="priority" name="priority" type="number" step="1" value="${m?.priority ?? 100}" required>
        <label>Capabilities</label>
        <div class="row">
          <label class="chk"><input type="checkbox" name="supportsText" value="true" ${m?.supportsText !== false ? "checked" : ""}> Text</label>
          <label class="chk"><input type="checkbox" name="supportsImageInput" value="true" ${m?.supportsImageInput ? "checked" : ""}> Image input</label>
          <label class="chk"><input type="checkbox" name="supportsImageGeneration" value="true" ${m?.supportsImageGeneration ? "checked" : ""}> Image generation</label>
        </div>
        <label for="enabled">Enabled</label>
        <select id="enabled" name="enabled">
          <option value="true" ${m?.enabled !== false ? "selected" : ""}>true</option>
          <option value="false" ${m?.enabled === false ? "selected" : ""}>false</option>
        </select>
        <label for="status">Status</label>
        <select id="status" name="status">
          <option value="active" ${m?.status === "active" ? "selected" : ""}>active</option>
          <option value="disabled" ${m?.status === "disabled" ? "selected" : ""}>disabled</option>
        </select>
        <button type="submit">Save</button>
      </form>
      <p><a href="/providers/${provider.id}/models">← Models</a></p>
    </div>`,
  );
}

export type ModelRow = {
  id: string;
  providerId: string;
  providerName: string;
  upstreamModelId: string;
  clientModelName: string;
  costIn: string;
  costCache: string;
  costOut: string;
  priority: number;
  supportsText: boolean;
  supportsImageInput: boolean;
  supportsImageGeneration: boolean;
  enabled: boolean;
  status: string;
  providerStatus: string;
};

export function modelsPage(
  providerOptions: { id: string; name: string }[],
  items: ModelRow[],
  profitPercent: number,
): string {
  const client = (cost: string) => (Number(cost) * (1 + profitPercent / 100)).toFixed(4);
  const rows = items.length
    ? items
        .map(
          (m) => `<tr>
            <td>${m.upstreamModelId}</td>
            <td>${m.clientModelName || "<span class='muted'>—</span>"}</td>
            <td><span class="badge">${[m.supportsText ? "text" : null, m.supportsImageInput ? "vision" : null, m.supportsImageGeneration ? "image-gen" : null].filter(Boolean).join("+") || "text"}</span></td>
            <td class="muted">${m.providerName}</td>
            <td>${Number(m.costIn).toFixed(4)}</td>
            <td>${client(m.costIn)}</td>
            <td>${Number(m.costCache).toFixed(4)}</td>
            <td>${client(m.costCache)}</td>
            <td>${Number(m.costOut).toFixed(4)}</td>
            <td>${client(m.costOut)}</td>
            <td>${m.priority}</td>
            <td>${m.enabled ? "yes" : "no"}</td>
            <td>${m.providerStatus !== "active" ? "disabled (provider)" : m.status}</td>
            <td>
              <button type="button" onclick="openEdit(this)"
                data-id="${m.id}" data-model="${m.upstreamModelId}" data-client="${m.clientModelName}" data-provider="${m.providerName}"
                data-in="${Number(m.costIn)}" data-cache="${Number(m.costCache)}" data-out="${Number(m.costOut)}"
                data-priority="${m.priority}" data-text="${m.supportsText}" data-vision="${m.supportsImageInput}" data-gen="${m.supportsImageGeneration}" data-enabled="${m.enabled}" data-status="${m.status}">Edit</button>
              <form method="post" action="/models/${m.id}/delete" onsubmit="return confirm('Delete model?')"><button type="submit">Delete</button></form>
            </td>
          </tr>`,
        )
        .join("")
    : `<tr><td colspan="14" class="muted">No models yet.</td></tr>`;

  const options = providerOptions
    .map((p) => `<option value="${p.id}">${p.name}</option>`)
    .join("");

  return layout(
    "Models",
    `<div class="card">
      <h1>Models</h1>
      <form method="post" action="/settings/profit" class="inline">
        <label for="profitPercent">Profit %</label>
        <input id="profitPercent" name="profitPercent" type="number" step="0.01" min="0" value="${profitPercent}" required>
        <button type="submit">Save profit</button>
      </form>
      <p><button type="button" onclick="openCreate()">+ New model</button></p>
      <div class="table-wrap">
      <table>
        <thead><tr><th>Model</th><th>Client model name</th><th>Capability</th><th>Provider</th><th>In</th><th>Client In</th><th>Cache</th><th>Client Cache</th><th>Out</th><th>Client Out</th><th>Priority</th><th>Enabled</th><th>Status</th><th></th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      </div>
      <p class="muted">Client prices = real cost × (1 + profit%). Costs are per 1M tokens. To edit providers, go to <a href="/providers">Providers</a>.</p>
      <p><a href="/">← Dashboard</a></p>
    </div>

    <dialog id="modelDialog">
      <form method="post" id="modelForm" action="/models">
        <h2 id="modelDialogTitle">New model</h2>
        <label for="f_model">Model name</label>
        <input id="f_model" name="upstreamModelId" required>
        <label for="f_client">Client model name (shown to users)</label>
        <input id="f_client" name="clientModelName" placeholder="deepseek-chat" required>
        <label for="f_provider">Provider</label>
        <select id="f_provider" name="providerId" required>${options}</select>
        <label for="f_in">Cost in (per 1M)</label>
        <input id="f_in" name="costIn" type="number" step="0.000001" min="0" value="0" required>
        <label for="f_cache">Cost cache (per 1M)</label>
        <input id="f_cache" name="costCache" type="number" step="0.000001" min="0" value="0" required>
        <label for="f_out">Cost out (per 1M)</label>
        <input id="f_out" name="costOut" type="number" step="0.000001" min="0" value="0" required>
        <label for="f_priority">Priority</label>
        <input id="f_priority" name="priority" type="number" step="1" value="100" required>
        <label>Capabilities</label>
        <div class="row">
          <label class="chk"><input type="checkbox" id="f_text" name="supportsText" value="true" checked> Text</label>
          <label class="chk"><input type="checkbox" id="f_vision" name="supportsImageInput" value="true"> Image input</label>
          <label class="chk"><input type="checkbox" id="f_gen" name="supportsImageGeneration" value="true"> Image generation</label>
        </div>
        <label for="f_enabled">Enabled</label>
        <select id="f_enabled" name="enabled">
          <option value="true">true</option>
          <option value="false">false</option>
        </select>
        <label for="f_status">Status</label>
        <select id="f_status" name="status">
          <option value="active">active</option>
          <option value="disabled">disabled</option>
        </select>
        <p>
          <button type="submit">Save</button>
          <button type="button" onclick="document.getElementById('modelDialog').close()">Cancel</button>
        </p>
      </form>
    </dialog>

    <script>
      const dlg = document.getElementById('modelDialog');
      const form = document.getElementById('modelForm');
      const title = document.getElementById('modelDialogTitle');
      const provider = document.getElementById('f_provider');
      function openCreate() {
        form.action = '/models';
        title.textContent = 'New model';
        document.getElementById('f_model').value = '';
        document.getElementById('f_client').value = '';
        document.getElementById('f_in').value = '0';
        document.getElementById('f_cache').value = '0';
        document.getElementById('f_out').value = '0';
        document.getElementById('f_priority').value = '100';
        document.getElementById('f_text').checked = true;
        document.getElementById('f_vision').checked = false;
        document.getElementById('f_gen').checked = false;
        document.getElementById('f_enabled').value = 'true';
        document.getElementById('f_status').value = 'active';
        provider.disabled = false;
        provider.required = true;
        dlg.showModal();
      }
      function openEdit(btn) {
        form.action = '/models/' + btn.dataset.id;
        title.textContent = 'Edit model';
        document.getElementById('f_model').value = btn.dataset.model;
        document.getElementById('f_client').value = btn.dataset.client;
        document.getElementById('f_in').value = btn.dataset.in;
        document.getElementById('f_cache').value = btn.dataset.cache;
        document.getElementById('f_out').value = btn.dataset.out;
        document.getElementById('f_priority').value = btn.dataset.priority;
        document.getElementById('f_text').checked = btn.dataset.text === 'true';
        document.getElementById('f_vision').checked = btn.dataset.vision === 'true';
        document.getElementById('f_gen').checked = btn.dataset.gen === 'true';
        document.getElementById('f_enabled').value = btn.dataset.enabled;
        document.getElementById('f_status').value = btn.dataset.status;
        provider.disabled = true;
        provider.required = false;
        dlg.showModal();
      }
    </script>`,
    true,
  );
}

export type PublicModelCard = {
  id: string;
  name: string;
  enabled: boolean;
  mapped: {
    providerModelId: string;
    upstreamModelId: string;
    providerName: string;
  }[];
  rates: {
    sellIn: string;
    sellCache: string;
    sellOut: string;
    profitPercent: number;
  };
};

export function publicModelsPage(
  items: PublicModelCard[],
  providerModelOptions: { id: string; label: string }[],
): string {
  const cards = items.length
    ? items
        .map((m) => {
          const mappedRows = m.mapped.length
            ? m.mapped
                .map(
                  (pm) => `<li>
                    ${pm.upstreamModelId} <span class="muted">· ${pm.providerName}</span>
                    <form method="post" action="/public-models/${m.id}/unmap" class="inline">
                      <input type="hidden" name="providerModelId" value="${pm.providerModelId}">
                      <button type="submit">Remove</button>
                    </form>
                  </li>`,
                )
                .join("")
            : `<li class="muted">No provider models mapped.</li>`;

          const options = providerModelOptions
            .map((o) => `<option value="${o.id}">${o.label}</option>`)
            .join("");

          return `<div class="card">
            <h2>${m.name} <span class="muted">(${m.enabled ? "enabled" : "disabled"})</span></h2>
            <p class="muted">Client sell (per 1M): In ${m.rates.sellIn} · Cache ${m.rates.sellCache} · Out ${m.rates.sellOut} · Profit ${m.rates.profitPercent}%</p>
            <ul>${mappedRows}</ul>
            <form method="post" action="/public-models/${m.id}/map" class="inline">
              <select name="providerModelId" required>${options}</select>
              <button type="submit">Map provider model</button>
            </form>
            <form method="post" action="/public-models/${m.id}" class="inline">
              <label for="name-${m.id}">Name</label>
              <input id="name-${m.id}" name="name" value="${m.name}" required>
              <label for="enabled-${m.id}">Enabled</label>
              <select id="enabled-${m.id}" name="enabled">
                <option value="true" ${m.enabled ? "selected" : ""}>true</option>
                <option value="false" ${m.enabled ? "" : "selected"}>false</option>
              </select>
              <button type="submit">Save</button>
            </form>
            <form method="post" action="/public-models/${m.id}/delete" onsubmit="return confirm('Delete public model?')">
              <button type="submit">Delete</button>
            </form>
          </div>`;
        })
        .join("")
    : `<div class="card"><p class="muted">No public models yet.</p></div>`;

  return layout(
    "Public models",
    `<div class="card">
      <h1>Public models</h1>
      <p class="muted">These are the only model names clients see. Map provider models to each one.</p>
      <form method="post" action="/public-models" class="inline">
        <label for="newName">New public model</label>
        <input id="newName" name="name" placeholder="deepseek-chat" required>
        <button type="submit">Add</button>
      </form>
      <p><a href="/">← Dashboard</a></p>
    </div>
    ${cards}`,
  );
}

export type UserRow = {
  id: string;
  email: string;
  creditBalance: string;
  isAdmin: boolean;
  status: string;
  txCount: number;
};

export function usersPage(items: UserRow[]): string {
  const rows = items.length
    ? items
        .map(
          (u) => `<tr>
            <td>${u.email}</td>
            <td>${Number(u.creditBalance).toFixed(6)}</td>
            <td>${u.isAdmin ? "admin" : "user"}</td>
            <td>${u.status}</td>
            <td>${u.txCount}</td>
            <td>
              <form method="post" action="/users/${u.id}/grant" class="inline">
                <input name="amount" type="number" step="0.000001" min="0" placeholder="Amount" required>
                <input name="note" placeholder="Note (optional)">
                <button type="submit">Grant test budget</button>
              </form>
            </td>
            <td>
              <form method="post" action="/users/${u.id}/status" class="inline">
                <input type="hidden" name="status" value="${u.status === "active" ? "disabled" : "active"}">
                <button type="submit">${u.status === "active" ? "Deactivate" : "Activate"}</button>
              </form>
              <form method="post" action="/users/${u.id}/delete" onsubmit="return confirm('Delete user and all their data?')">
                <button type="submit">Delete</button>
              </form>
            </td>
          </tr>`,
        )
        .join("")
    : `<tr><td colspan="7" class="muted">No users yet.</td></tr>`;

  return layout(
    "Users",
    `<div class="card">
      <h1>Users</h1>
      <p class="muted">Grant test budget as a recorded transaction. Balances are never edited directly.</p>
      <div class="table-wrap">
      <table>
        <thead><tr><th>Email</th><th>Credit</th><th>Role</th><th>Status</th><th>Transactions</th><th>Grant</th><th>Actions</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      </div>
      <p><a href="/">← Dashboard</a></p>
    </div>`,
    true,
  );
}

export type AdminUsageRow = {
  id: string;
  userEmail: string | null;
  clientModelName: string;
  upstreamModelId: string | null;
  providerName: string | null;
  surface: string;
  apiKeyName: string | null;
  status: string;
  promptTokens: number;
  completionTokens: number;
  cachedTokens: number;
  actualSell: string;
  actualCost: string;
  createdAt: Date;
  providerSentAt: Date | null;
  providerReceivedAt: Date | null;
  userSentAt: Date | null;
};

export function usagesPage(items: AdminUsageRow[]): string {
  const fmtDuration = (from: Date | null, to: Date | null) =>
    from && to ? `${to.getTime() - from.getTime()} ms` : "—";

  const rows = items.length
    ? items
        .map(
          (r) => `<tr>
            <td>${r.userEmail ?? ""}</td>
            <td>${r.upstreamModelId ?? r.clientModelName}</td>
            <td>${r.surface === "chat" ? "Chat" : "API"}</td>
            <td>${r.promptTokens}</td>
            <td>${r.completionTokens}</td>
            <td>${r.cachedTokens}</td>
            <td>${Number(r.actualSell).toFixed(6)}</td>
            <td>${(Number(r.actualSell) - Number(r.actualCost)).toFixed(6)}</td>
            <td>${r.status}</td>
            <td class="muted">${r.createdAt.toISOString()}</td>
            <td class="muted">${r.providerSentAt ? r.providerSentAt.toISOString() : "—"}</td>
            <td class="muted">${r.providerName ?? "—"}</td>
            <td>${fmtDuration(r.providerSentAt, r.providerReceivedAt)}</td>
            <td>${fmtDuration(r.providerReceivedAt, r.userSentAt)}</td>
          </tr>`,
        )
        .join("")
    : `<tr><td colspan="14" class="muted">No requests yet.</td></tr>`;

  return layout(
    "Usages",
    `<div class="card">
      <h1>Usages</h1>
      <div class="table-wrap">
      <table>
        <thead><tr><th>User</th><th>Model</th><th>Source</th><th>In</th><th>Out</th><th>Cached</th><th>Cost</th><th>Profit</th><th>Status</th><th>Received</th><th>Sent to provider</th><th>Provider</th><th>Provider duration</th><th>Send-to-user duration</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      </div>
      <p><a href="/">← Dashboard</a></p>
    </div>`,
    true,
  );
}

export type AdminTxRow = {
  id: string;
  userEmail: string;
  kind: string;
  amount: string;
  balanceAfter: string;
  note: string | null;
  createdAt: Date;
};

export function transactionsPage(items: AdminTxRow[]): string {
  const rows = items.length
    ? items
        .map(
          (t) => `<tr>
            <td>${t.userEmail}</td>
            <td>${t.kind}</td>
            <td>${Number(t.amount).toFixed(6)}</td>
            <td>${Number(t.balanceAfter).toFixed(6)}</td>
            <td class="muted">${t.note ?? ""}</td>
            <td class="muted"><time data-iso="${t.createdAt.toISOString()}">${t.createdAt.toISOString()}</time></td>
          </tr>`,
        )
        .join("")
    : `<tr><td colspan="6" class="muted">No transactions yet.</td></tr>`;

  return layout(
    "Transactions",
    `<div class="card">
      <h1>Transactions</h1>
      <div class="table-wrap">
      <table>
        <thead><tr><th>User</th><th>Type</th><th>Amount</th><th>Balance after</th><th>Note</th><th>Time</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      </div>
      <p><a href="/">← Dashboard</a></p>
    </div>`,
    true,
  );
}

export type BankAccountRow = {
  id: string;
  bankName: string;
  accountName: string;
  accountNumber: string;
  iban: string | null;
  swift: string | null;
  currency: string;
  currencyId: string | null;
  currencyCode: string | null;
  rate: string | null;
  paymentMethod: string;
  description: string | null;
  enabled: boolean;
};

export function bankAccountsPage(
  items: BankAccountRow[],
  currencies: { id: string; code: string; name: string }[],
): string {
  const rows = items.length
    ? items
        .map(
          (b) => `<tr>
            <td>${b.bankName}</td>
            <td>${b.accountName}</td>
            <td>${b.accountNumber}</td>
            <td class="muted">${b.iban ?? ""}</td>
            <td>${b.currencyCode ?? b.currency}${b.rate ? ` (1$= ${Number(b.rate)})` : ""}</td>
            <td>${b.paymentMethod}</td>
            <td class="muted">${b.description ?? ""}</td>
            <td>${b.enabled ? "yes" : "no"}</td>
            <td>
            <button type="button" onclick="openEdit(this)" data-id="${b.id}" data-bank="${b.bankName}" data-account="${b.accountName}" data-number="${b.accountNumber}" data-iban="${b.iban ?? ""}" data-swift="${b.swift ?? ""}" data-currency="${b.currency}" data-currency-id="${b.currencyId ?? ""}" data-payment="${b.paymentMethod}" data-description="${b.description ?? ""}" data-enabled="${b.enabled}">Edit</button>
            <form method="post" action="/bank-accounts/${b.id}/delete" onsubmit="return confirm('Delete account?')"><button type="submit">Delete</button></form>
          </td>
          </tr>`,
        )
        .join("")
    : `<tr><td colspan="9" class="muted">No bank accounts yet.</td></tr>`;

  return layout(
    "Bank accounts",
    `<p><a href="/">← Dashboard</a></p>
    <div class="card">
      <h1>Bank accounts</h1>
      <p><button type="button" onclick="resetAdd()">+ Add account</button></p>
      <div class="table-wrap">
      <table>
        <thead><tr><th>Bank</th><th>Account name</th><th>Number</th><th>IBAN</th><th>Currency</th><th>Payment method</th><th>Description</th><th>Enabled</th><th></th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      </div>
      <p><a href="/">← Dashboard</a></p>
    </div>

    <dialog id="bankDialog">
      <form method="post" action="/bank-accounts" id="bankForm">
        <h2 id="bankDialogTitle">Add account</h2>
        <label for="bankName">Bank name</label>
        <input id="bankName" name="bankName" required>
        <label for="accountName">Account name</label>
        <input id="accountName" name="accountName" required>
        <label for="accountNumber">Account number</label>
        <input id="accountNumber" name="accountNumber" type="text" inputmode="numeric" placeholder="1234-5678-9012" required>
        <label for="iban">IBAN</label>
        <input id="iban" name="iban">
        <label for="swift">SWIFT</label>
        <input id="swift" name="swift">
        <label for="currency">Currency</label>
        <select id="currency" name="currencyId" required>
          ${currencies.map((c) => `<option value="${c.id}">${c.name} (${c.code})</option>`).join("")}
        </select>
        <label for="paymentMethod">Payment method</label>
        <select id="paymentMethod" name="paymentMethod">
          <option value="کارت به کارت">کارت به کارت</option>
          <option value="رمز ارز">رمز ارز</option>
        </select>
        <label for="description">Payment description</label>
        <textarea id="description" name="description" rows="2" placeholder="لطفا به این شماره کارت به نام علی مبلغ را واریز کنید"></textarea>
        <label for="enabled">Enabled</label>
        <select id="enabled" name="enabled">
          <option value="true">true</option>
          <option value="false">false</option>
        </select>
        <p>
          <button type="submit">Add</button>
          <button type="button" onclick="document.getElementById('bankDialog').close()">Cancel</button>
        </p>
      </form>
    </dialog>
    <script>
      function resetAdd() {
        var f = document.getElementById("bankForm");
        f.action = "/bank-accounts";
        f.reset();
        document.getElementById("bankDialogTitle").textContent = "Add account";
        document.getElementById("currency").selectedIndex = 0;
        document.querySelector('input[name="supportsText"]').checked = true;
        document.querySelector('input[name="supportsImage"]').checked = false;
        document.getElementById("bankDialog").showModal();
      }
      function openEdit(btn) {
        var f = document.getElementById("bankForm");
        f.action = "/bank-accounts/" + btn.dataset.id;
        document.getElementById("bankDialogTitle").textContent = "Edit account";
        document.getElementById("bankName").value = btn.dataset.bank;
        document.getElementById("accountName").value = btn.dataset.account;
        document.getElementById("accountNumber").value = btn.dataset.number;
        document.getElementById("iban").value = btn.dataset.iban;
        document.getElementById("swift").value = btn.dataset.swift;
        document.getElementById("currency").value = btn.dataset.currencyId;
        document.getElementById("paymentMethod").value = btn.dataset.payment;
        document.getElementById("description").value = btn.dataset.description;
        document.getElementById("enabled").value = btn.dataset.enabled;
        document.querySelector('input[name="supportsText"]').checked = btn.dataset.text === "true";
        document.querySelector('input[name="supportsImage"]').checked = btn.dataset.image === "true";
        document.getElementById("bankDialog").showModal();
      }
    </script>`,
    true,
  );
}

export type CurrencyRow = {
  id: string;
  code: string;
  name: string;
  rate: string;
  enabled: boolean;
};

export function currenciesPage(items: CurrencyRow[]): string {
  const rows = items.length
    ? items
        .map(
          (c) => `<tr>
            <td>${c.code}</td>
            <td>${c.name}</td>
            <td>1$ = ${Number(c.rate)}</td>
            <td>${c.enabled ? "yes" : "no"}</td>
            <td><form method="post" action="/currencies/${c.id}/delete" onsubmit="return confirm('Delete currency?')"><button type="submit">Delete</button></form></td>
          </tr>`,
        )
        .join("")
    : `<tr><td colspan="5" class="muted">No currencies yet.</td></tr>`;

  return layout(
    "Currencies",
    `<div class="card">
      <h1>Currencies</h1>
      <div class="table-wrap">
      <table>
        <thead><tr><th>Code</th><th>Name</th><th>Rate (per 1 USD)</th><th>Enabled</th><th></th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      </div>
      <p><a href="/">← Dashboard</a></p>
    </div>
    <div class="card">
      <h2>Add currency</h2>
      <form method="post" action="/currencies">
        <label for="code">Code</label>
        <input id="code" name="code" placeholder="IRR" required>
        <label for="name">Name</label>
        <input id="name" name="name" placeholder="ریال" required>
        <label for="rate">Rate (units per 1 USD)</label>
        <input id="rate" name="rate" type="number" step="0.000001" min="0" required>
        <label for="enabled">Enabled</label>
        <select id="enabled" name="enabled">
          <option value="true">true</option>
          <option value="false">false</option>
        </select>
        <button type="submit">Add</button>
      </form>
    </div>`,
    true,
  );
}

export type PaymentRow = {
  id: string;
  userEmail: string;
  amount: string;
  currency: string;
  referenceCode: string;
  status: string;
  paidAt: Date | null;
  creditedAmount: string | null;
  note: string | null;
  createdAt: Date;
  currencyCode: string | null;
  currencyName: string | null;
  rate: string | null;
};

export function paymentsPage(items: PaymentRow[]): string {
  const rows = items.length
    ? items
        .map((p) => {
          const rate = p.rate ? Number(p.rate) : 0;
          const equiv = rate ? Math.round(Number(p.amount) * rate).toLocaleString("fa-IR") : "";
          const amountText = equiv
            ? `${equiv} ${p.currencyName ?? p.currencyCode ?? ""} (${Number(p.amount).toFixed(6)}$)`
            : `${Number(p.amount).toFixed(6)} ${p.currency}`;
          return `<tr>
            <td>${p.userEmail}</td>
            <td>${amountText}</td>
            <td>${p.referenceCode}</td>
            <td>${p.status}</td>
            <td class="muted">${p.paidAt ? p.paidAt.toISOString() : "—"}</td>
            <td>
              ${
                p.status === "pending"
                  ? `<form method="post" action="/payments/${p.id}/approve" class="inline">
                       <input name="creditedAmount" type="number" step="0.000001" min="0" value="${Number(p.amount)}" required>
                       <input name="note" placeholder="Note">
                       <button type="submit">Approve</button>
                     </form>
                     <form method="post" action="/payments/${p.id}/reject" class="inline">
                       <input name="note" placeholder="Reject reason">
                       <button type="submit">Reject</button>
                     </form>`
                  : `<span class="muted">${p.creditedAmount ? Number(p.creditedAmount).toFixed(6) : ""} ${p.note ?? ""}</span>`
              }
            </td>
          </tr>`;
        })
        .join("")
    : `<tr><td colspan="6" class="muted">No payment requests.</td></tr>`;

  return layout(
    "Payments",
    `<div class="card">
      <h1>Payments</h1>
      <div class="table-wrap">
      <table>
        <thead><tr><th>User</th><th>Amount</th><th>Reference</th><th>Status</th><th>Paid at</th><th>Action</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      </div>
      <p><a href="/">← Dashboard</a></p>
    </div>`,
    true,
  );
}
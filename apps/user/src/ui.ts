const styles = `
  * { box-sizing: border-box; }
  body { font-family: system-ui, sans-serif; background:#0f172a; color:#e2e8f0; margin:0; }
  .wrap { max-width: 720px; margin: 60px auto; padding: 0 16px; }
  .wrap.wide { max-width: 1100px; }
  .table-wrap { overflow-x: auto; }
  .card { background:#1e293b; border:1px solid #334155; border-radius:12px; padding:24px; }
  h1 { font-size: 20px; margin: 0 0 16px; }
  label { display:block; font-size:13px; color:#94a3b8; margin: 12px 0 4px; }
  input { width:100%; padding:10px; border-radius:8px; border:1px solid #334155; background:#0f172a; color:#e2e8f0; }
  button { margin-top:16px; padding:10px 16px; border-radius:8px; border:0; background:#2563eb; color:white; cursor:pointer; }
  .error { color:#fca5a5; font-size:13px; margin-top:8px; }
  .muted { color:#94a3b8; font-size:14px; }
  a { color:#93c5fd; text-decoration: none; }
  a:hover { text-decoration: underline; }
  .balance { font-size: 28px; font-weight: 600; }
  table { width:100%; border-collapse: collapse; margin-top: 12px; }
  th, td { text-align:left; padding:8px; border-bottom:1px solid #334155; font-size:14px; }
`;

export function layout(title: string, body: string, wide = false): string {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · My AI Router</title><style>${styles}</style></head>
<body><div class="wrap${wide ? " wide" : ""}">${body}</div></body></html>`;
}

export function loginPage(error: boolean): string {
  return layout(
    "Login",
    `<div class="card">
      <h1>Log in</h1>
      ${error ? '<div class="error">Invalid email or password.</div>' : ""}
      <form method="post" action="/login">
        <label for="email">Email</label>
        <input id="email" name="email" type="email" autocomplete="username" required>
        <label for="password">Password</label>
        <input id="password" name="password" type="password" autocomplete="current-password" required>
        <button type="submit">Log in</button>
      </form>
      <p class="muted">New account? Signup is coming in a later step.</p>
    </div>`,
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
  createdAt: Date;
};

export function dashboardPage(user: {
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
            <td>${t.kind}</td>
            <td>${Number(t.amount).toFixed(6)}</td>
            <td>${Number(t.balanceAfter).toFixed(6)}</td>
            <td class="muted">${t.note ?? ""}</td>
            <td class="muted">${t.createdAt.toISOString()}</td>
          </tr>`,
        )
        .join("")
    : `<tr><td colspan="5" class="muted">No transactions yet.</td></tr>`;

  const usageRows = user.usage.length
    ? user.usage
        .map(
          (u) => `<tr>
            <td>${u.clientModelName}</td>
            <td>${u.promptTokens}</td>
            <td>${u.completionTokens}</td>
            <td>${u.cachedTokens}</td>
            <td>${Number(u.actualSell).toFixed(6)}</td>
            <td>${u.status}</td>
            <td class="muted">${u.createdAt.toISOString()}</td>
          </tr>`,
        )
        .join("")
    : `<tr><td colspan="7" class="muted">No requests yet.</td></tr>`;

  return layout(
    "Dashboard",
    `<div class="card">
      <h1>Dashboard</h1>
      <p class="muted">Signed in as <strong>${user.email}</strong></p>
      <p class="muted">Available balance</p>
      <div class="balance">${Number(user.balance).toFixed(6)}</div>
      <p class="muted">Total granted: ${Number(user.totalGranted).toFixed(6)} · Total spent: ${Number(user.totalSpent).toFixed(6)}</p>
      <h2>Transactions</h2>
      <div class="table-wrap">
      <table>
        <thead><tr><th>Type</th><th>Amount</th><th>Balance after</th><th>Note</th><th>Time</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      </div>
      <h2>Usage</h2>
      <div class="table-wrap">
      <table>
        <thead><tr><th>Model</th><th>In tokens</th><th>Out tokens</th><th>Cached</th><th>Cost</th><th>Status</th><th>Time</th></tr></thead>
        <tbody>${usageRows}</tbody>
      </table>
      </div>
      <p><a href="/models">Available models →</a></p>
      <form method="post" action="/logout"><button type="submit">Log out</button></form>
    </div>`,
    true,
  );
}

export type CatalogItem = {
  name: string;
  sellIn: string;
  sellCache: string;
  sellOut: string;
};

export function catalogPage(items: CatalogItem[]): string {
  const rows = items.length
    ? items
        .map(
          (m) => `<tr><td>${m.name}</td><td>${Number(m.sellIn).toFixed(4)}</td><td>${Number(m.sellCache).toFixed(4)}</td><td>${Number(m.sellOut).toFixed(4)}</td></tr>`,
        )
        .join("")
    : `<tr><td colspan="4" class="muted">No models available.</td></tr>`;

  return layout(
    "Models",
    `<div class="card">
      <h1>Available models</h1>
      <p class="muted">Prices are per 1M tokens.</p>
      <table>
        <thead><tr><th>Model</th><th>In</th><th>Cache</th><th>Out</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <p><a href="/">← Dashboard</a></p>
    </div>`,
  );
}
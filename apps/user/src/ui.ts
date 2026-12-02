const styles = `
  * { box-sizing: border-box; }
  body { font-family: system-ui, sans-serif; background:#0f172a; color:#e2e8f0; margin:0; }
  .wrap { max-width: 720px; margin: 60px auto; padding: 0 16px; }
  .card { background:#1e293b; border:1px solid #334155; border-radius:12px; padding:24px; }
  h1 { font-size: 20px; margin: 0 0 16px; }
  label { display:block; font-size:13px; color:#94a3b8; margin: 12px 0 4px; }
  input { width:100%; padding:10px; border-radius:8px; border:1px solid #334155; background:#0f172a; color:#e2e8f0; }
  button { margin-top:16px; padding:10px 16px; border-radius:8px; border:0; background:#2563eb; color:white; cursor:pointer; }
  .error { color:#fca5a5; font-size:13px; margin-top:8px; }
  .muted { color:#94a3b8; font-size:14px; }
  .balance { font-size: 28px; font-weight: 600; }
`;

export function layout(title: string, body: string): string {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · My AI Router</title><style>${styles}</style></head>
<body><div class="wrap">${body}</div></body></html>`;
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

export function dashboardPage(user: { email: string; balance: string }): string {
  return layout(
    "Dashboard",
    `<div class="card">
      <h1>Dashboard</h1>
      <p class="muted">Signed in as <strong>${user.email}</strong></p>
      <p class="muted">Available balance</p>
      <div class="balance">${user.balance}</div>
      <p class="muted">Chat and usage history will appear in later steps.</p>
      <form method="post" action="/logout"><button type="submit">Log out</button></form>
    </div>`,
  );
}
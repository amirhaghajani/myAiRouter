const styles = `
  * { box-sizing: border-box; }
  body { font-family: system-ui, "Segoe UI", Tahoma, sans-serif; background:#0f172a; color:#e2e8f0; margin:0; }
  .wrap { max-width: 720px; margin: 60px auto; padding: 0 16px; }
  .wrap.wide { max-width: 1100px; }
  .table-wrap { overflow-x: auto; }
  .card { background:#1e293b; border:1px solid #334155; border-radius:12px; padding:24px; margin-bottom:16px; }
  h1 { font-size: 20px; margin: 0 0 16px; }
  h2 { font-size: 16px; margin: 20px 0 8px; }
  label { display:block; font-size:13px; color:#94a3b8; margin: 12px 0 4px; }
  input { width:100%; padding:10px; border-radius:8px; border:1px solid #334155; background:#0f172a; color:#e2e8f0; }
  button { margin-top:16px; padding:10px 16px; border-radius:8px; border:0; background:#2563eb; color:white; cursor:pointer; }
  .error { color:#fca5a5; font-size:13px; margin-top:8px; }
  .muted { color:#94a3b8; font-size:14px; }
  a { color:#93c5fd; text-decoration: none; }
  a:hover { text-decoration: underline; }
  .balance { font-size: 28px; font-weight: 600; }
  table { width:100%; border-collapse: collapse; margin-top: 12px; }
  th, td { text-align:right; padding:8px; border-bottom:1px solid #334155; font-size:14px; }
`;

export function layout(title: string, body: string, wide = false): string {
  return `<!doctype html>
<html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · مسیریاب هوش مصنوعی</title><style>${styles}</style></head>
<body><div class="wrap${wide ? " wide" : ""}">${body}</div>
<script>document.querySelectorAll('time[data-iso]').forEach(function(el){el.textContent=new Date(el.dataset.iso).toLocaleString('fa-IR');});</script>
</body></html>`;
}

export function loginPage(error: boolean): string {
  return layout(
    "ورود",
    `<div class="card">
      <h1>ورود</h1>
      ${error ? '<div class="error">ایمیل یا رمز عبور نامعتبر است.</div>' : ""}
      <form method="post" action="/login">
        <label for="email">ایمیل</label>
        <input id="email" name="email" type="email" autocomplete="username" required>
        <label for="password">رمز عبور</label>
        <input id="password" name="password" type="password" autocomplete="current-password" required>
        <button type="submit">ورود</button>
      </form>
      <p class="muted">ثبت‌نام به‌زودی فعال می‌شود.</p>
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
            <td>${Number(t.amount).toFixed(6)}</td>
            <td>${Number(t.balanceAfter).toFixed(6)}</td>
            <td class="muted">${t.note ?? ""}</td>
            <td class="muted"><time data-iso="${t.createdAt.toISOString()}">${t.createdAt.toISOString()}</time></td>
          </tr>`,
        )
        .join("")
    : `<tr><td colspan="5" class="muted">تراکنشی وجود ندارد.</td></tr>`;

  const usageRows = user.usage.length
    ? user.usage
        .map(
          (u) => `<tr>
            <td>${u.clientModelName}</td>
            <td>${u.apiKeyName || "گفتگو"}</td>
            <td>${u.promptTokens}</td>
            <td>${u.completionTokens}</td>
            <td>${u.cachedTokens}</td>
            <td>${Number(u.actualSell).toFixed(6)}</td>
            <td>${statusLabels[u.status] ?? u.status}</td>
            <td class="muted"><time data-iso="${u.createdAt.toISOString()}">${u.createdAt.toISOString()}</time></td>
          </tr>`,
        )
        .join("")
    : `<tr><td colspan="8" class="muted">درخواستی وجود ندارد.</td></tr>`;

  return layout(
    "پرداخت و مصرف",
    `<div class="card">
      <h1>پرداخت و مصرف</h1>
      <p class="muted">کاربر: <strong>${user.email}</strong></p>
      <p class="muted">موجودی قابل استفاده</p>
      <div class="balance">${Number(user.balance).toFixed(6)}</div>
      <p class="muted">مجموع شارژ شده: ${Number(user.totalGranted).toFixed(6)} · مجموع مصرف شده: ${Number(user.totalSpent).toFixed(6)}</p>
      <p><a href="/topup">شارژ حساب ←</a></p>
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

export function dashboardPage(user: { email: string; balance: string }): string {
  return layout(
    "داشبورد",
    `<div class="card">
      <h1>داشبورد</h1>
      <p class="muted">کاربر: <strong>${user.email}</strong></p>
      <p class="muted">موجودی: ${Number(user.balance).toFixed(6)}</p>
      <p>
        <a href="/chat">گفتگو ←</a> ·
        <a href="/keys">کلیدهای API ←</a> ·
        <a href="/topup">شارژ حساب ←</a> ·
        <a href="/wallet">پرداخت و مصرف ←</a> ·
        <a href="/models">مدل‌های موجود ←</a>
      </p>
      <form method="post" action="/logout"><button type="submit">خروج</button></form>
    </div>`,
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
    : `<tr><td colspan="4" class="muted">مدلی موجود نیست.</td></tr>`;

  return layout(
    "مدل‌ها",
    `<div class="card">
      <h1>مدل‌های موجود</h1>
      <p class="muted">قیمت‌ها به ازای هر ۱ میلیون توکن است.</p>
      <table>
        <thead><tr><th>مدل</th><th>ورودی</th><th>کش</th><th>خروجی</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <p><a href="/">← داشبورد</a></p>
    </div>`,
  );
}

export function chatPage(models: string[]): string {
  const options = models.map((m) => `<option value="${m}">${m}</option>`).join("");
  return layout(
    "گفتگو",
    `<style>
      .chat { display:flex; gap:12px; height: calc(100vh - 120px); }
      .chat aside { width: 260px; background:#1e293b; border:1px solid #334155; border-radius:12px; padding:12px; overflow:auto; }
      .chat main { flex:1; background:#1e293b; border:1px solid #334155; border-radius:12px; padding:12px; display:flex; flex-direction:column; }
      .chat .row { display:flex; gap:8px; margin-bottom:8px; }
      .chat .row select { flex:1; padding:8px; border-radius:8px; border:1px solid #334155; background:#0f172a; color:#e2e8f0; }
      .chat ul { list-style:none; padding:0; margin:0; }
      .chat li { padding:8px; border-radius:8px; cursor:pointer; font-size:14px; }
      .chat li:hover { background:#0f172a; }
      #msgs { flex:1; overflow:auto; display:flex; flex-direction:column; gap:8px; padding:4px; }
      .bubble { padding:10px; border-radius:10px; max-width: 80%; white-space: pre-wrap; }
      .bubble.user { background:#2563eb; align-self: flex-start; }
      .bubble.assistant { background:#0f172a; border:1px solid #334155; align-self: flex-end; }
      .meta { font-size:12px; color:#94a3b8; margin-top:6px; }
      #composer { display:flex; gap:8px; margin-top:8px; }
      #composer textarea { flex:1; padding:10px; border-radius:8px; border:1px solid #334155; background:#0f172a; color:#e2e8f0; }
    </style>
    <p><a href="/">← بازگشت به داشبورد</a></p>
    <div class="chat">
      <aside>
        <div class="row">
          <select id="model">${options}</select>
          <button type="button" onclick="newChat()">جدید</button>
        </div>
        <ul id="convs"></ul>
      </aside>
      <main>
        <div id="msgs"></div>
        <form id="composer">
          <textarea id="inp" rows="1" placeholder="پیام خود را بنویسید..."></textarea>
          <button type="submit">ارسال</button>
        </form>
      </main>
    </div>
    <script>
      const $ = (id) => document.getElementById(id);
      let convId = null;
      const esc = (s) => (s || "").replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
      async function loadConvs() {
        const res = await fetch("/api/conversations");
        const items = await res.json();
        $("convs").innerHTML = items.map((c) => '<li onclick="selectConv(\\'' + c.id + '\\')">' + esc(c.title) + "</li>").join("");
      }
      async function newChat() {
        if (!$("model").value) { alert("ابتدا یک مدل انتخاب کنید"); return; }
        const res = await fetch("/api/conversations", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ clientModelName: $("model").value }) });
        const conv = await res.json();
        convId = conv.id;
        await loadConvs();
        await loadMsgs();
      }
      async function selectConv(id) { convId = id; await loadMsgs(); }
      async function loadMsgs() {
        if (!convId) { $("msgs").innerHTML = ""; return; }
        const res = await fetch("/api/conversations/" + convId);
        const data = await res.json();
        $("model").value = data.conversation.clientModelName;
        $("msgs").innerHTML = data.messages.map(renderMsg).join("");
        $("msgs").scrollTop = $("msgs").scrollHeight;
      }
      function renderMsg(m) {
        const cls = m.role === "user" ? "user" : "assistant";
        let meta = "";
        if (m.role !== "user" && m.promptTokens !== null) {
          meta = '<div class="meta">توکن ورودی: ' + m.promptTokens + " · خروجی: " + m.completionTokens + " · کش: " + m.cachedTokens + " · هزینه: " + Number(m.actualSell).toFixed(6) + "</div>";
        }
        return '<div class="bubble ' + cls + '">' + esc(m.content) + meta + "</div>";
      }
      $("model").addEventListener("change", async () => {
        if (!convId) return;
        await fetch("/api/conversations/" + convId, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ clientModelName: $("model").value }) });
      });
      $("composer").addEventListener("submit", async (e) => {
        e.preventDefault();
        const text = $("inp").value.trim();
        if (!text) return;
        if (!convId) await newChat();
        if (!convId) return;
        $("inp").value = "";
        const btn = $("composer").querySelector("button");
        btn.disabled = true;
        btn.textContent = "در حال ارسال...";
        $("inp").disabled = true;
        $("msgs").insertAdjacentHTML("beforeend", '<div class="bubble user">' + esc(text) + "</div>");
        const assistant = document.createElement("div");
        assistant.className = "bubble assistant";
        $("msgs").appendChild(assistant);
        try {
          const res = await fetch("/api/conversations/" + convId + "/messages", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ content: text }) });
          if (!res.ok || !res.body) {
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
                if (json.type === "meta") {
                  assistant.insertAdjacentHTML("beforeend", '<div class="meta">توکن ورودی: ' + json.promptTokens + " · خروجی: " + json.completionTokens + " · کش: " + json.cachedTokens + " · هزینه: " + Number(json.actualSell).toFixed(6) + "</div>");
                } else {
                  assistant.textContent += json.choices?.[0]?.delta?.content ?? "";
                }
              } catch {}
            }
            $("msgs").scrollTop = $("msgs").scrollHeight;
          }
          await loadConvs();
        } catch {
          assistant.textContent = "خطا در ارتباط با سرور";
        } finally {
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

export function keysPage(
  keys: KeyRow[],
  models: string[],
  baseUrl: string,
): string {
  const rows = keys.length
    ? keys
        .map(
          (k) => `<tr>
            <td>${k.name || "بدون نام"}</td>
            <td>${k.keyPrefix}…</td>
            <td>${k.revoked ? "لغو شده" : "فعال"}</td>
            <td class="muted"><time data-iso="${k.createdAt.toISOString()}">${k.createdAt.toISOString()}</time></td>
            <td>${k.revoked ? "" : `<button type="button" onclick="revoke('${k.id}')">لغو</button>`}</td>
          </tr>`,
        )
        .join("")
    : `<tr><td colspan="5" class="muted">کلیدی وجود ندارد.</td></tr>`;

  const options = models.map((m) => `<option value="${m}">${m}</option>`).join("");

  return layout(
    "کلیدها",
    `<p><a href="/">← بازگشت به داشبورد</a></p>
    <div class="card">
      <h1>کلیدهای API</h1>
      <button type="button" onclick="create()">ساخت کلید جدید</button>
      <div id="newKey"></div>
      <div class="table-wrap">
      <table>
        <thead><tr><th>نام</th><th>کلید</th><th>وضعیت</th><th>زمان</th><th></th></tr></thead>
        <tbody id="keyRows">${rows}</tbody>
      </table>
      </div>
      <p><a href="/">← داشبورد</a></p>
    </div>

    <div class="card">
      <h2>استفاده در Kilo</h2>
      <p class="muted">آدرس پایه، کلید و نام مدل را در Kilo وارد کنید.</p>
      <label for="base">Base URL</label>
      <input id="base" value="${baseUrl}" readonly>
      <button type="button" onclick="copy($('base').value)">کپی آدرس</button>
      <label for="model">Model</label>
      <select id="model">${options}</select>
      <button type="button" onclick="copy($('model').value)">کپی نام مدل</button>
    </div>

    <script>
      const $ = (id) => document.getElementById(id);
      function copy(text) {
        if (navigator.clipboard) {
          navigator.clipboard.writeText(text).then(function () { alert("کپی شد"); }, function () { alert("کپی نشد"); });
        } else {
          alert(text);
        }
      }
      function keyRow(k) {
        return '<tr><td>' + (k.name || "بدون نام") + '</td><td>' + k.keyPrefix + '…</td><td>' + (k.revoked ? "لغو شده" : "فعال") + '</td><td class="muted"><time data-iso="' + k.createdAt + '">' + k.createdAt + '</time></td><td>' + (k.revoked ? "" : '<button type="button" onclick="revoke(\\'' + k.id + '\\')">لغو</button>') + "</td></tr>";
      }
      async function loadKeys() {
        const res = await fetch("/api/keys");
        const keys = await res.json();
        $("keyRows").innerHTML = keys.map(keyRow).join("");
        document.querySelectorAll("time[data-iso]").forEach(function (el) { el.textContent = new Date(el.dataset.iso).toLocaleString("fa-IR"); });
      }
      async function create() {
        const name = prompt("نام کلید:", "");
        if (!name || !name.trim()) return;
        const res = await fetch("/api/keys", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: name.trim() }) });
        const data = await res.json();
        $("newKey").innerHTML = '<p>کلید جدید (فقط یک بار نمایش می‌شود):</p><input id="rawKey" value="' + data.raw + '" readonly><button type="button" onclick="copy(this.previousElementSibling.value)">کپی کلید</button>';
        await loadKeys();
      }
      async function revoke(id) {
        await fetch("/api/keys/" + id + "/revoke", { method: "POST" });
        await loadKeys();
      }
      loadKeys();
    </script>`,
    true,
  );
}

export type TopupAccount = {
  bankName: string;
  accountName: string;
  accountNumber: string;
  iban: string | null;
  swift: string | null;
  currency: string;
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
};

export function topupPage(
  accounts: TopupAccount[],
  requests: TopupRequest[],
): string {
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
          return `<div class="card">
            <p>مبلغ: ${Number(r.amount).toFixed(6)} ${r.currency} · وضعیت: ${status}${view}</p>
            <p class="muted">کد پیگیری: <strong>${r.referenceCode}</strong></p>
          </div>`;
        })
        .join("")
    : `<p class="muted">درخواستی وجود ندارد.</p>`;

  const methods = [...new Set(accounts.map((a) => a.paymentMethod))];
  const methodAccounts = (method: string) => accounts.filter((a) => a.paymentMethod === method);

  return layout(
    "شارژ حساب",
    `<p><a href="/wallet">← بازگشت</a></p>
    <div class="card">
      <h1>شارژ حساب</h1>
      <label for="amount">مبلغ</label>
      <input id="amount" type="number" step="0.000001" min="0">
      <label for="method">روش پرداخت</label>
      <select id="method" onchange="renderAccounts()">
        ${methods.map((m) => `<option value="${m}">${m}</option>`).join("")}
      </select>
      <div id="accounts"></div>
      <button type="button" onclick="create()">ادامه</button>
    </div>
    <div class="card">
      <h2>درخواست‌های من</h2>
      ${requestRows}
    </div>
    <script>
      const $ = (id) => document.getElementById(id);
      const accountsByMethod = ${JSON.stringify(methods.reduce((acc, m) => ({ ...acc, [m]: methodAccounts(m) }), {}))};
      function renderAccounts() {
        const list = accountsByMethod[$("method").value] || [];
        $("accounts").innerHTML = list.length
          ? list.map((a) => '<label class="muted"><input type="radio" name="bankAccountId" value="' + a.id + '"> ' + a.bankName + " · " + a.accountName + "</label>").join("")
          : '<p class="muted">حسابی برای این روش پرداخت وجود ندارد.</p>';
      }
      async function create() {
        const amount = $("amount").value;
        const selected = document.querySelector('input[name="bankAccountId"]:checked');
        if (!amount) { alert("مبلغ را وارد کنید"); return; }
        if (!selected) { alert("یک حساب را انتخاب کنید"); return; }
        const res = await fetch("/api/topup", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ amount, bankAccountId: selected.value }) });
        if (res.ok) { const data = await res.json(); location.href = "/topup/" + data.id; }
        else alert(await res.text());
      }
      renderAccounts();
    </script>`,
    true,
  );
}

export function topupPaymentPage(
  request: TopupRequest,
  accounts: TopupAccount[],
): string {
  const rows = accounts.length
    ? accounts
        .map(
          (a) => `<tr>
            <td>${a.bankName}</td>
            <td>${a.accountName}</td>
            <td>${a.accountNumber}</td>
            <td class="muted">${a.iban ?? ""}</td>
            <td class="muted">${a.swift ?? ""}</td>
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
    `<p><a href="/topup">← بازگشت</a></p>
    <div class="card">
      <h1>پرداخت ${Number(request.amount).toFixed(6)} ${request.currency}</h1>
      <p class="muted">کد پیگیری: <strong>${request.referenceCode}</strong></p>
      <div class="table-wrap">
      <table>
        <thead><tr><th>بانک</th><th>نام صاحب حساب</th><th>شماره کارت / حساب</th><th>IBAN</th><th>SWIFT</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      </div>
      ${descriptions ? `<p style="white-space:pre-wrap">${descriptions}</p>` : ""}
      ${
        request.paidAt
          ? `<p class="muted">وضعیت: در انتظار بررسی پرداخت</p>`
          : `<button type="button" onclick="claim()">پرداخت کردم، بررسی</button>`
      }
    </div>
    <script>
      async function claim() {
        const res = await fetch("/api/topup/${request.id}/claim", { method: "POST" });
        if (res.ok) location.href = "/topup"; else alert(await res.text());
      }
    </script>`,
    true,
  );
}
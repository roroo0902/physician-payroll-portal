(() => {
  // web/account.mjs
  var endpoint = "https://script.google.com/macros/s/AKfycbw18-EPS43_Bh74M2hzcaMmayfmkwT0dMOy-AFTMR4zCDqesK4fl8fu5g7rk0f2DePTRw/exec";
  var client = "148377578736-qm9mnpt69qg009ksfqgvujl0s05dqn7l.apps.googleusercontent.com";
  var id = (k) => document.getElementById(k);
  var clientKey = "";
  var session = "";
  var epoch = 0;
  var expiry;
  async function post(payload, leaving = false) {
    const ctrl = new AbortController(), timeout = setTimeout(() => ctrl.abort(), 44e3);
    try {
      const response = await fetch(endpoint, { method: "POST", body: JSON.stringify(payload), headers: { "Content-Type": "text/plain;charset=UTF-8" }, mode: "cors", credentials: "omit", cache: "no-store", redirect: "follow", referrerPolicy: "no-referrer", signal: ctrl.signal, keepalive: leaving });
      const u = new URL(response.url);
      if (!response.ok || u.protocol !== "https:" || !["script.google.com", "script.googleusercontent.com"].includes(u.hostname)) throw Error();
      return await response.json();
    } catch {
      throw Error(["save", "savePartial"].includes(payload.command?.step) ? "連線中斷，儲存狀態不明。請先查看已存試算，避免重複送出。" : "無法連線到薪資簿，請稍後重試。");
    } finally {
      clearTimeout(timeout);
    }
  }
  function endSession() {
    const old = { action: "logout", session, clientKey };
    epoch++;
    clearTimeout(expiry);
    session = clientKey = "";
    try {
      window.google?.accounts?.id?.disableAutoSelect();
    } catch {
    }
    if (old.session) post(old, true).catch(() => {
    });
  }
  async function query(step, ym2, args = {}, expire) {
    const mark = epoch;
    if (!session) throw Error("請先登入");
    const data = await post({ action: "query", clientKey, session, command: { op: "monthClose", step, ym: ym2, ...args } });
    if (mark !== epoch) throw Error("登入已結束");
    if (!data.ok) {
      if (data.kind === "input" && typeof data.message === "string") throw Error(data.message);
      expire("登入已失效或服務已更新，請重新登入。");
      throw Error("登入已結束");
    }
    return data.data;
  }
  async function signIn(ready, finish) {
    const mark = ++epoch;
    const status = (m) => {
      if (id("message")) id("message").textContent = m;
    };
    const fail2 = (m) => {
      if (epoch === mark) finish(m);
    };
    if (self !== top || !isSecureContext || /Line\/|FBAN\/|FBAV\/|FB_IAB\/|MicroMessenger|;\s*wv\)/i.test(navigator.userAgent)) {
      fail2("請將此網址貼到電腦的 Chrome、Edge 或 Safari 再登入。");
      return;
    }
    try {
      clientKey = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, "0")).join("");
      const [challenge] = await Promise.all([post({ action: "begin", clientKey }), new Promise((yes, no) => {
        const s = document.createElement("script");
        s.src = "https://accounts.google.com/gsi/client";
        const timeout = setTimeout(() => no(Error("Google 登入載入逾時。")), 16e3);
        s.onload = () => {
          clearTimeout(timeout);
          yes();
        };
        s.onerror = () => {
          clearTimeout(timeout);
          no(Error("Google 登入無法載入。"));
        };
        document.head.append(s);
      })]);
      if (mark !== epoch) return;
      if (!challenge.ok || !/^[0-9a-f]{64}$/.test(challenge.nonce)) throw Error();
      let once = challenge.nonce;
      const g = window.google.accounts.id;
      g.initialize({ client_id: client, nonce: once, auto_select: false, button_auto_select: false, ux_mode: "popup", callback: async (r) => {
        if (epoch !== mark || !r.credential || !once) return;
        clearTimeout(expiry);
        const nonce = once;
        once = "";
        id("google").replaceChildren();
        status("正在確認管理者權限…");
        try {
          const x = await post({ action: "signin", credential: r.credential, clientKey, nonce });
          if (epoch !== mark) return;
          if (!x.ok || !/^[a-f0-9]{64}$/.test(x.session)) return fail2("行政月結限管理者使用，請選擇已授權的 Google 帳號。");
          session = x.session;
          if (x.data?.admin !== true) return fail2("行政月結限管理者使用。醫師請返回薪資簿查詢個人明細。");
          expiry = setTimeout(() => finish("已登出。登入時間已到，請重新登入。"), 29 * 6e4);
          await ready(x.data?.duty?.today);
        } catch {
          fail2("無法開啟行政作業，請重新登入或稍後再試。");
        }
      } });
      const el = id("google");
      g.renderButton(el, { type: "standard", theme: "outline", text: "signin_with", size: "large", shape: "rectangular", locale: "zh_TW", width: Math.max(200, Math.min(336, el.clientWidth - 4)) });
      status("僅限管理者，醫師請從薪資簿入口登入。");
      expiry = setTimeout(() => fail2("登入等待逾時，請重新登入。"), 26e4);
      setTimeout(() => {
        if (once && !el.childElementCount) fail2("Google 按鈕載入失敗，請用電腦瀏覽器重新登入。");
      }, 1e4);
    } catch {
      fail2("登入服務暫時無法使用，請重新登入。");
    }
  }

  // web/reports.mjs
  var labels = { schedule: "門診時刻表", monthly: "就診月報", am: "早診", pm: "午診", eve: "晚診", med: "醫令清單" };
  var shifts = ["am", "pm", "eve"];
  var fail = (m) => {
    throw new Error(m);
  };
  var check = (b, m) => {
    if (!b) fail(m);
  };
  var daysOf = (ym2) => new Date(Date.UTC(+ym2.slice(0, 4), +ym2.slice(5), 0)).getUTCDate();
  function collect(reports, ym2, people) {
    const keys = /* @__PURE__ */ new Map(), med = /* @__PURE__ */ new Map(), names = Object.values(people);
    check(names.length > 0 && new Set(names).size === names.length, "請核對醫師名冊");
    for (const r of reports) {
      check(r.ym === ym2, "請核對月份");
      check(!r.conflict, "檔名日期與報表截止日不一致，僅可試看");
      if (r.key === "med") {
        check(names.includes(r.doctor), r.doctor + " 不在本月醫師名冊");
        check(!med.has(r.doctor), r.doctor + " 醫令重複");
        med.set(r.doctor, r);
      } else {
        check(!keys.has(r.key), labels[r.key] + " 重複");
        check(Object.keys(r.rows).length === names.length && names.every((n2) => Object.hasOwn(r.rows, n2)), labels[r.key] + " 與醫師名冊不一致");
        keys.set(r.key, r);
      }
    }
    for (const k of ["schedule", "monthly", ...shifts]) check(keys.has(k), "缺少" + labels[k]);
    const through = keys.get("am").through;
    check(reports.every((r) => !r.through || r.through === through), "各時段與醫令清單的期間不同，請統一截止日");
    check(!reports.some((r) => r.exportStamp) || through === ym2 + "-" + daysOf(ym2), "次月匯出的檔案只供全月試算，請核對截止日");
    const monthly = keys.get("monthly");
    check(!monthly.monthStamp || monthly.monthStamp === through, "就診月報檔名與其他報表截止日不同");
    const doctors = Object.entries(people).map(([id2, name]) => {
      const m = med.get(name);
      check(m, "缺少 " + name + " 的醫令清單");
      return {
        id: id2,
        schedule: keys.get("schedule").rows[name],
        pairs: monthly.rows[name],
        cards: shifts.map((k) => keys.get(k).rows[name]),
        n: m.n,
        orders: m.orders
      };
    });
    return { ym: ym2, through, doctors };
  }

  // web/totals.mjs
  function checkedTrial(report2, month, people, batch2) {
    const ok = (condition) => {
      if (!condition) throw Error("試算的金額或人次未能核對，請重新讀取報表。");
    };
    const count = (n2) => Number.isSafeInteger(n2) && n2 >= 0;
    const cents = (n2) => Math.round(n2 * 100);
    const money = (n2) => Number.isFinite(n2) && Number.isSafeInteger(cents(n2)) && n2 === cents(n2) / 100;
    const sum = (values) => values.reduce((s, n2) => s + n2, 0);
    const r = report2;
    ok(r?.ym === month && /^20\d\d-(0[1-9]|1[0-2])$/.test(month) && typeof r.through === "string" && r.through.startsWith(month + "-") && /^20\d\d-\d\d-\d\d$/.test(r.through));
    const days = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5), 0)).getUTCDate(), end = +r.through.slice(-2);
    ok(end > 0 && end <= days && r.complete === (end === days) && Array.isArray(r.warnings) && Array.isArray(r.rows) && r.rows.length && r.rows.length <= 32 && r.total);
    const ids = /* @__PURE__ */ new Set();
    const qty = ["sessions", "raw", "real", "assists", "first", "later", "internal", "injury", "both", "unfilled", "n"];
    const prices = ["sessionPay", "assistPay", "basic", "gain", "loss", "gross"];
    const extra = (a) => a && ("parking" in a || "payable" in a);
    const projected = extra(r.total) || r.rows.some(extra);
    if (projected) prices.push("parking", "payable");
    const insured = (a) => a && ["insurance", "labor", "afterPremium"].some((k) => k in a);
    const completePremium = r.rows.every(insured);
    ok(!!insured(r.total) === completePremium);
    if (completePremium) prices.push("insurance", "labor", "afterPremium");
    if (batch2) ok(batch2.ym === month && r.through === batch2.through && r.rows.length === batch2.doctors.length && r.rows.length === Object.keys(people).length);
    for (const a of r.rows) {
      ok(/^D\d+$/.test(a.id) && !ids.has(a.id) && typeof a.name === "string" && a.name.trim() && a.name === people[a.id]);
      ids.add(a.id);
      ok(qty.every((k) => count(a[k])) && prices.every((k) => money(a[k])) && a.gross >= 0);
      if (projected) ok(a.parking >= 0 && cents(a.payable) === cents(a.gross) + cents(a.parking));
      if (insured(a)) ok(projected && [a.insurance, a.labor, a.afterPremium].every(money) && a.insurance >= 0 && a.labor >= 0 && cents(a.afterPremium) === cents(a.payable) - cents(a.insurance) - cents(a.labor));
      ok(a.raw === a.real + a.assists && a.first + a.later === a.raw && a.internal + a.both + a.injury === a.real);
      ok(Array.isArray(a.lines) && a.lines.length === 30 && a.lines.every((l, i) => Array.isArray(l) && count(l[1]) && money(l[3]) && (i === 28 || money(l[2]) && cents(l[1] * l[2]) === cents(l[3]))));
      const group = (from, to) => sum(a.lines.slice(from, to).map((l) => cents(l[3])));
      ok(a.lines[0][1] === a.sessions && a.lines[1][1] === a.assists && a.lines[0][3] === a.sessionPay && a.lines[1][3] === a.assistPay);
      ok(sum(a.lines.slice(2, 17).map((l) => l[1])) === a.real && group(2, 17) === cents(a.basic) && group(18, 30) === cents(a.gain) && a.lines[17][3] === a.loss && group(0, 30) === cents(a.gross));
      if (batch2) {
        const d = batch2.doctors.find((v) => v.id === a.id);
        ok(d && d.n === a.n && sum(d.pairs.flat()) === a.raw && sum(d.cards.map((c) => c[20])) === a.raw);
        let sessions = 0, real = 0;
        for (let i = 0; i < end; i++) for (let s = 0; s < 3; s++) {
          const n2 = d.pairs[i][s * 2] + d.pairs[i][s * 2 + 1];
          if (n2 && d.schedule[i].includes("ABC"[s])) {
            sessions++;
            real += n2;
          }
        }
        ok(a.sessions === sessions && a.real === real && JSON.stringify(a.tiers) === JSON.stringify(d.tiers));
        const self2 = a.tiers || [];
        ok(sum(self2.map((v) => v[0])) === a.lines[28][1] && cents(sum(self2.map(([n2, share], k) => n2 * [1200, 1800, 2e3][k] * share / 100))) === cents(a.lines[28][3]));
      }
    }
    for (const k of qty) ok(count(r.total[k]) && sum(r.rows.map((a) => a[k])) === r.total[k]);
    for (const k of prices) ok(money(r.total[k]) && sum(r.rows.map((a) => cents(a[k]))) === cents(r.total[k]));
    return r;
  }

  // web/quick.mjs
  function makeSample(files2, tiers2, people, ym2, asOf, includeLater2) {
    const monthly = files2.get("monthly"), schedule = files2.get("schedule");
    const doctors = Object.entries(people).map(([id2, name]) => {
      const key = "med-" + id2, m = files2.get(key);
      const cards = shifts.map((k) => {
        const f = files2.get(k);
        return f ? { through: f.through, counts: f.rows[name] } : null;
      });
      const med = m ? { through: m.through, n: m.n, orders: m.orders } : null;
      if (med && tiers2.has(key)) med.tiers = tiers2.get(key).map((t) => t.map(Number));
      return { id: id2, schedule: schedule?.rows[name] ?? null, pairs: monthly?.rows[name] ?? null, cards, med };
    });
    return { ym: ym2, asOf, monthlyThrough: monthly?.monthStamp ?? null, includeLater: includeLater2, doctors };
  }
  function progressState(files2, tiers2, info2, ym2, chosen2) {
    const [y, m] = ym2.split("-").map(Number), end = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
    const cap = info2.today < end ? info2.today : end;
    const all = [...files2.values()];
    const periods = [...new Set(all.map((f) => f.through || f.monthStamp).filter(Boolean))].sort();
    const latest = periods.at(-1), conflict = all.some((f) => f.conflict);
    const asOf = chosen2 ?? (latest && latest < cap ? latest : cap);
    const valid = !!asOf && asOf >= ym2 + "-01" && asOf <= cap;
    const later = all.some((f) => f.through > asOf);
    const matching = periods.length === 1 && !conflict;
    const outside = all.some((f) => f.exportStamp) && latest !== end;
    const older = [info2.latest, info2.partial].some((v) => v && (latest < v.through || asOf < v.through));
    const ready = files2.size === Object.keys(info2.people).length + 5;
    const completeTiers = [...tiers2].every(([key, values]) => {
      const count = files2.get(key).orders.reduce((n2, [code, q]) => n2 + (code === "SELF" ? Math.round(q) : 0), 0);
      return values.every(([q, p]) => Number.isInteger(+q) && +q >= 0 && +p >= 0 && +p <= 100 && Math.round(+p * 100) / 100 === +p && (!+q || +p > 0)) && values.reduce((n2, [q]) => n2 + +q, 0) === count;
    });
    const replaceFirst = all.some((f) => f.replaceFirst), reviewRates = all.some((f) => f.reviewRates);
    const canCheck = ready && valid && !replaceFirst && !reviewRates && matching && !outside && !older && latest === asOf && completeTiers;
    const canStore = !!files2.size && valid && !replaceFirst && !reviewRates && !older && !conflict && !outside && (!ready || !completeTiers || periods.length > 1) && (!latest || latest >= asOf || files2.has("monthly") && !files2.get("monthly").monthStamp);
    return { asOf, cap, valid, periods, later, conflict, matching, outside, older, ready, completeTiers, canCheck, canStore, replaceFirst, reviewRates };
  }
  function resumeSample(sample, people, savedProfiles, currentProfiles) {
    const files2 = /* @__PURE__ */ new Map(), tiers2 = /* @__PURE__ */ new Map(), { ym: ym2, doctors } = sample;
    const rows = (pick) => Object.fromEntries(doctors.map((d) => [people[d.id], pick(d)]));
    const add = (key, fields) => files2.set(key, { ym: ym2, key, file: "已存彙總", ...fields });
    if (doctors[0].schedule) add("schedule", { rows: rows((d) => d.schedule) });
    if (doctors[0].pairs) add("monthly", { rows: rows((d) => d.pairs), monthStamp: sample.monthlyThrough });
    shifts.forEach((key, i) => {
      const first = doctors[0].cards[i];
      if (first) add(key, { through: first.through, rows: rows((d) => d.cards[i].counts) });
    });
    for (const { id: id2, med } of doctors) if (med) {
      const key = "med-" + id2;
      add(key, { key: "med", doctor: people[id2], n: med.n, orders: med.orders, through: med.through });
      if (med.tiers) tiers2.set(key, med.tiers.map((row) => row.map(String)));
    }
    const rebuilt = makeSample(files2, tiers2, people, ym2, sample.asOf, sample.includeLater);
    if (JSON.stringify(rebuilt) !== JSON.stringify(sample)) throw Error("待補報表與名冊不一致，請重新核對。");
    for (const [key, f] of files2) {
      if (f.key === "monthly" && (!f.monthStamp || f.monthStamp > sample.asOf)) {
        if (f.monthStamp) f.file += "（原標示 " + f.monthStamp + "）";
        f.monthStamp = sample.asOf;
      }
      if (f.through > sample.asOf) {
        if (sample.includeLater) {
          f.file += "（原標示 " + f.through + "）";
          f.through = sample.asOf;
        } else f.replaceFirst = true;
      }
      if (!tiers2.has(key) || !currentProfiles) continue;
      const id2 = key.slice(4), old = savedProfiles?.[id2]?.tiers, next = currentProfiles[id2]?.tiers;
      if (JSON.stringify(old) !== JSON.stringify(next)) {
        tiers2.get(key).forEach((row, i) => {
          if (+row[1] === old?.[i]) row[1] = String(next[i]);
        });
        f.reviewRates = true;
      }
    }
    return { files: files2, tiers: tiers2 };
  }
  function checkedQuick(x, sample, people) {
    const fail2 = () => {
      throw Error("無法核對試看結果，請重新選取報表。");
    };
    const cents = (v) => Math.round(v * 100);
    const sum = (a) => a.some(Number.isFinite) ? a.filter(Number.isFinite).reduce((t, v) => t + cents(v), 0) / 100 : null;
    const money = (v) => Number.isFinite(v) && Math.abs(v) <= 1e8 && v === cents(v) / 100;
    const sent = sample.doctors.filter((d) => d.med || d.schedule || d.pairs || d.cards.some(Boolean));
    if (x?.previewOnly !== true || x.ym !== sample.ym || x.asOf !== sample.asOf || x.includeLater !== sample.includeLater || !Array.isArray(x.rows) || !sent.length || x.rows.length !== sent.length || x.digest || x.latest) fail2();
    for (const d of sent) {
      const r = x.rows.find((v) => v?.id === d.id);
      const hasVisits = !!(d.pairs && r?.scheduleSource);
      const through = d.pairs ? sample.monthlyThrough && sample.monthlyThrough < sample.asOf ? sample.monthlyThrough : sample.asOf : null;
      const until = (date) => date <= sample.asOf ? date : sample.includeLater ? sample.asOf : null;
      if (!r || r.name !== people[d.id] || !Array.isArray(r.notes) || !Array.isArray(r.cards) || r.cards.length !== 3 || r.visitsThrough !== through || (d.schedule ? r.scheduleSource !== "file" : r.scheduleSource !== null && (!d.pairs || r.scheduleSource !== "book")) || (hasVisits ? ![r.sessionPay, r.assistPay].every(money) : r.sessionPay !== null || r.assistPay !== null) || !r.cards.every((c, j) => c && c.through === (d.cards[j]?.through ?? null) && (c.amount === null || hasVisits && d.cards[j] && money(c.amount) && c.cutoff && c.cutoff === until(c.through) && c.cutoff <= through)) || r.loss !== null !== r.cards.every((c) => money(c.amount) && c.cutoff === r.cards[0].cutoff) || r.medThrough !== (d.med?.through ?? null) || (!d.med || !until(r.medThrough)) && r.gain !== null || ![r.sessionPay, r.assistPay, r.basic, r.loss, r.gain, r.insurance, r.labor, r.known, r.afterPremium].every((v) => v === null || money(v)) || !money(r.parking) || r.basic !== sum(r.cards.map((c) => c.amount))) fail2();
      const fees = sum([r.sessionPay, r.assistPay, r.basic, r.loss, r.gain]);
      if (r.known !== (fees === null ? null : sum([fees, r.parking])) || r.afterPremium !== ([r.known, r.insurance, r.labor].every(money) ? sum([r.known, -r.insurance, -r.labor]) : null)) fail2();
    }
    if (x.total !== sum(x.rows.map((r) => r.known)) || x.afterPremium !== (x.rows.some((r) => r.known !== null && r.afterPremium === null) ? null : sum(x.rows.map((r) => r.afterPremium)))) fail2();
    return x;
  }

  // web/close.mjs
  var $ = (id2) => document.getElementById(id2);
  var content = $("content");
  var firstScreen = content.innerHTML;
  var notice = $("alerts");
  var esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  var fmt = new Intl.NumberFormat("zh-TW", { maximumFractionDigits: 0 });
  var n = (x) => fmt.format(Math.abs(x) < 0.5 ? 0 : x);
  var dollars = n;
  var approx = (x) => (Number.isInteger(x) ? "" : "≈") + n(x);
  var caret = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16m-6-6 6 6-6 6"/></svg>';
  var upload = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 15v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4M12 3v13M6 9l6-6 6 6"/></svg>';
  var done = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 12 5 5L20 6"/></svg>';
  var steps = ["上傳報表", "核對試算", "儲存結果"];
  var active = false;
  var generation = 0;
  var working = false;
  var worker;
  var abortJob;
  var info;
  var ym;
  var batch;
  var report;
  var pending;
  var stage = 0;
  var doctor = 0;
  var files = /* @__PURE__ */ new Map();
  var tiers = /* @__PURE__ */ new Map();
  var automatic = true;
  var updated = false;
  var unverified = false;
  var chosen = null;
  var includeLater = false;
  var verifying = null;
  function showError(m) {
    notice.textContent = m;
    notice.hidden = !m;
    if (m) notice.focus();
  }
  function work(text = "") {
    working = !!text;
    $("busy").hidden = !text;
    $("busy").textContent = text;
    content.inert = working;
    content.setAttribute("aria-busy", String(working));
  }
  async function run(text, fn) {
    if (!active || working) return;
    const g = generation;
    showError("");
    work(text);
    try {
      await fn();
    } catch (e) {
      if (active && generation === g) showError(e.message || "操作未完成，請重試。");
    } finally {
      if (generation === g) work();
    }
  }
  function wipe() {
    chosen = null;
    includeLater = false;
    verifying = null;
    batch = report = pending = null;
    files.clear();
    tiers.clear();
    stage = doctor = 0;
    updated = unverified = false;
  }
  function logout(msg = "已登出，這個分頁的檔案和試算資料已清除。") {
    active = false;
    generation++;
    abortJob?.();
    worker?.terminate();
    worker = null;
    endSession();
    info = null;
    ym = "";
    wipe();
    work();
    showError("");
    content.innerHTML = firstScreen;
    $("message").textContent = msg;
    $("logout").hidden = true;
    $("retry").hidden = false;
    $("retry").onclick = () => location.reload();
    window.scrollTo(0, 0);
  }
  $("logout").onclick = () => logout();
  window.addEventListener("pagehide", () => logout());
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) location.reload();
  });
  async function request(step, params = {}) {
    const x = await query(step, ym, params, logout);
    if (!active) throw Error("登入已結束");
    return x;
  }
  function job(data) {
    return new Promise((yes, no) => {
      const w = worker || (worker = new Worker("reader.js?v=737e6af07eab"));
      function finish() {
        clearTimeout(timer);
        abortJob = null;
        w.onmessage = w.onerror = null;
      }
      const fail2 = () => {
        finish();
        w.terminate();
        worker = null;
        no(Error("報表處理失敗，請確認檔案完整並重新選取。"));
      };
      const timer = setTimeout(fail2, 25e3);
      abortJob = fail2;
      w.onerror = fail2;
      w.onmessage = (e) => {
        finish();
        if (e.data.ok) yes(e.data.value);
        else no(Error(e.data.error));
      };
      w.postMessage(data, data.bytes ? [data.bytes] : []);
    });
  }
  var monthSelect = () => {
    const [y, m] = info.today.split("-").map(Number), opts = [];
    for (let j = 0; j < 36; j++) {
      const k = new Date(Date.UTC(y, m - j - 1, 1)).toISOString().slice(0, 7);
      opts.push('<option value="' + k + '" ' + (k === ym ? "selected" : "") + ">" + (+k.slice(0, 4) - 1911) + " 年 " + Number(k.slice(5)) + " 月（" + k + "）</option>");
    }
    return '<label class="month">薪資月份<select id="period" ' + (stage ? "disabled" : "") + ">" + opts.join("") + "</select></label>";
  };
  function shell(body, route = steps) {
    content.innerHTML = '<div class="heading"><div><span class="kicker">管理者專區</span><h1>行政月結</h1></div>' + monthSelect() + '</div><ol class="steps">' + route.map((t, i) => '<li class="' + (stage >= i ? "reached" : "") + '" ' + (stage === i ? 'aria-current="step"' : "") + "><span>" + (stage > i ? done : i + 1) + "</span>" + t + "</li>").join("") + "</ol>" + body;
  }
  function currentHistory() {
    const L = info.latest, P = info.partial;
    const current = P ? '<div class="prior pending-prior"><span><strong>期中試算・待補　' + n(P.received) + " / " + n(P.required) + " 份</strong><small>截至 " + esc(P.through) + "　待補第 " + n(P.revision) + " 版</small></span>" + (files.size ? "" : '<button data-act="resume">繼續補報表</button>') + "</div>" : "";
    return current + (L ? '<div class="prior"><span><strong>' + (P ? "上次整批　" : "") + "第 " + n(L.rev) + " 版　" + esc(L.status) + "</strong><small>截至 " + esc(L.through) + "　／　" + dollars(L.payable ?? L.gross) + " 元" + (L.parking ? "（含停車補助）" : "") + "</small>" + (Number.isFinite(L.afterPremium) ? "<small>扣保費後試算 " + dollars(L.afterPremium) + " 元</small>" : "") + '</span><button data-act="history">查看已存試算</button></div>' : "");
  }
  var rowKey = (r) => r.key === "med" ? "med-" + Object.entries(info.people).find(([, a]) => a === r.doctor)?.[0] : r.key;
  function entry(key, title, example) {
    const file = files.get(key);
    const stamp = file?.through || file?.monthStamp;
    return '<div class="fileRow ' + (file ? "filled" : "") + '"><span class="flag">' + (file ? done : "") + '</span><div class="grow"><b>' + esc(title) + "</b><small>" + esc(file ? file.file + (file.n !== void 0 ? "　·　" + n(file.n) + " 筆" : "") : example) + "</small>" + (file?.replaceFirst ? '<small class="warning">上次未確認實績，請更換或移除。</small>' : "") + (stamp ? '<small class="file-date">' + (file.through ? "統計至 " : file.file === "已存彙總" ? "月報至 " : "月報檔名 ") + esc(stamp) + (file.conflict ? "（與檔名日期不同）" : "") + "</small>" : "") + '</div><button class="small" data-pick="' + key + '" aria-label="' + (file ? "更換" : "選擇") + esc(title) + '">' + (file ? "更換" : "選檔") + "</button>" + (file ? '<button class="remove" data-clear="' + key + '" aria-label="移除' + esc(title) + '" title="移除' + esc(title) + '">×</button>' : "") + "</div>";
  }
  function section(order, title, explain, rows) {
    return '<section class="group"><div class="groupHead"><h3><small>' + order + "</small>" + title + "</h3><span>" + explain + "</span></div>" + rows + "</section>";
  }
  function profileList(people) {
    if (!info.profiles) return "";
    return '<details class="tips monthly-rates"><summary>本月自費抽成設定</summary><p>自費傷科依 1,200、1,800、2,000 元順序列出。可在薪資簿的「醫師薪資參數」調整。</p>' + people.map(([id2, name]) => {
      const x = info.profiles[id2];
      return "<div><b>" + esc(name) + "</b><span>自費針灸每次 " + approx(x.acu) + " 元<br>傷科 " + x.tiers.map((t) => approx(t) + "%").join("、") + "</span></div>";
    }).join("") + "</details>";
  }
  function serviceTiers() {
    let out = "";
    for (const [key, f] of files) {
      if (f.key !== "med") continue;
      const q = f.orders.reduce((s, [code, x]) => s + (code === "SELF" ? Math.round(x) : 0), 0);
      if (!q) continue;
      if (!tiers.has(key)) tiers.set(key, [0, 1, 2].map((i) => ["", String(info.profiles?.[key.slice(4)]?.tiers?.[i] ?? "")]));
      const t = tiers.get(key);
      out += '<fieldset class="tiers"><legend>' + esc(f.doctor) + "　自費傷科 " + q + " 人次</legend><p>請按實收金額分配人次，未使用的級距可留白。請核對比例，這裡的修改只適用本批。</p>" + (f.reviewRates ? '<label class="warning"><input type="checkbox" data-reviewed="' + key + '">預設比例已更新，本批另填的比例已保留。我已核對各級比例。</label>' : "") + [1200, 1800, 2e3].map((rate, i) => "<div><b>" + n(rate) + " 元</b>" + ["人次", "比例 %"].map((lbl, k) => "<label>" + lbl + '<input type="number" data-tier="' + key + "," + i + "," + k + '" min="0" step="' + (k ? "0.01" : "1") + '" value="' + esc(t[i][k]) + '"></label>').join("") + "</div>").join("") + "</fieldset>";
    }
    return out;
  }
  var accept = 'accept=".xls,.ods,.xlsx"';
  function updateHelp() {
    return tiers.size ? "自費傷科人次可稍後補。確認分級與比例後，這批需手動儲存。" : automatic ? "報表齊全、日期一致且核對通過後才會自動儲存。缺件時可按「核對並儲存」。" : "已關閉自動儲存。手動儲存後，管理者與醫師本人的期中試算會更新。";
  }
  function partialAction() {
    return '<div class="partial-action"><button class="solid full" data-act="partial">核對並儲存' + caret + "</button><small>更新" + (ym === info.today.slice(0, 7) ? "管理者及醫師本人的期中試算" : "管理者的歷月紀錄，醫師只看當月試算") + "。缺項標示「待補」，不沿用舊金額，也不發布薪資。" + (info.partial && files.size < info.partial.received ? "本次份數比已存版少，請確認選檔。" : "") + "</small></div>";
  }
  function refreshProgress() {
    const s = progressState(files, tiers, info, ym, chosen);
    const quick = content.querySelector("[data-act=quick]"), start = content.querySelector("[data-act=preview]");
    const later = s.later && s.asOf === info.today;
    if (!later) includeLater = false;
    $("include-later").checked = includeLater;
    $("later-wrap").hidden = !later;
    quick.disabled = !s.valid || !files.size || s.replaceFirst;
    content.querySelector(".partial-action").hidden = !s.canStore;
    quick.classList.toggle("solid", !s.canCheck && !s.canStore);
    start.disabled = !s.canCheck;
    start.hidden = !s.canCheck;
    start.innerHTML = (automatic && !tiers.size ? "核對並更新試算" : "開始試算") + caret;
    const reasons = [];
    if (s.replaceFirst) reasons.push("請更換或移除上次未確認實績的報表。");
    if (s.reviewRates) reasons.push("自費分級比例已異動，請至醫令清單核對。");
    if (!s.valid) reasons.push("請選擇本月 1 日至 " + s.cap + " 之間的日期。");
    else {
      if (s.periods.length > 1) reasons.push("截止日不同，試算會列出各項日期。");
      if (s.conflict) reasons.push("檔名與表內日期不同，依表內日期試看。");
      if (s.later && !includeLater) reasons.push("超過試看日的卡序、醫令無法按日拆分，暫不列入。");
      if (s.outside) reasons.push("次月匯出的報表需核對全月資料才能儲存。");
      if (s.older) reasons.push("早於已存版本，可試看並保留原版。");
      if (s.periods.at(-1) < s.asOf && !s.canStore) reasons.push("請選擇報表截止日再儲存。");
      if (!s.completeTiers) reasons.push("自費傷科可稍後再填，未分配的部分暫不列入。");
    }
    const msg = $("quick-message");
    msg.textContent = reasons.join("");
    msg.hidden = !reasons.length;
  }
  function renderFiles() {
    stage = 0;
    const people = Object.entries(info.people), size = people.length + 5, ready = files.size === size, med = Array.from(files.values()).filter((f) => f.key === "med");
    const [yy, mm] = ym.split("-").map(Number), end = new Date(Date.UTC(yy, mm, 0)).getUTCDate(), mark = String(yy - 1911) + ym.slice(5) + end;
    const list = section("01", "門診時刻表", "核對整月實際排班", entry("schedule", "全院班表", "DRSCH_" + mark + ".ods")) + section("02", "就診月報", "按日及班別區分初診、複診", entry("monthly", "全部醫師", "month_" + mark + ".xls")) + section("03", "卡序與科別", "早、午、晚各一份", shifts.map((k) => entry(k, labels[k], "全部醫師_" + mark + labels[k] + ".xls")).join("")) + section("04", "醫令清單", "含小計與總計，每人一份", people.map(([id2, name]) => entry("med-" + id2, name, "MedRep1_" + mark + name + ".xls")).join("")) + serviceTiers();
    const header = '<label class="auto-update"><input type="checkbox" id="automatic" ' + (automatic ? "checked" : "") + '><span><b>上傳後自動更新薪資總覽</b><small id="auto-help">' + updateHelp() + '</small></span></label><div class="drop" id="drop"><span class="uploadIcon">' + upload + '</span><div class="grow"><b>選 1 份就能試看，不必等月底</b><small>可拖曳或分批加入 XLS、ODS、XLSX，每份限 5 MB。</small></div><button class="solid" data-act="pick">選擇報表（可多選）</button></div><input type="file" id="allFiles" multiple hidden ' + accept + '><input type="file" id="oneFile" hidden ' + accept + ">";
    const missing = ["schedule", "monthly", ...shifts].filter((k) => !files.has(k)).map((k) => labels[k]);
    const names = people.filter(([id2]) => !files.has("med-" + id2)).map(([, name]) => name);
    if (names.length) missing.push("醫令清單（" + names.join("、") + "）");
    const s = progressState(files, tiers, info, ym, chosen);
    const right = '<aside id="progress" tabindex="-1"><section class="panel status"><div class="count"><h2>報表進度</h2><strong>' + files.size + " / " + size + '</strong></div><progress value="' + files.size + '" max="' + size + '"></progress><dl><dt>報表截止日</dt><dd>' + esc(s.periods.map((v) => v.slice(5).replace("-", "/")).join("、") || "待讀取") + "</dd><dt>醫令清單</dt><dd>" + med.length + " / " + people.length + ' 人</dd></dl><label class="as-of">試看到<input type="date" id="as-of" min="' + ym + '-01" max="' + s.cap + '" value="' + esc(s.asOf) + '"></label><p id="quick-message" class="warning" role="status" hidden></p><label id="later-wrap" hidden><input type="checkbox" id="include-later"><span>我已確認日期晚於今天的卡序及醫令只含截至今天的實績，一併試看。</span></label>' + partialAction() + '<button class="full" data-act="quick" disabled>試看目前薪資' + caret + '</button><small class="private-note">僅管理者可見，不儲存或更新醫師頁面。</small><button class="solid full" data-act="preview" disabled hidden></button>' + (!ready ? '<details class="missing"><summary>待補 ' + (size - files.size) + " 份，可稍後再加</summary><p>" + esc(missing.join("、")) + "</p></details>" : "") + (files.size ? '<button class="clear" data-act="reset">清空本次選檔</button>' : "") + "</section>" + currentHistory() + profileList(people) + '<details class="tips"><summary>匯出前核對</summary><p>從當月 1 日起算，月報須包含全院總計。缺件時可先儲存待補試算，整批核對則須統一截止日。</p><p>卡序檔名請標明早診、午診或晚診，或分別點選對應欄位。自費傷科可在儲存前補上級距與比例。</p><p>原始檔留在本機。系統只送出計薪所需的彙總數量和班別資料。</p></details></aside>';
    const mobileProgress = '<button type="button" class="to-progress" data-act="to-progress">已選 ' + files.size + " / " + size + " 份　" + (files.size ? "核對或試看" : info.partial ? "前往補報表" : "查看報表進度") + caret + "</button>";
    shell('<div class="workspace"><div class="panel upload">' + header + mobileProgress + list + "</div>" + right + "</div>");
    refreshProgress();
    const drop = $("drop");
    ["dragenter", "dragover"].forEach((name) => drop.addEventListener(name, (e) => {
      e.preventDefault();
      drop.classList.add("over");
    }));
    drop.ondragleave = () => drop.classList.remove("over");
    drop.ondrop = (e) => {
      e.preventDefault();
      drop.classList.remove("over");
      loadFiles([...e.dataTransfer.files]);
    };
  }
  function loadFiles(list, slot = "") {
    if (!list.length || working) return;
    run("正在檢查報表…", async () => {
      if (list.length > Object.keys(info.people).length + 5 || slot && list.length !== 1) throw Error("選取檔案過多，請確認沒有跨月或重複。");
      const next = new Map(files), picked = /* @__PURE__ */ new Set();
      for (const [i, f] of list.entries()) {
        if (f.size > 5242880) throw Error("單一檔案超過 5 MB，請匯出原始報表。");
        work("讀取第 " + (i + 1) + " / " + list.length + " 份報表…");
        const bytes = await f.arrayBuffer();
        if (!active) return;
        let rec;
        try {
          rec = await job({ action: "parse", bytes, filename: f.name, ym, slot: slot.split("-")[0] });
        } catch (e) {
          throw Error(f.name + "　" + e.message);
        }
        if (!active) return;
        const name = rowKey(rec);
        if (name === "med-undefined") throw Error(f.name + "　醫師不在當月名冊，請確認帳號與醫師姓名。");
        if (slot && slot !== name) throw Error(f.name + "　清單內的醫師與選取的醫師不符。");
        if (picked.has(name) || !slot && next.has(name)) throw Error(f.name + "　重複上傳。這批尚未加入，請移除重複檔或點選單列「更換」。");
        if (rec.rows && (Object.keys(rec.rows).length !== Object.keys(info.people).length || Object.values(info.people).some((w) => !Object.hasOwn(rec.rows, w)))) throw Error(f.name + "　醫師名冊與薪資簿不符，請核對全部醫師。");
        next.set(name, { ...rec, file: f.name });
        picked.add(name);
      }
      if (!active) return;
      for (const key of picked) tiers.delete(key);
      files = next;
      includeLater = false;
      batch = report = pending = null;
      updated = unverified = false;
      renderFiles();
      const start = content.querySelector('[data-act="preview"]');
      if (automatic && !start.disabled && !tiers.size) {
        work("報表已收齊，正在核對各醫師的人次與金額…");
        await preview();
      } else if (automatic && tiers.size && files.size === Object.keys(info.people).length + 5) {
        content.querySelector(".tiers")?.scrollIntoView({ block: "center" });
      }
    });
  }
  var shortDay = (v) => v ? v.slice(5).replace("-", "/") : "";
  var draftAmount = (v) => Number.isFinite(v) ? dollars(v) + " 元" : "待補";
  function draftRow(r) {
    const item = (title, v, help = "") => "<div><dt>" + esc(title) + (help ? "<small>" + esc(help) + "</small>" : "") + "</dt><dd" + (v === null ? ' class="deferred"' : "") + ">" + draftAmount(v) + "</dd></div>";
    const issues = [];
    if (r.scheduleSource !== "file") issues.push("班表");
    if (!r.visitsThrough) issues.push("就診月報");
    if (r.cards.some((c) => c.amount === null)) issues.push("卡序");
    if (r.gain === null) issues.push("醫令");
    if (r.missingTiers) issues.push("自費傷科分級");
    if (r.insurance === null || r.labor === null) issues.push("保費");
    const detail = r.scheduleSource === "book" ? "全院班表待補，暫用薪資簿班表" : r.scheduleSource ? "採用上傳班表" : "請補上班表";
    const note = r.visitsThrough ? "月報至 " + shortDay(r.visitsThrough) + "，共 " + n(r.raw) + " 人次" : "尚無月報";
    const estimate = r.sessionPay === null && r.scheduled !== null ? "已排 " + n(r.scheduled) + " 診，按班表估計開診費 " + draftAmount(r.scheduleEstimate) + "，待月報確認，未列入小計。" : "";
    return '<details class="draft-row"><summary><span><b>' + esc(r.name) + "</b><small>" + esc(issues.length ? "待補或核對 " + issues.join("、") : "已計入各項報表") + "</small></span><span><b>" + draftAmount(r.known) + "</b><small>扣保費後 " + draftAmount(r.afterPremium) + '</small></span></summary><div class="draft-body"><p>' + esc(detail + " · " + note) + "</p>" + [estimate, ...r.notes].filter(Boolean).map((t) => '<p class="draft-alert">' + esc(t) + "</p>").join("") + "<dl>" + item("開診費", r.sessionPay, r.sessions !== null ? n(r.sessions) + " 診" : "須有班表及月報") + item("協助開單費", r.assistPay, r.assists !== null ? n(r.assists) + " 人次" : "須有班表及月報") + r.cards.map((c) => item(
      c.label + "抽成" + (c.through ? " · " + shortDay(c.through) : ""),
      c.amount,
      c.reason + (Number.isFinite(c.reference) ? "，未扣協助開單前約 " + draftAmount(c.reference) + "，未列入" : "")
    )).join("") + item("倒扣", r.loss, r.loss === null ? "須核對同一天的早、午、晚診卡序" : "") + item("醫令加成" + (r.medThrough ? " · " + shortDay(r.medThrough) : ""), r.gain, r.missingTiers ? "未含待分級的自費傷科" : "") + item("停車補助", r.known === null ? null : r.parking, "全月金額") + item("已知項目小計", r.known) + item("健保", r.insurance === null ? null : -r.insurance, "全月金額") + item("勞保", r.labor === null ? null : -r.labor, "全月金額") + item("扣保費後試算", r.afterPremium) + "</dl></div></details>";
  }
  async function quickPreview() {
    const s = progressState(files, tiers, info, ym, chosen);
    if (!files.size || !s.valid || s.replaceFirst) throw Error("請選擇至少一份有效報表和試看日期。");
    batch = report = pending = null;
    const sample = makeSample(files, tiers, info.people, ym, s.asOf, includeLater);
    const x = checkedQuick(await request("quick", { sample }), sample, info.people);
    renderQuick(x, s);
  }
  function renderQuick(x, s, stored) {
    const dates = s.periods.map(shortDay).join("、");
    const count = x.rows.filter((r) => r.known !== null).length;
    const notices = [];
    if (s.periods.length > 1) notices.push("各項截止日不同，展開醫師姓名可查看個別日期。");
    if (s.conflict) notices.push("檔名與表內日期不同，採用表內日期。");
    if (s.later) notices.push(includeLater ? "依你的確認，日期晚於今天的累計報表已按今日實績列入。" : "超過試看日的卡序及醫令未列入。");
    if (!count) notices.push("目前資料不足以計算小計，展開姓名查看可用資料與待補項目。");
    stage = stored ? 2 : 1;
    const title = stored ? stored.same ? "沿用已存待補試算" : "已儲存待補試算" : "試看到 " + esc(x.asOf);
    shell('<section id="quick-results"><div class="draft-top"><h2>' + title + '</h2><button data-act="back">返回補上報表</button></div>' + (stored ? '<p class="pending-receipt" role="status">截至 ' + esc(x.asOf) + "　待補第 " + n(stored.revision) + " 版　·　已核對 " + n(stored.received) + " / " + n(stored.required) + " 份。" + (ym === info.today.slice(0, 7) ? "管理者與各醫師本人可查閱期中試算。" : "已存入歷月紀錄，醫師只看當月試算。") + "未發布薪資。</p>" : "") + '<div class="draft-total"><div><span>已知項目小計</span><strong>' + draftAmount(x.total) + "</strong></div><div><span>扣保費後試算</span><strong>" + draftAmount(x.afterPremium) + "</strong></div><small>已選 " + files.size + " 份" + (dates ? " · 截止日 " + esc(dates) : "") + " · <span>計入 " + count + " / " + x.rows.length + ' 位醫師</span></small></div><p class="draft-caption">' + (stored ? "" : "僅管理者可見，未儲存。") + "待補項目與其他個人加扣款未列入。停車補助、健保及勞保按全月計算。</p>" + (notices.length ? '<p class="warning">' + esc(notices.join("")) + "</p>" : "") + '<div class="panel draft-people">' + x.rows.map(draftRow).join("") + "</div>" + (!stored && s.canStore ? partialAction() : "") + "</section>", stored ? steps : ["上傳報表", "試看目前薪資"]);
    window.scrollTo(0, 0);
  }
  function verifyStored(data, meta) {
    if (!data || !meta || data.ym !== ym || data.sample?.ym !== ym || data.sample.asOf !== data.through || data.base !== (info.latest?.rev || 0) || data.required !== Object.keys(info.people).length + 5 || !/^[a-f0-9]{64}$/.test(data.digest) || !Number.isSafeInteger(data.revision) || data.revision < 1 || ["ym", "through", "revision", "base", "received", "required", "digest"].some((k) => data[k] !== meta[k])) throw Error("待補版次或截止日已變更，請重新讀取本月。");
    checkedQuick(data.checked, data.sample, info.people);
  }
  async function resumePartial() {
    if (!info.partial || files.size) return;
    const data = await request("readPartial");
    verifyStored(data, info.partial);
    const restored = resumeSample(data.sample, info.people, data.profiles, info.profiles);
    if (restored.files.size !== data.received) throw Error("待補報表數量不一致，請重新讀取本月。");
    files = restored.files;
    tiers = restored.tiers;
    const natural = progressState(files, tiers, info, ym, null).asOf;
    chosen = natural === data.through ? null : data.through;
    includeLater = false;
    renderFiles();
    window.scrollTo(0, 0);
  }
  async function verifyPartial() {
    if (!verifying || !active) return;
    const { meta, sample, checked, s, reason } = verifying;
    work("回讀待補版次與每位醫師的金額…");
    let data;
    try {
      data = await request("readPartial");
      verifyStored(data, meta);
      if (JSON.stringify(data.sample) !== JSON.stringify(sample) || JSON.stringify(data.checked) !== JSON.stringify(checked)) throw Error();
    } catch {
      if (!active) return;
      stage = 1;
      shell('<section class="panel prior"><h2>尚未核實儲存結果</h2><p role="alert">' + esc(reason || "目前無法確認儲存的版次或金額。") + ' 請先重新核對，這個按鈕只會讀取已存紀錄，不會再次寫入。</p><button data-act="verify-partial" class="solid">重新核對儲存結果</button><button data-act="reopen">重新讀取本月</button></section>');
      window.scrollTo(0, 0);
      return;
    }
    verifying = null;
    info.partial = meta;
    signalUpdate();
    renderQuick(data.checked, s, meta);
  }
  async function savePartial() {
    if (verifying) return verifyPartial();
    const s = progressState(files, tiers, info, ym, chosen);
    if (!s.canStore) throw Error("請先核對報表及試算日期。");
    const sample = makeSample(files, tiers, info.people, ym, s.asOf, includeLater);
    const args = { sample, profiles: info.profiles, revision: info.partial?.revision || 0, base: info.latest?.rev || 0 };
    const p = await request("checkPartial", args);
    const checked = checkedQuick(p?.checked, sample, info.people);
    const { through, base, received, required, revision, nextRevision, digest, same } = p;
    if (p.ym !== ym || through !== s.asOf || base !== args.base || received !== files.size || required !== Object.keys(info.people).length + 5 || typeof same !== "boolean" || !Number.isSafeInteger(revision) || revision < 0 || (same ? revision < 1 : revision !== args.revision) || !Number.isSafeInteger(nextRevision) || nextRevision < 1 || (same ? nextRevision !== revision : revision > 0 && nextRevision !== revision + 1) || !/^[a-f0-9]{64}$/.test(digest)) throw Error("無法核對待補試算，請重新讀取本月。");
    const meta = { ym, through, base, received, required, digest, same, revision: nextRevision };
    verifying = { meta, sample, checked, s };
    if (!same) {
      work("核對完成，正在儲存待補試算…");
      try {
        await request("savePartial", { ...args, confirmed: true, digest });
      } catch (e) {
        if (!active) return;
        verifying.reason = e.message;
      }
    }
    await verifyPartial();
  }
  async function preview() {
    if (!progressState(files, tiers, info, ym, chosen).canCheck) throw Error("請先使用「試看目前薪資」。儲存前須補齊報表並統一日期。");
    const b = collect([...files.values()], ym, info.people);
    for (const row of b.doctors) if (tiers.has("med-" + row.id)) row.tiers = tiers.get("med-" + row.id).map((v) => v.map((x) => x === "" ? 0 : Number(x)));
    const openedBase = info.latest?.rev || 0, openedPartial = info.partial?.revision || 0;
    const result = checkedTrial(await request("preview", { batch: b, profiles: info.profiles, openedBase, openedPartial }), ym, info.people, b);
    if (info.profiles && result.rows.some((r) => r.lines[27][2] !== info.profiles[r.id]?.acu)) throw Error("自費針灸單價已異動，請重新讀取本月設定。");
    if (!Number.isSafeInteger(result.previous) || result.previous < 0 || result.previous !== (result.latest?.rev || 0) || !/^[a-f0-9]{64}$/.test(result.digest) || typeof result.same !== "boolean") throw Error("試算版次不明，請重新核對本月紀錄。");
    if (result.latest?.through > result.through) throw Error("這批截止日早於已存試算，已保留原版。請使用最新的整批報表。");
    if (result.previous !== openedBase || (result.partialRevision ?? 0) !== openedPartial) throw Error("本月版本已更新，請重新讀取後再補報表。");
    if (result.same && (!result.latest || !sameTotals(result.latest, result.total) || result.latest.through !== result.through)) throw Error("試算紀錄有變動，請重新讀取。");
    batch = b;
    report = result;
    pending = null;
    doctor = 0;
    updated = unverified = false;
    stage = result.same ? 2 : 1;
    info.latest = result.latest;
    if (result.same) {
      batch = null;
      signalUpdate();
    } else if (automatic && !tiers.size && !result.warnings.length) return saveReport(true);
    renderReport();
  }
  function sameTotals(a, b) {
    return ["gross", "parking", "payable", "insurance", "labor", "afterPremium"].every((k) => a[k] === b[k]);
  }
  function signalUpdate() {
    try {
      const c = new BroadcastChannel("physician-payroll-month-refresh");
      c.postMessage("refresh");
      c.close();
    } catch {
    }
  }
  async function saveReport(auto) {
    if (!active || !batch || !report || report.history || report.same || unverified) return;
    const expected = checkedTrial(report, ym, info.people, batch);
    if (auto ? !automatic || tiers.size || expected.warnings.length : !$("confirm")?.checked) return;
    work("核對完成，正在儲存試算並更新管理者總覽…");
    const args = { batch, profiles: info.profiles, digest: expected.digest, previous: expected.previous, partialRevision: expected.partialRevision, confirmed: true };
    let result, failure;
    try {
      result = await request("save", args);
    } catch (e) {
      if (!active) return;
      failure = e;
    }
    if (!active) return;
    work("正在回讀試算，確認每位醫師的金額…");
    try {
      const saved = checkedTrial(await request("history"), ym, info.people, batch);
      const same = !!result?.same, rev = expected.previous + 1, m = saved.latest;
      if (!saved.history || !m || !same && m.rev !== rev || m.through !== expected.through || !sameTotals(m, expected.total) || result && (result.rev !== m.rev || result.latest?.rev !== m.rev) || ["rows", "total", "warnings", "complete"].some((k) => JSON.stringify(saved[k]) !== JSON.stringify(expected[k]))) throw Error();
      report.latest = info.latest = m;
      info.partial = null;
      report.same = same;
      updated = auto;
      stage = 2;
      batch = null;
      signalUpdate();
    } catch {
      if (!active) return;
      unverified = true;
      batch = null;
      renderReport();
      showError((failure?.message || "無法核實這批試算是否已更新。") + " 請先查看已存試算，不要重複送出。");
      return;
    }
    renderReport();
  }
  function grid(head, rows, extra = "", foot) {
    return '<div class="hscroll" tabindex="0"><table class="' + extra + '"><thead><tr>' + head.map((x) => '<th scope="col">' + esc(x) + "</th>").join("") + "</tr></thead><tbody>" + rows.map((r) => "<tr>" + r.map((x, i) => i ? "<td>" + x + "</td>" : '<th scope="row">' + x + "</th>").join("") + "</tr>").join("") + "</tbody>" + (foot ? "<tfoot><tr>" + foot.map((x) => "<td>" + x + "</td>").join("") + "</tr></tfoot>" : "") + "</table></div>";
  }
  function shiftTable(shifts2) {
    const names = ["開診節數", "原純藥", "協助開單", "實看人次", "基本抽成", "欠單另列"];
    const rows = shifts2.map((k) => [esc(k.label), n(k.sessions), n(k.rawDrug), n(k.assists), n(k.real), dollars(k.basic), n(k.unfilled)]);
    const portrait = names.map((name, i) => [name, ...rows.map((r) => r[i + 1])]);
    return '<div class="shift-wide">' + grid(["班別", ...names], rows, "compact") + '</div><div class="shift-phone">' + grid(["班別", ...shifts2.map((k) => k.label)], portrait, "compact") + "</div>";
  }
  function premiumText(a) {
    return "健保 − " + dollars(a.insurance) + " 元　勞保 − " + dollars(a.labor) + " 元<br><b>扣保費後試算 " + dollars(a.afterPremium) + " 元</b>（未計其他個人加扣款）";
  }
  function displayDetail() {
    const a = report.rows[doctor];
    const sums = [["開診與開單", 0, 2], ["看診抽成", 2, 17], ["醫令加成與倒扣", 17, 30]];
    const lines = sums.map(([title, x, y]) => "<section><h4>" + title + "</h4>" + grid(["項目", "數量", "單價", "金額"], a.lines.slice(x, y).map(([label, q, p, f]) => [esc(label), n(q), typeof p === "number" ? approx(p) : esc(p), dollars(f)]), "charges") + "</section>").join("");
    $("details").innerHTML = '<button class="back-summary" aria-label="返回醫師清單" data-act="summary">返回醫師清單</button><div class="subheading"><div><span class="kicker">個人核對</span><h2>' + esc(a.name) + "　" + dollars(a.payable ?? a.gross) + " 元</h2>" + (a.parking ? "<p>門診與醫令 " + dollars(a.gross) + " 元 ＋ 每月停車補助 " + dollars(a.parking) + " 元</p>" : "") + (Number.isFinite(a.afterPremium) ? "<p>" + premiumText(a) + "</p>" : "") + '</div><label>切換醫師<select id="doctor">' + report.rows.map((v, i) => '<option value="' + i + '"' + (doctor === i ? " selected" : "") + ">" + esc(v.name) + "</option>").join("") + '</select></label></div><div class="proof"><b>人次核對</b><span>卡序 1　' + n(a.first) + "　＋　卡序 2–6　" + n(a.later) + "　－　協助開單　" + n(a.assists) + "　＝　實看　" + n(a.real) + " 人次" + (a.sessions ? "　｜　每診平均 " + n(a.real / a.sessions) + " 人次" : "") + "</span></div>" + shiftTable(a.shifts) + "<details" + (window.matchMedia("(max-width:900px)").matches ? "" : " open") + '><summary>抽成與倒扣明細</summary><div class="breakdown">' + lines + '</div><p class="note">≈ 表示約數。數量逐筆四捨五入，按原單價計薪。傷科處理原數量四捨五入為 ' + n(a.uncapped) + "，計薪 " + n(a.lines[18][1]) + "。E1MCSS 已併入高度複雜性傷科。</p>" + (a.tiers ? '<p class="note">自費傷科　' + a.tiers.map(([q, p], k) => n([1200, 1800, 2e3][k]) + " 元 × " + n(q) + " 人次 × " + approx(p) + "%").join("、") + "</p>" : "") + "</details><details><summary>逐診明細　" + a.detail.length + " 個時段</summary>" + grid(["日期", "班別", "初診", "複診", "人次", "排班", "分類"], a.detail.map(([day, s, f, v, k, code]) => [report.ym.slice(5) + " / " + String(day).padStart(2, "0"), "早午晚"[s] + "診", n(f), n(v), n(f + v), esc(code), esc(k)]), "compact") + "</details><details><summary>醫令數量核對　" + a.units.length + " 筆計薪來源</summary>" + grid(["代碼或歸類", "項目", "原數量概覽", "計薪前取整"], a.units.map(([c, l, r, q]) => [esc(c), esc(l), approx(r), n(q)]), "compact") + '<p class="note">共讀取 ' + n(a.n) + " 筆醫令。一般針灸處理、配合埋線治療次數、預開單及指定的三種藥錠不另計抽成。</p></details>";
  }
  function summaryCards(rows) {
    const names = rows.map((r, i) => '<button data-person="' + i + '"><strong>' + esc(r.name) + "</strong><b>" + dollars(r.payable ?? r.gross) + " 元</b><small>" + (Number.isFinite(r.afterPremium) ? "扣保費後 " + dollars(r.afterPremium) + " 元<br>" : "") + n(r.sessions) + " 節 · 實看 " + n(r.real) + " 人次 · 開單 " + n(r.assists) + " 人次</small>" + caret + "</button>").join("");
    return '<div class="result-compact">' + names + '<button class="full" data-act="all-columns" aria-controls="all-columns" aria-expanded="false">展開完整彙總表</button></div>';
  }
  function renderReport() {
    const r = report, t = r.total, last = r.latest, tag = r.warnings.length ? "待核對" : r.complete ? "全月試算" : "期中試算";
    const premium = r.rows.some((a) => Number.isFinite(a.afterPremium));
    const cols = (a) => [n(a.sessions), n(a.real), n(a.assists), dollars(a.sessionPay), dollars(a.assistPay), dollars(a.basic), dollars(a.gain), dollars(a.loss), dollars(a.parking ?? 0), "<b>" + dollars(a.payable ?? a.gross) + "</b>", ...premium ? [Number.isFinite(a.afterPremium) ? "<b>" + dollars(a.afterPremium) + "</b>" : "待核對"] : []];
    const table = grid(["醫師", "節數", "實看", "開單", "開診費", "開單抽成", "基本抽成", "醫令加成", "倒扣", "停車補助", "試算合計", ...premium ? ["扣保費後"] : []], r.rows.map((v, i) => ['<button class="name" data-person="' + i + '">' + esc(v.name) + "</button>", ...cols(v)]), "overview", ["全體合計", ...cols(t)]);
    const back = '<button data-act="back">' + (files.size ? "返回修改檔案" : "返回上傳報表") + "</button>";
    const welcome = stage === 2 ? '<section class="saved"><div><b>' + done + (r.history ? "已儲存的試算" : r.same ? "這批資料已儲存，沿用原版" : updated ? "已更新管理者總覽" : "已儲存至「月結試算」") + "　／　第 " + n(last.rev) + " 版</b><p>" + esc(last.stamp) + "　未發布薪資或寄信。</p><p>" + (r.warnings.length ? "待核對的試算金額暫不開放查閱。" : "醫師可查看本人當月試算。正式發布後顯示薪資單。") + "</p></div>" + (!r.history ? '<button data-act="history">查看已存試算</button>' : "") + (last.url && /^https:\/\/docs\.google\.com\/spreadsheets\/d\/[\w-]+\/edit#gid=\d+&range=A\d+$/.test(last.url) ? '<a href="' + esc(last.url) + '" target="_blank" rel="noopener noreferrer">開啟試算表</a>' : "") + "</section>" : "";
    const warnings = r.warnings.length ? '<section class="warning"><b>' + (stage === 1 && automatic ? "未自動更新總覽，請先核對" : "請先核對") + "</b><ul>" + r.warnings.map((t2) => "<li>" + esc(t2) + "</li>").join("") + "</ul>" + (stage === 1 ? "更正報表後再上傳，或手動儲存為待核對紀錄。" : "這批資料仍有待核對項目。") + "請勿作為正式薪資。</section>" : "";
    const metrics = [["開診節數", t.sessions, "節"], ["實際看診", t.real, "人次"], ["協助開單", t.assists, "人次"], ["醫令筆數", t.n, "筆"]];
    const status = '<section class="reportTop"><div><span class="chip">' + tag + "</span><small>" + r.ym + "-01 至 " + r.through + "</small><h2>" + dollars(t.payable ?? t.gross) + " <span>元</span></h2>" + (t.parking ? "<small>門診與醫令 " + dollars(t.gross) + " 元 ＋ 停車補助 " + dollars(t.parking) + " 元</small><br>" : "") + "<small>" + (Number.isFinite(t.afterPremium) ? premiumText(t) : "合計未扣健保、勞保及其他個人款項") + '</small></div><div class="metrics">' + metrics.map(([k, v, u]) => "<span>" + k + "<strong>" + n(v) + " <small>" + u + "</small></strong></span>").join("") + "</div></section>";
    const save = unverified ? '<div class="next"><b>尚未核實儲存結果</b><button data-act="history">查看已存試算</button></div>' : stage === 1 ? '<div class="saveBox"><label><input type="checkbox" id="confirm"><span>已核對統計期間、人次、計薪數量與金額。' + (r.warnings.length ? "這批只存為待核對。" : !r.complete ? "這批僅存為期中試算。" : "本次僅儲存試算。") + (r.previous ? "同月資料會另存第 " + (r.previous + 1) + " 版。" : "") + '</span></label><button class="solid" data-act="save" disabled>儲存至試算表</button></div>' : '<div class="next"><b>後續作業</b><p>' + (r.warnings.length ? "請核對提示項目，再重新匯入整批報表。" : !r.complete ? "更新時請再次上傳月初至新截止日的整批報表。新試算會取代總覽上的舊數字，不會重複加總。" : "到薪資簿總覽選「核對全月試算」，逐位核對出診、停車補助、健保、勞保及其他加扣款後再存草稿。") + '</p><a href="../signin/">前往薪資簿</a>' + (files.size ? '<button data-act="next-batch">清空並上傳下一批</button>' : "") + "</div>";
    shell(welcome + status + warnings + '<section class="panel results" id="summary" tabindex="-1"><div class="subheading"><div><h2>醫師試算彙總</h2><p>點選姓名核對個別項目。金額以新臺幣顯示，明細與合計分別四捨五入。</p></div><div class="actions">' + back + '<button data-act="download">下載 Excel</button></div></div>' + summaryCards(r.rows) + '<div id="all-columns">' + table + '</div><div class="balance">卡序合計 ' + n(t.raw) + "　−　協助開單 " + n(t.assists) + "　＝　實看 " + n(t.real) + " 人次　<span>差額 " + n(t.raw - t.assists - t.real) + '</span></div></section><section class="panel" id="details"></section>' + save);
    displayDetail();
    window.scrollTo(0, 0);
  }
  async function resetPeriod(key) {
    const x = await query("open", key, {}, logout);
    if (!active) return;
    if (x?.ym !== key || !x.people || !Object.keys(x.people).length) throw Error("無法讀取醫師名冊，請確認班表。");
    info = x;
    ym = key;
    wipe();
    renderFiles();
  }
  async function download() {
    const bytes = await job({ action: "export", report });
    if (!active) return;
    const url = URL.createObjectURL(new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "醫師薪資試算_" + report.through + (report.history || stage === 2 ? "_第" + report.latest.rev + "版" : "_預覽") + ".xlsx";
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 6e4);
  }
  content.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b || !active || working || b.disabled) return;
    const { act, person, clear, pick } = b.dataset;
    if (act === "all-columns") {
      const open = $("all-columns").classList.toggle("expanded");
      b.setAttribute("aria-expanded", String(open));
      b.textContent = open ? "收起完整彙總表" : "展開完整彙總表";
      return;
    }
    if (act === "summary" || act === "to-progress") {
      const target = $(act === "summary" ? "summary" : "progress");
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: "start" });
      return;
    }
    if (person !== void 0) {
      doctor = +person;
      displayDetail();
      $("details").scrollIntoView({ block: "start" });
      return;
    }
    if (clear) {
      files.delete(clear);
      tiers.delete(clear);
      includeLater = false;
      report = batch = null;
      showError("");
      renderFiles();
      return;
    }
    if (pick) {
      pending = pick;
      $("oneFile").click();
      return;
    }
    if (act === "pick") return $("allFiles").click();
    if (act === "reset" && window.confirm("清空本頁選取的報表與尚未儲存的試算？已儲存的版本會保留。")) {
      wipe();
      showError("");
      renderFiles();
      return;
    }
    if (act === "quick") return run("正在試算現有報表，不會儲存…", quickPreview);
    if (act === "partial") return run("逐位核對可計算的項目與待補報表…", savePartial);
    if (act === "verify-partial") return run("核對已存結果…", verifyPartial);
    if (act === "reopen") return run("重新讀取本月…", () => resetPeriod(ym));
    if (act === "resume") return run("讀取上次儲存的報表彙總…", resumePartial);
    if (act === "preview") return run("逐位核對人次、抽成與倒扣…", preview);
    if (act === "history") return run("正在讀取已儲存的試算…", async () => {
      const x = checkedTrial(await request("history"), ym, info.people);
      if (!x.history || !x.latest || x.latest.through !== x.through || !sameTotals(x.latest, x.total)) throw Error("請重新核對已儲存試算的版次及金額。");
      if (unverified) signalUpdate();
      updated = unverified = false;
      batch = null;
      report = x;
      info.latest = x.latest;
      stage = 2;
      doctor = 0;
      renderReport();
    });
    if (act === "next-batch" && stage === 2) {
      wipe();
      showError("");
      renderFiles();
      window.scrollTo(0, 0);
      return;
    }
    if (act === "back") {
      stage = 0;
      batch = report = null;
      showError("");
      renderFiles();
      window.scrollTo(0, 0);
      return;
    }
    if (act === "download") return run("正在產生 Excel 核對表…", download);
    if (act === "save" && stage === 1 && batch && report && !report.history && $("confirm").checked) {
      return run("正在寫入並回讀試算紀錄，請勿關閉分頁…", async () => {
        await saveReport(false);
      });
    }
  });
  content.addEventListener("input", (e) => {
    const field = e.target;
    if (!active || working) return;
    if (field.id === "as-of") {
      chosen = field.value;
      includeLater = false;
      refreshProgress();
      return;
    }
    if (!field.dataset.tier) return;
    const [key, i, k] = field.dataset.tier.split(",");
    tiers.get(key)[i][k] = field.value;
    refreshProgress();
  });
  content.addEventListener("change", (e) => {
    if (!active || working) return;
    const f = e.target;
    if (f.dataset.reviewed) {
      files.get(f.dataset.reviewed).reviewRates = !f.checked;
      refreshProgress();
    }
    if (f.id === "automatic") {
      automatic = f.checked;
      $("auto-help").textContent = updateHelp();
      refreshProgress();
    }
    if (f.id === "include-later") {
      includeLater = f.checked;
      refreshProgress();
    }
    if (f.id === "as-of") {
      chosen = f.value;
      includeLater = false;
      refreshProgress();
    }
    if (f.id === "confirm") content.querySelector('[data-act="save"]').disabled = !f.checked;
    if (f.id === "doctor") {
      doctor = +f.value;
      displayDetail();
    }
    if (f.id === "allFiles" || f.id === "oneFile") {
      const list = [...f.files], key = f.id === "oneFile" ? pending : "";
      f.value = "";
      pending = null;
      loadFiles(list, key);
    }
    if (f.id === "period") {
      const key = f.value;
      f.value = ym;
      if (key !== ym && (!files.size || window.confirm("切換月份會移除本次選檔，已儲存的資料會保留。是否繼續？"))) run("讀取所選月份…", () => resetPeriod(key));
    }
  });
  document.addEventListener("dragover", (e) => e.preventDefault());
  document.addEventListener("drop", (e) => e.preventDefault());
  signIn(async (today) => {
    active = true;
    generation++;
    $("logout").hidden = false;
    const [y, m, d] = String(today || "").split("-").map(Number);
    if (!y || !m || !d) throw Error();
    const key = new Date(Date.UTC(y, m - (d <= 7 ? 2 : 1), 1)).toISOString().slice(0, 7);
    await resetPeriod(key);
  }, logout);
})();

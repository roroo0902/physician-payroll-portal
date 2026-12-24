(() => {
  // web/reports.mjs
  var labels = { schedule: "門診時刻表", monthly: "就診月報", am: "早診", pm: "午診", eve: "晚診", med: "醫令清單" };
  var shifts = ["am", "pm", "eve"];
  var tidy = (v) => String(v ?? "").trim().replace(/[\u3000\s]+/g, "");
  var pad = (n) => String(n).padStart(2, "0");
  var fail = (m) => {
    throw new Error(m);
  };
  var check = (b, m) => {
    if (!b) fail(m);
  };
  var add = (a) => a.reduce((s, n) => s + n, 0);
  var number = (v, label, empty = false) => {
    if (empty && !tidy(v)) return 0;
    const n = typeof v === "number" ? v : /^\d+(?:\.\d+)?$/.test(tidy(v)) ? +tidy(v) : NaN;
    check(Number.isFinite(n) && n >= 0 && n <= 1e8, label + "的數量或金額錯誤");
    return n;
  };
  var count = (v, label, empty = false) => {
    const n = number(v, label, empty);
    check(Number.isInteger(n), label + "的人次應為整數");
    return n;
  };
  var dateKey = (y, m, d) => {
    const year = +y + (+y < 1e3 ? 1911 : 0), k = year + "-" + pad(+m) + "-" + pad(+d);
    check(/^20\d\d-\d\d-\d\d$/.test(k) && new Date(Date.UTC(year, m - 1, +d)).toISOString().slice(0, 10) === k, "請確認報表日期");
    return k;
  };
  var daysOf = (ym) => new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5), 0)).getUTCDate();
  var weekday = (ym, d) => "日一二三四五六"[(/* @__PURE__ */ new Date(ym + "-" + pad(d) + "T00:00:00Z")).getUTCDay()];
  function period(text, ym) {
    const t = tidy(text).match(/(\d{3,4})[\/.-](\d{1,2})[\/.-](\d{1,2})[～~–—至\-](\d{3,4})[\/.-](\d{1,2})[\/.-](\d{1,2})/);
    check(t, "報表需要月初至截止日的完整期間");
    const start = dateKey(...t.slice(1, 4)), through = dateKey(...t.slice(4));
    check(start === ym + "-01" && through.slice(0, 7) === ym, "報表月份或起始日不符，請匯出所選月份 1 日起的資料");
    return through;
  }
  function identity(out, name, row) {
    check(name && name.length <= 24 && !/[<>:=#@\t\r\n]/.test(name) && !Object.hasOwn(out, name), "第 " + row + " 列醫師姓名無效或重複");
  }
  function schedule(data, ym) {
    const dateRow = data.slice(0, 6).find((r) => r.filter(tidy).length === 2 && r.filter(tidy).every((v) => /^\d+$/.test(tidy(v))));
    const [y, m] = dateRow?.filter(tidy) || [];
    check(y && m && dateKey(y, m, 1) === ym + "-01", "門診時刻表的年月與選取月份不符");
    const days = daysOf(ym), idx = data.findIndex((r) => r.filter((x) => /^[日一二三四五六]$/.test(tidy(x))).length >= days);
    check(idx >= 0, "門診時刻表缺少星期列");
    const pos = data[idx].findIndex((x) => /^[日一二三四五六]$/.test(tidy(x)));
    const rows = /* @__PURE__ */ Object.create(null);
    for (let d = 0; d < days; d++) check(tidy(data[idx][pos + d]) === weekday(ym, d + 1), "時刻表第 " + (d + 1) + " 日的星期錯誤");
    let totals = [];
    for (let i = idx + 1; i < data.length; i++) {
      const a = data[i], name = tidy(a[0]), col = Array.from({ length: days }, (_, j) => tidy(a[pos + j]));
      if (!name) {
        if (col.every((v) => /^\d+$/.test(v))) totals.push(col.map(Number));
        else check(!col.some((v) => /^(?:A?B?C?|off)$/i.test(v) && v), "班表第 " + (i + 1) + " 列缺醫師");
        continue;
      }
      identity(rows, name, i + 1);
      rows[name] = col.map((v, d) => {
        check(/^(?:A|B|C|AB|AC|BC|ABC|OFF)$/.test(v.toUpperCase()), name + " 第 " + (d + 1) + " 日排班應為 A、B、C、組合或 off");
        return v.toUpperCase() === "OFF" ? "off" : v.toUpperCase();
      });
    }
    check(Object.keys(rows).length > 0, "門診時刻表沒有醫師");
    if (totals.length === 3) totals.forEach((a, k) => a.forEach((n, d) => {
      check(n === Object.values(rows).filter((x) => x[d].includes("ABC"[k])).length, "班表第 " + (d + 1) + " 日" + labels[shifts[k]] + "人數與合計不符");
    }));
    return { key: "schedule", ym, rows };
  }
  function monthly(data, ym) {
    const header = data.findIndex((r) => tidy(r[2]) === "日" && /^\d+月份?$/.test(tidy(r[1])));
    check(header >= 0 && +tidy(data[header][1]).match(/\d+/)[0] === +ym.slice(5), "月報月份不符");
    const days = daysOf(ym), rows = /* @__PURE__ */ Object.create(null);
    const end = data[header].findIndex((v, i) => i >= 3 && tidy(v) === "總人數");
    check(end >= 3 + 2 * days && end <= 65 && tidy(data[header + 2]?.[2]) === "時段", "就診月報缺少日期、時段或總人數");
    for (let d = 0; d < days; d++) {
      const j = 3 + 2 * d;
      check(+data[header][j] === d + 1 && tidy(data[header + 1][j]) === weekday(ym, d + 1) && tidy(data[header + 2][j]) === "初" && tidy(data[header + 2][j + 1]) === "複", "月報第 " + (d + 1) + " 日的日期、星期或初複診欄錯誤");
    }
    const daily = Array(2 * days).fill(0);
    const footer = data.findIndex((r) => tidy(r[1]) === "合計"), grand = data.findIndex((r) => tidy(r[1]) === "總計");
    check(footer > header + 3 && grand > footer, "月報缺少合計或總計");
    for (let i = header + 3; i < footer; i += 4) {
      const name = tidy(data[i][1]);
      if (!name) {
        check(data.slice(i, i + 4).every((r) => !tidy(r[1]) && r.slice(3, end + 3).every((v) => !tidy(v) || +v === 0)), "第 " + (i + 1) + " 列有未識別的醫師或人次");
        continue;
      }
      identity(rows, name, i + 1);
      const pairs = Array.from({ length: days }, () => []);
      const totals = Array(2 * days).fill(0);
      for (let s = 0; s < 4; s++) {
        const a = data[i + s], key = ["早", "午", "晚", "合計"][s];
        check(tidy(a[2]) === key && (!s || !tidy(a[1]) || tidy(a[1]) === name), "月報 " + name + " 的時段順序錯誤");
        const c = [0, 0];
        for (let j = 0; j < 2 * days; j++) {
          const n = count(a[3 + j], name + " " + key, true);
          c[j % 2] += n;
          if (s < 3) {
            pairs[j >> 1].push(n);
            totals[j] += n;
            daily[j] += n;
          } else check(n === totals[j], name + " 第 " + (1 + (j >> 1)) + " 日月報合計不符");
        }
        check(a.slice(3 + 2 * days, end).every((v) => !tidy(v) || +v === 0), name + " 的月報含月底之後的人次");
        [...c, add(c)].forEach((n, k) => check(count(a[end + k], name + " 總計") === n, name + " " + key + " 月報總人數不符"));
      }
      rows[name] = pairs;
    }
    const sums = [0, 0];
    daily.forEach((n, j) => {
      sums[j % 2] += n;
      check(count(data[footer][3 + j], "月報合計") === n, "月報初複診合計不符");
      if (j % 2 === 0) check(count(data[grand][3 + j], "每日總計") === n + daily[j + 1], "月報每日總計不符");
    });
    check(add(daily) === count(data[grand][end], "全月總計") && sums.every((n, j) => count(data[footer][end + j], "初複診合計") === n), "月報全月總計不符");
    return { key: "monthly", ym, rows };
  }
  function cards(data, ym, file, forced) {
    const matched = shifts.filter((k) => file.includes(labels[k]));
    check(matched.length <= 1, "卡序檔名請只標示一個班別");
    const key = matched[0] || forced;
    check(shifts.includes(key), "卡序檔名未標班別，請改從早診、午診或晚診欄選取");
    const through = period(data[1].join(""), ym);
    check(tidy(data[2].join("")).replace(/[~～－–]/g, "-") === "卡序1卡序2-6", "卡序表頭不符");
    const heads = "醫師|純藥|傷藥|針藥|脫藥|針傷|傷|純針|欠單|脫臼|針傷藥|合計|傷藥|針藥|脫藥|針傷藥|針傷|純針|純傷|脫臼|合計|總計";
    check(data[3].slice(0, 22).map(tidy).join("|").replaceAll("脱", "脫") === heads, "卡序科別或欄位順序不同，請使用全部醫師報表");
    const rows = /* @__PURE__ */ Object.create(null), last = data.findIndex((r) => /^總計[：:]?$/.test(tidy(r[0])));
    check(last > 4 && last < 24, "缺少卡序合計列");
    for (let i = 4; i <= last; i++) {
      const name = tidy(data[i][0]);
      identity(rows, name, i + 1);
      const row = Array.from({ length: 21 }, (_, j) => count(data[i][j + 1], labels[key] + " 第 " + (i + 1) + " 列"));
      if (i === last) check(row.every((n, j) => n === add(Object.values(rows).map((a) => a[j]))), labels[key] + " 的合計與醫師列不符");
      else rows[name] = row;
    }
    return { key, ym, through, rows };
  }
  function orderRow(code, label, n, u) {
    number(n, "醫令 " + code);
    if (["H0000", "E0012", "E00229", "C0756", "C0885", "C0886"].includes(code)) return null;
    if (["HMCP", "HHCP", "E1MCS", "E1HCS", "E1MCSS", "E000005", "E000004"].includes(code)) {
      check(u === (code === "E000004" ? "天" : "次"), code + " 單位不符，請核對醫令");
      return [code, n];
    }
    if (["E1009", "E8A91", "E10000022"].includes(code)) return [code, n];
    if (/自費.*針灸|針灸.*自費/.test(label)) return ["SELFACU", n];
    if (/自費.*傷科|傷科.*自費/.test(label)) return ["SELF", n];
    if (/助孕/.test(label)) return ["FERT", n];
    if (/^E0022[0-9A-Z]*$/.test(code) && /^埋線/.test(label)) {
      check(u === "隻", code + " 埋線單位應為隻");
      return [code, n];
    }
    check(!/複雜性針灸|複雜性傷科|自費中藥|整合醫療照護費|減重處方|^傷科處理$|^埋線/.test(label), "請確認新醫令代碼 " + code + "（" + label.slice(0, 25) + "）");
    return null;
  }
  function medicines(data, ym) {
    const through = period(data[0].join(""), ym);
    check(data[1].slice(0, 7).map(tidy).join("|") === "流水號|藥品代號|藥品名稱|劑量|單位|每單位成本|成本價", "醫令欄位不符，請用 MedRep1 原始檔");
    const doctor = tidy(data[1][7]).match(/^醫師[：:](.+)$/)?.[1];
    identity({}, doctor, 2);
    const footer = data.findIndex((r) => tidy(r[2]) === "醫師小計");
    check(footer >= 2 && tidy(data[footer + 1]?.[2]) === "總計" && data.slice(footer + 2).every((r) => !r.some(tidy)), doctor + " 請提供完整單一醫師清單，含小計與總計");
    const seen = /* @__PURE__ */ new Set(), orders = [];
    let cost = 0;
    for (let i = 2; i < footer; i++) {
      const a = data[i], code = tidy(a[1]), name = tidy(a[2]);
      check(count(a[0], "流水號") === i - 1 && code && name && !seen.has(code), doctor + " 第 " + (i + 1) + " 列流水號或醫令代號缺漏、重複");
      seen.add(code);
      const item = orderRow(code, name, number(a[3], doctor + " " + code), tidy(a[4]));
      if (item) orders.push(item);
      cost += number(a[6], doctor + " 成本");
    }
    check([footer, footer + 1].every((i) => Math.round(number(data[i][6], "醫令成本") * 100) === Math.round(cost * 100)), doctor + " 醫令清單成本合計不符");
    return { key: "med", ym, through, doctor, n: footer - 2, orders };
  }
  function validateFile(bytes, ext) {
    check(bytes.length >= 128 && bytes.length <= 5 * 1024 * 1024, "請選擇 5 MB 以內的完整報表檔案");
    if (ext === "xls") {
      check([208, 207, 17, 224, 161, 177, 26, 225].every((v, i) => bytes[i] === v), "檔案格式與 .xls 不符");
      return;
    }
    const u = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
    check(u.getUint32(0, true) === 67324752, "請選擇原始 .ods 或 .xlsx 格式");
    let at = bytes.length - 22;
    while (at >= 0 && at >= bytes.length - 65557 && u.getUint32(at, true) !== 101010256) at--;
    check(at >= 0 && u.getUint32(at, true) === 101010256, "試算表檔案損毀");
    const size = u.getUint16(at + 10, true);
    let p = u.getUint32(at + 16, true), total = 0;
    check(size > 0 && size <= 300, "檔案項目過多，請用原始匯出檔");
    for (let i = 0; i < size; i++) {
      check(p + 46 <= at && u.getUint32(p, true) === 33639248, "檔案結構錯誤");
      total += u.getUint32(p + 24, true);
      check(total <= 20 * 1024 * 1024, "檔案解壓後過大，請用原始匯出檔");
      p += 46 + u.getUint16(p + 28, true) + u.getUint16(p + 30, true) + u.getUint16(p + 32, true);
    }
  }
  function parseReport(X2, bytes, file, ym, forced = "", allowPreview = false) {
    const ext = file.split(".").at(-1).toLowerCase();
    check(["xls", "xlsx", "ods"].includes(ext), "只接受 .xls、.xlsx、.ods 報表檔案");
    check(/^20\d\d-(?:0[1-9]|1[012])$/.test(ym), "請選擇薪資月份");
    validateFile(bytes, ext);
    let data;
    try {
      const book = X2.read(bytes, { type: "array", dense: true, sheetRows: 3500, sheets: 0, cellFormula: false, cellNF: false, cellText: false, cellHTML: false, bookVBA: false });
      const sh = book.Sheets[book.SheetNames[0]], range = X2.utils.decode_range(sh["!fullref"] || sh["!ref"]);
      if (range.e.c > 160 || range.e.r >= 3500) throw Error();
      data = X2.utils.sheet_to_json(sh, { header: 1, raw: true, blankrows: true, defval: "", range: 0 });
    } catch {
      fail("無法讀取第一張工作表，請選擇未加密的原始報表檔");
    }
    const head = tidy(data.slice(0, 4).flat().join(""));
    let r;
    if (head.includes("醫師用藥量統計明細表")) r = medicines(data, ym);
    else if (head.includes("門診申報業績人數統計月報表")) r = cards(data, ym, file, forced);
    else if (head.includes("門診就診月報表")) r = monthly(data, ym);
    else if (data.slice(0, 12).some((r2) => r2.filter((v) => /^[一二三四五六日]$/.test(tidy(v))).length >= 28)) r = schedule(data, ym);
    else fail("不認得報表，請檢查第一張工作表與檔案類型");
    check(!forced || forced === r.key, "這份是" + labels[r.key] + "，請改放至正確欄位");
    const stamp = file.match(/(?:^|[_\s])(\d{3,4})(\d{2})(\d{2})(?!\d)/);
    if (stamp) {
      const date = dateKey(...stamp.slice(1));
      const following = new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5), 1)).toISOString().slice(0, 7);
      if (date.slice(0, 7) === following) {
        check(!r.through || r.through === ym + "-" + daysOf(ym), "檔名為次月日期，表內截止日須為薪資月最後一天");
        r.exportStamp = date;
      } else {
        check(date.slice(0, 7) === ym, "檔名月份與薪資月份不一致");
        if (r.through && date !== r.through) {
          check(allowPreview, "檔名日期與報表截止日不一致");
          r.conflict = date;
        }
        if (r.key === "monthly") r.monthStamp = date;
      }
    }
    return r;
  }

  // web/worker.mjs
  importScripts("sheet-core-0.20.3.js");
  var X = self.XLSX;
  function exportBook(r) {
    const b = X.utils.book_new();
    const add2 = (name, rows, w) => {
      const sheet = X.utils.aoa_to_sheet(rows);
      sheet["!cols"] = w.map((wch) => ({ wch }));
      for (const cell of Object.values(sheet)) if (cell.t === "n") cell.z = "#,##0";
      X.utils.book_append_sheet(b, sheet, name);
    };
    const ttl = ["醫師", "開診節數", "開診費", "協助人次", "開單抽成", "實看人次", "基本抽成", "醫令加成", "倒扣", "試算合計", "原卡序 1", "卡序 2–6", "人次差額", "醫令筆數", "平均人次／診", "門診與醫令小計", "每月停車補助", "健保扣款", "勞保扣款", "扣保費後試算"];
    const line = (a) => [a.name || "全體合計", a.sessions, a.sessionPay, a.assists, a.assistPay, a.real, a.basic, a.gain, a.loss, a.payable ?? a.gross, a.first, a.later, a.first + a.later - a.assists - a.real, a.n, a.sessions ? a.real / a.sessions : "", a.gross, a.parking ?? 0, a.insurance ?? "", a.labor ?? "", a.afterPremium ?? ""];
    const stage = r.warnings.length ? "待核對" : r.complete ? "全月試算" : "期中試算";
    add2("月結試算", [[r.ym + "　" + stage, "截至 " + r.through, r.total.parking ? "合計含停車補助，未扣健保與勞保" : "合計未扣健保與勞保"], ["保費各扣一次，扣保費後試算未計其他加扣款。未確認的保費維持空白。數值四捨五入顯示，合計依原值計算。"], ttl, ...r.rows.map(line), line(r.total), [], ...r.warnings.map((w) => [w])], [22, 22, 36, 14, 16, 14, 16, 16, 13, 19, 14, 14, 14, 13, 18, 20, 18, 16, 16, 22]);
    add2("計薪項目", [["醫師", "項目", "計薪數量", "單位抽成", "金額", "說明"], ...r.rows.flatMap((a) => a.lines.map(([name, n, p, f], j) => [a.name, name, n, p, f, j === 18 ? "原數量四捨五入後 " + a.uncapped : j === 23 ? "含 E1MCSS" : j === 28 && a.tiers ? a.tiers.map(([q, p2], k) => [1200, 1800, 2e3][k] + " 元 × " + q + " × " + (Number.isInteger(p2) ? p2 : "≈" + Math.round(p2)) + "%").join("、") : ""]).concat(a.parking ? [[a.name, "停車補助", 1, a.parking, a.parking, "固定每月一次，已含在試算合計"]] : []))], [15, 28, 15, 17, 18, 58]);
    add2("班別核對", [["醫師", "班別", "開診節數", "卡序 1", "卡序 2–6", "原純藥", "協助開單", "實看人次", "欠單另列", "基本抽成"], ...r.rows.flatMap((a) => a.shifts.map((k) => [a.name, k.label, k.sessions, k.first, k.later, k.rawDrug, k.assists, k.real, k.unfilled, k.basic]))], [15, 12, 13, 13, 13, 13, 14, 14, 14, 16]);
    add2("逐診明細", [["醫師", "日期", "班別", "初診", "複診", "人次", "分類", "排班"], ...r.rows.flatMap((a) => a.detail.map(([d, k, f, v, t, c]) => [a.name, r.ym + "-" + String(d).padStart(2, "0"), "早午晚"[k] + "診", f, v, f + v, t, c]))], [15, 17, 10, 10, 10, 10, 16, 12]);
    add2("醫令核對", [["醫師", "醫令或歸類", "項目", "原數量", "四捨五入", "備註"], ...r.rows.flatMap((a) => a.units.map(([code, item, raw, n]) => [a.name, code, item, raw, n, code === "E1009" ? "計薪數量另套上限" : ""]))], [15, 18, 28, 14, 16, 24]);
    return X.write(b, { type: "array", bookType: "xlsx", compression: true });
  }
  self.onmessage = (e) => {
    const { action, bytes, filename, ym, slot, report } = e.data;
    try {
      if (action === "parse") return self.postMessage({ ok: true, value: parseReport(X, new Uint8Array(bytes), filename, ym, slot, true) });
      if (action === "export") {
        const x = exportBook(report);
        return self.postMessage({ ok: true, value: x }, [x]);
      }
    } catch (err) {
      return self.postMessage({ ok: false, error: action === "parse" ? String(err.message || "報表格式無法辨識").slice(0, 125) : "匯出失敗，請重新試算。" });
    }
    self.postMessage({ ok: false, error: "不支援的操作" });
  };
})();

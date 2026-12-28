import { formatAmount, formatDateShort } from "./data.js";
import {
  formatDurationLocalized,
  localizeCaseTitle,
  localizeFileName,
  localizeReasonText,
  reviewStatusLabel,
  riskLabel,
  roleLabelLocalized,
} from "./i18n.js";

function esc(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

const COPY = {
  ru: {
    title: "TRACE Lite — Досье смены L1 → L2",
    subtitle: "Обезличенный отчёт первичного разбора переводов для эскалации на 2-ю линию",
    generated: "Сформировано",
    file: "Файл",
    threshold: "Порог тревоги",
    kpiTx: "Операций в выгрузке",
    kpiAlerts: "Тревог ≥ порога",
    kpiCases: "Дел в очереди",
    kpiReviewed: "Проверено аналитиком",
    kpiQueue: "Снижение очереди",
    secSchemes: "Сводка по выявленным схемам",
    colScheme: "Схема",
    colCases: "Дел",
    colTx: "Операций",
    colMaxRisk: "Макс. риск",
    colVolume: "Объём",
    secCases: "Карточки дел и решения аналитика",
    status: "Статус",
    participants: "Участники",
    factors: "Ключевые факторы",
    note: "Комментарий аналитика",
    noNote: "Без комментария",
    secEthics: "Ограничения и этика (Human-in-the-Loop)",
    ethicsItems: [
      "Отчёт содержит только обезличенные идентификаторы счетов и числовые агрегаты (без ФИО, KYC, IP и устройств).",
      "Оценки риска и роли на графе носят индикативный характер и не являются юридическим выводом или основанием для автоблокировки.",
      "Окончательное решение по каждому делу принимает профильный аналитик банка.",
    ],
    printBtn: "Печать / Сохранить PDF",
  },
  kz: {
    title: "TRACE Lite — L1 → L2 ауысым досьесі",
    subtitle: "2-желіге эскалациялауға арналған иесіздендірілген бастапқы талдау есебі",
    generated: "Жасалған уақыты",
    file: "Файл",
    threshold: "Дабыл шегі",
    kpiTx: "Жүктемедегі операциялар",
    kpiAlerts: "Шектен жоғары дабылдар",
    kpiCases: "Кезектегі істер",
    kpiReviewed: "Аналитик тексергені",
    kpiQueue: "Кезекті қысқарту",
    secSchemes: "Анықталған схемалар бойынша жиынтық",
    colScheme: "Схема",
    colCases: "Істер",
    colTx: "Операция",
    colMaxRisk: "Макс. тәуекел",
    colVolume: "Көлем",
    secCases: "Істер карточкалары және аналитик шешімдері",
    status: "Мәртебе",
    participants: "Қатысушылар",
    factors: "Негізгі факторлар",
    note: "Аналитик пікірі",
    noNote: "Пікір жоқ",
    secEthics: "Шектеулер және этика (Human-in-the-Loop)",
    ethicsItems: [
      "Есепте тек иесіздендірілген шот идентификаторлары мен сандық агрегаттар бар (Аты-жөні, KYC, IP және құрылғылар жоқ).",
      "Тәуекел бағалары мен графтағы рөлдер индикативті сипатта, автобұғаттауға негіз болмайды.",
      "Әрбір іс бойынша соңғы шешімді банк аналитигі қабылдайды.",
    ],
    printBtn: "Басып шығару / PDF сақтау",
  },
  en: {
    title: "TRACE Lite — L1 → L2 Shift Dossier",
    subtitle: "Anonymized L1 triage report prepared for L2 escalation and review",
    generated: "Generated",
    file: "Dataset",
    threshold: "Alert threshold",
    kpiTx: "Total transactions",
    kpiAlerts: "Alerts ≥ threshold",
    kpiCases: "Cases in queue",
    kpiReviewed: "Reviewed by analyst",
    kpiQueue: "Queue reduction",
    secSchemes: "Detected pattern breakdown",
    colScheme: "Pattern",
    colCases: "Cases",
    colTx: "Ops",
    colMaxRisk: "Max risk",
    colVolume: "Volume",
    secCases: "Case dossiers & analyst decisions",
    status: "Status",
    participants: "Participants",
    factors: "Top risk factors",
    note: "Analyst note",
    noNote: "No note added",
    secEthics: "Limitations & Ethics (Human-in-the-Loop)",
    ethicsItems: [
      "This report contains anonymized account IDs and numeric aggregates only (no names, KYC, IP addresses, or device data).",
      "Risk scores and graph roles are advisory indicators and never constitute an allegation or automatic block.",
      "Every final decision remains with a human bank analyst.",
    ],
    printBtn: "Print / Save as PDF",
  },
};

export function exportShiftDossierHtml({ bundle, reviews = {}, threshold = 70, lang = "ru" }) {
  if (!bundle) return;
  const c = COPY[lang] || COPY.ru;
  const transactions = Array.isArray(bundle.transactions) ? bundle.transactions : [];
  const allCases = Array.isArray(bundle.cases) ? bundle.cases : [];
  const accounts = Array.isArray(bundle.accounts) ? bundle.accounts : [];
  const accMap = new Map(accounts.map((a) => [a.id, a]));

  const activeAlerts = transactions.filter((tx) => (Number(tx.risk_score) || 0) >= threshold);
  const activeCases = allCases.filter((item) => (Number(item.score) || 0) >= threshold);
  const reviewedCount = activeCases.filter((item) => {
    const st = reviews?.[item.id]?.status;
    return st === "flagged" || st === "cleared";
  }).length;
  const flaggedCount = activeCases.filter((item) => reviews?.[item.id]?.status === "flagged").length;
  const queueReduction =
    activeAlerts.length > 0
      ? Math.max(0, Math.round(((activeAlerts.length - activeCases.length) / activeAlerts.length) * 1000) / 10)
      : 0;

  // Группировка по типам схем
  const byType = new Map();
  for (const item of activeCases) {
    const key = item.type || "chain";
    if (!byType.has(key)) {
      byType.set(key, { type: key, label: localizeCaseTitle(item, lang).split("·")[0].trim(), cases: 0, tx: 0, maxRisk: 0, vol: 0 });
    }
    const row = byType.get(key);
    row.cases += 1;
    row.tx += Number(item.n_tx) || 0;
    row.maxRisk = Math.max(row.maxRisk, Number(item.score) || 0);
    row.vol += Number(item.total_out) || Number(item.total_in) || 0;
  }

  // Сортировка дел: сначала flagged, потом unreviewed, потом cleared; внутри по score ↓
  const sortedCases = [...activeCases].sort((a, b) => {
    const rank = (id) => {
      const st = reviews?.[id]?.status;
      if (st === "flagged") return 3;
      if (!st) return 2;
      return 1;
    };
    const rDiff = rank(b.id) - rank(a.id);
    if (rDiff !== 0) return rDiff;
    return (Number(b.score) || 0) - (Number(a.score) || 0);
  });

  const nowStr = new Date().toLocaleString(lang === "en" ? "en-US" : "ru-RU");
  const fileNameLabel = localizeFileName(bundle.file_name || "transactions.csv", lang);

  const schemeRowsHtml = Array.from(byType.values())
    .sort((a, b) => b.cases - a.cases)
    .map(
      (r) => `
      <tr>
        <td><strong>${esc(r.label)}</strong></td>
        <td class="num">${r.cases}</td>
        <td class="num">${r.tx}</td>
        <td class="num"><span class="badge high">${Math.round(r.maxRisk)}/100</span></td>
        <td class="num">${esc(formatAmount(r.vol))}</td>
      </tr>`
    )
    .join("");

  const casesHtml = sortedCases
    .map((item) => {
      const rev = reviews?.[item.id] || {};
      const st = rev.status || null;
      const stLabel = reviewStatusLabel(lang, st);
      const stClass = st === "flagged" ? "flagged" : st === "cleared" ? "cleared" : "pending";
      const participants = (item.accounts || [])
        .map((accId) => {
          const role = item.roles?.[accId] || accMap.get(accId)?.ui_role || "neutral";
          return `<span class="chip">${esc(accId)} · ${esc(roleLabelLocalized(lang, role))}</span>`;
        })
        .join(" ");
      const reasons = (item.top_reasons || [])
        .slice(0, 4)
        .map(
          (r) =>
            `<li>${esc(localizeReasonText(r, lang))} <strong>(+${Math.round(Number(r.points) || 0)})</strong></li>`
        )
        .join("");

      return `
      <article class="case-card">
        <div class="case-head">
          <div>
            <span class="mono case-id">${esc(item.id)}</span>
            <h3>${esc(localizeCaseTitle(item, lang))}</h3>
          </div>
          <div class="case-badges">
            <span class="badge ${esc(item.risk_level || "high")}">${Math.round(Number(item.score) || 0)} · ${esc(riskLabel(lang, item.risk_level || "high"))}</span>
            <span class="badge ${stClass}">${esc(stLabel)}</span>
          </div>
        </div>
        <div class="case-meta">
          <span>${esc(formatAmount(item.total_in))} → ${esc(formatAmount(item.total_out))}</span>
          <span>·</span>
          <span>${item.n_tx} ops</span>
          <span>·</span>
          <span>${esc(formatDurationLocalized(item.duration_min, lang))}</span>
          ${item.peak_tx_id ? `<span>· Peak: <span class="mono">${esc(item.peak_tx_id)}</span></span>` : ""}
        </div>
        <div class="block">
          <div class="block-label">${esc(c.participants)}</div>
          <div class="chips">${participants}</div>
        </div>
        ${
          reasons
            ? `<div class="block"><div class="block-label">${esc(c.factors)}</div><ul>${reasons}</ul></div>`
            : ""
        }
        <div class="note-box">
          <span class="block-label">${esc(c.note)}:</span>
          <span>${rev.note ? esc(rev.note) : `<em>${esc(c.noNote)}</em>`}</span>
        </div>
      </article>`;
    })
    .join("");

  const html = `<!doctype html>
<html lang="${esc(lang)}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${esc(c.title)}</title>
  <style>
    :root { --bg:#FBF9F5; --card:#FFFFFF; --ink:#1A1918; --muted:#57534E; --line:#E7E5E4; --red:#E5484D; --amber:#D97706; --green:#16A34A; }
    * { box-sizing:border-box; }
    body { margin:0; padding:24px; background:var(--bg); color:var(--ink); font:14px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Inter,sans-serif; }
    .wrap { max-width:960px; margin:0 auto; }
    .topbar { display:flex; flex-wrap:wrap; justify-content:space-between; align-items:flex-start; gap:16px; border-bottom:2px solid var(--ink); padding-bottom:16px; margin-bottom:20px; }
    h1 { margin:0; font-family:Georgia,serif; font-size:26px; letter-spacing:-0.02em; }
    .sub { margin:4px 0 0; color:var(--muted); font-size:13px; }
    .meta { font-size:12px; color:var(--muted); text-align:right; }
    .print-btn { margin-top:8px; padding:8px 14px; border-radius:8px; border:1px solid var(--ink); background:var(--ink); color:#fff; font-size:12px; font-weight:600; cursor:pointer; }
    .kpi-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(160px,1fr)); gap:12px; margin-bottom:24px; }
    .kpi { background:var(--card); border:1px solid var(--line); border-radius:10px; padding:12px 14px; }
    .kpi-label { font-size:11px; text-transform:uppercase; letter-spacing:0.04em; color:var(--muted); }
    .kpi-val { font-size:22px; font-weight:700; margin-top:4px; font-variant-numeric:tabular-nums; }
    .kpi-val.accent { color:var(--red); }
    h2 { font-family:Georgia,serif; font-size:18px; margin:24px 0 12px; }
    table { width:100%; border-collapse:collapse; background:var(--card); border:1px solid var(--line); border-radius:10px; overflow:hidden; font-size:13px; }
    th, td { padding:10px 12px; border-bottom:1px solid var(--line); text-align:left; }
    th { background:#F5F4F0; font-size:11px; text-transform:uppercase; color:var(--muted); }
    .num { text-align:right; font-variant-numeric:tabular-nums; }
    .mono { font-family:ui-monospace,SFMono-Regular,Menlo,monospace; }
    .case-card { background:var(--card); border:1px solid var(--line); border-left:4px solid var(--red); border-radius:10px; padding:14px 16px; margin-bottom:12px; break-inside:avoid; }
    .case-head { display:flex; flex-wrap:wrap; justify-content:space-between; align-items:flex-start; gap:8px; }
    .case-head h3 { margin:2px 0 0; font-size:15px; }
    .case-id { font-size:11px; color:var(--muted); }
    .case-badges { display:flex; gap:6px; flex-wrap:wrap; }
    .badge { display:inline-block; padding:2px 8px; border-radius:6px; font-size:11px; font-weight:600; font-variant-numeric:tabular-nums; }
    .badge.high, .badge.flagged { background:#FEE2E2; color:#B91C1C; }
    .badge.medium { background:#FEF3C7; color:#B45309; }
    .badge.low, .badge.cleared { background:#DCFCE7; color:#15803D; }
    .badge.pending { background:#F5F4F0; color:#57534E; }
    .case-meta { margin-top:6px; font-size:12px; color:var(--muted); display:flex; flex-wrap:wrap; gap:6px; font-variant-numeric:tabular-nums; }
    .block { margin-top:10px; }
    .block-label { font-size:11px; font-weight:600; text-transform:uppercase; color:var(--muted); margin-bottom:4px; }
    .chips { display:flex; flex-wrap:wrap; gap:6px; }
    .chip { font-size:11px; background:#F5F4F0; border:1px solid var(--line); border-radius:6px; padding:2px 7px; }
    ul { margin:4px 0 0; padding-left:18px; font-size:12.5px; }
    .note-box { margin-top:10px; padding:8px 10px; background:#FAF9F6; border:1px dashed var(--line); border-radius:8px; font-size:12.5px; }
    .ethics { margin-top:24px; padding:14px 16px; background:#FFFBEB; border:1px solid #FDE68A; border-radius:10px; font-size:12.5px; }
    @media print {
      body { background:#fff; padding:0; }
      .print-btn { display:none; }
      .case-card { box-shadow:none; }
    }
  </style>
</head>
<body>
  <div class="wrap">
    <header class="topbar">
      <div>
        <h1>${esc(c.title)}</h1>
        <p class="sub">${esc(c.subtitle)}</p>
      </div>
      <div class="meta">
        <div><strong>${esc(c.file)}:</strong> ${esc(fileNameLabel)}</div>
        <div><strong>${esc(c.threshold)}:</strong> ≥ ${threshold}/100</div>
        <div><strong>${esc(c.generated)}:</strong> ${esc(nowStr)}</div>
        <button class="print-btn" onclick="window.print()">${esc(c.printBtn)}</button>
      </div>
    </header>

    <section class="kpi-grid">
      <div class="kpi"><div class="kpi-label">${esc(c.kpiTx)}</div><div class="kpi-val">${transactions.length}</div></div>
      <div class="kpi"><div class="kpi-label">${esc(c.kpiAlerts)}</div><div class="kpi-val accent">${activeAlerts.length}</div></div>
      <div class="kpi"><div class="kpi-label">${esc(c.kpiCases)}</div><div class="kpi-val">${activeCases.length}</div></div>
      <div class="kpi"><div class="kpi-label">${esc(c.kpiReviewed)}</div><div class="kpi-val">${reviewedCount}/${activeCases.length} (${flaggedCount} ⚑)</div></div>
      <div class="kpi"><div class="kpi-label">${esc(c.kpiQueue)}</div><div class="kpi-val">−${queueReduction}%</div></div>
    </section>

    <h2>${esc(c.secSchemes)}</h2>
    <table>
      <thead>
        <tr>
          <th>${esc(c.colScheme)}</th>
          <th class="num">${esc(c.colCases)}</th>
          <th class="num">${esc(c.colTx)}</th>
          <th class="num">${esc(c.colMaxRisk)}</th>
          <th class="num">${esc(c.colVolume)}</th>
        </tr>
      </thead>
      <tbody>${schemeRowsHtml}</tbody>
    </table>

    <h2>${esc(c.secCases)} (${sortedCases.length})</h2>
    ${casesHtml}

    <section class="ethics">
      <strong>${esc(c.secEthics)}</strong>
      <ul>${c.ethicsItems.map((it) => `<li>${esc(it)}</li>`).join("")}</ul>
    </section>
  </div>
</body>
</html>`;

  const stamp = formatDateShort(new Date()).replace(/[^\d]/g, "-");
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `TRACE-L2-Dossier-${stamp}.html`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

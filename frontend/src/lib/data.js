import {
  formatDurationLocalized,
  localizeCaseTitle,
  localizeReasonText,
  riskLabel,
  roleLabelLocalized,
} from "./i18n";

const DEMO_TIMEOUT_MS = 2500;
const MAX_EGO_NODES_PER_RING = 20;
const REVIEW_STORAGE_PREFIX = "trace:review:";

const graphCache = new Map();

function scoreToLevel(score) {
  const n = Number(score) || 0;
  if (n >= 70) return "high";
  if (n >= 40) return "medium";
  return "low";
}

async function parseErrorResponse(res) {
  let payload;
  try {
    payload = await res.json();
  } catch {
    payload = null;
  }
  const err = payload && typeof payload === "object" && payload.error ? payload.error : payload;
  if (err && typeof err === "object") {
    return {
      code: err.code || `HTTP_${res.status}`,
      message: err.message || `Ошибка сервера (HTTP ${res.status})`,
      missing: Array.isArray(err.missing) ? err.missing : [],
      found: Array.isArray(err.found) ? err.found : [],
      row_errors: Array.isArray(err.row_errors) ? err.row_errors : [],
      status: res.status,
    };
  }
  return {
    code: `HTTP_${res.status}`,
    message: `Ошибка сервера (HTTP ${res.status})`,
    missing: [],
    found: [],
    row_errors: [],
    status: res.status,
  };
}

/**
 * Загружает демо-набор: сначала GET /api/demo (таймаут 2500 мс),
 * при сетевой ошибке, таймауте или 5xx — офлайн-фолбэк /demo_bundle.json.
 */
export async function loadDemo() {
  const controller = new AbortController();
  const timerId = setTimeout(() => controller.abort(), DEMO_TIMEOUT_MS);

  try {
    const res = await fetch("/api/demo", {
      method: "GET",
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    if (res.ok) {
      const data = await res.json();
      return { ...data, mode: "api" };
    }
    if (res.status < 500) {
      throw await parseErrorResponse(res);
    }
  } catch (err) {
    if (err && typeof err === "object" && err.status && err.status < 500) {
      throw err;
    }
  } finally {
    clearTimeout(timerId);
  }

  const fallbackRes = await fetch("/demo_bundle.json", {
    method: "GET",
    headers: { Accept: "application/json" },
  });
  if (!fallbackRes.ok) {
    throw {
      code: "OFFLINE_BUNDLE_MISSING",
      message: "Не удалось загрузить локальный демо-файл (/demo_bundle.json).",
      missing: [],
      found: [],
      row_errors: [],
      status: fallbackRes.status,
    };
  }
  const offlineData = await fallbackRes.json();
  return { ...offlineData, mode: "offline" };
}

const REQUIRED_CSV_COLUMNS = [
  "transaction_id",
  "timestamp",
  "sender_account",
  "receiver_account",
  "amount",
  "channel",
  "city",
  "sender_account_age_days",
];

const HEADER_ALIASES = {
  tx_id: "transaction_id",
  id: "transaction_id",
  txid: "transaction_id",
  date: "timestamp",
  ts: "timestamp",
  datetime: "timestamp",
  time: "timestamp",
  from: "sender_account",
  sender: "sender_account",
  from_account: "sender_account",
  to: "receiver_account",
  receiver: "receiver_account",
  to_account: "receiver_account",
  sum: "amount",
  value: "amount",
  amount_kzt: "amount",
  type: "channel",
  payment_channel: "channel",
  location: "city",
  town: "city",
  age_days: "sender_account_age_days",
  age: "sender_account_age_days",
  account_age_days: "sender_account_age_days",
  sender_age_days: "sender_account_age_days",
};

function splitCsvLine(line, delimiter) {
  const out = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      out.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

function escapeCsvCell(value) {
  const str = String(value ?? "");
  if (/[",\r\n]/.test(str)) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

/**
 * Локальная предварительная валидация загружаемого CSV-файла.
 * При некритичных отклонениях (BOM, разделитель ;/\t, регистр/алиасы заголовков)
 * формирует готовый repairedFile для загрузки в 1 клик.
 */
export async function validateAndInspectCsvFile(file, lang = "ru") {
  const isEn = lang === "en";
  const isKz = lang === "kz";
  const msg = (ru, kz, en) => (isEn ? en : isKz ? kz : ru);

  if (!file || file.size === 0) {
    throw {
      code: "CSV_EMPTY",
      message: msg("Файл пустой (0 байт).", "Файл бос (0 байт).", "The uploaded file is empty (0 bytes)."),
      hint: msg(
        "Выберите непустой CSV-файл с транзакциями или откройте встроенный демо-набор.",
        "Транзакциялары бар бос емес CSV файлын таңдаңыз немесе демо-жиынтықты ашыңыз.",
        "Choose a non-empty transactions CSV file or open the built-in demo dataset."
      ),
      missing: [],
      found: [],
      row_errors: [],
    };
  }

  const name = String(file.name || "");
  if (name && !/\.(csv|txt)$/i.test(name)) {
    throw {
      code: "CSV_BAD_EXT",
      message: msg(
        `Неподдерживаемый формат файла «${name}». Ожидается CSV.`,
        `«${name}» форматына қолдау жоқ. CSV файлы қажет.`,
        `Unsupported file format "${name}". Expected a CSV file.`
      ),
      hint: msg(
        "Сохраните таблицу из Excel/Numbers как «CSV UTF-8 (разделители — запятые)».",
        "Кестені Excel/Numbers ішінен «CSV UTF-8» форматында сақтаңыз.",
        "Export your spreadsheet from Excel/Numbers as CSV UTF-8."
      ),
      missing: [],
      found: [],
      row_errors: [],
    };
  }

  if (file.size > 15 * 1024 * 1024) {
    throw {
      code: "CSV_TOO_LARGE",
      message: msg(
        "Файл превышает лимит 15 МБ.",
        "Файл 15 МБ шегінен асады.",
        "File exceeds the 15 MB size limit."
      ),
      hint: msg(
        "Выгрузите более короткий период (например, за 7–30 дней).",
        "Қысқа кезеңді (мысалы, 7–30 күн) жүктеп көріңіз.",
        "Export a shorter time window (e.g. 7–30 days)."
      ),
      missing: [],
      found: [],
      row_errors: [],
    };
  }

  const rawText = await file.text();
  if (rawText.includes("\u0000")) {
    throw {
      code: "CSV_BINARY",
      message: msg(
        "Файл похож на бинарный документ, а не на текстовый CSV.",
        "Файл мәтіндік CSV емес, бинарлық құжатқа ұқсайды.",
        "File appears to be binary rather than plain-text CSV."
      ),
      hint: msg(
        "Экспортируйте данные в текстовый CSV (UTF-8) и повторите загрузку.",
        "Деректерді мәтіндік CSV (UTF-8) форматына экспорттап, қайта жүктеңіз.",
        "Export the data as plain-text UTF-8 CSV and try again."
      ),
      missing: [],
      found: [],
      row_errors: [],
    };
  }

  const hasBom = rawText.startsWith("\uFEFF");
  const text = hasBom ? rawText.slice(1) : rawText;
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);

  if (lines.length < 2) {
    throw {
      code: "CSV_NO_ROWS",
      message: msg(
        "В файле нет строк с транзакциями (нужен заголовок и хотя бы 1 операция).",
        "Файлда транзакция жолдары жоқ (тақырып және кемінде 1 операция қажет).",
        "No transaction rows found (expected a header row and at least 1 transaction)."
      ),
      hint: msg(
        "Проверьте выгрузку — сейчас в файле меньше 2 непустых строк.",
        "Жүктемені тексеріңіз — файлда 2-ден аз бос емес жол бар.",
        "Check your export — fewer than 2 non-empty lines were detected."
      ),
      missing: [],
      found: [],
      row_errors: [],
    };
  }

  const headerLine = lines[0];
  const commaCnt = (headerLine.match(/,/g) || []).length;
  const semiCnt = (headerLine.match(/;/g) || []).length;
  const tabCnt = (headerLine.match(/\t/g) || []).length;
  let delimiter = ",";
  if (semiCnt > commaCnt && semiCnt >= tabCnt) delimiter = ";";
  else if (tabCnt > commaCnt && tabCnt > semiCnt) delimiter = "\t";

  const rawHeaders = splitCsvLine(headerLine, delimiter).map((h) => h.trim());
  let headerChanged = false;
  const normalizedHeaders = rawHeaders.map((h) => {
    const low = h.toLowerCase().replace(/\s+/g, "_");
    const mapped = HEADER_ALIASES[low] || low;
    if (mapped !== h) headerChanged = true;
    return mapped;
  });

  const headerSet = new Set(normalizedHeaders);
  const missing = REQUIRED_CSV_COLUMNS.filter((col) => !headerSet.has(col));

  if (missing.length > 0) {
    throw {
      code: "CSV_MISSING_COLUMNS",
      message: msg(
        "В CSV не хватает обязательных колонок для анализа.",
        "Талдау үшін CSV файлында міндетті бағандар жетіспейді.",
        "Required columns are missing from the CSV header."
      ),
      hint: msg(
        "Проверьте названия 8 обязательных колонок или скачайте пример CSV.",
        "8 міндетті бағанның атауын тексеріңіз немесе CSV үлгісін жүктеңіз.",
        "Check the 8 required column names or download the sample CSV."
      ),
      missing,
      found: rawHeaders,
      row_errors: [],
    };
  }

  const senderIdx = normalizedHeaders.indexOf("sender_account");
  const receiverIdx = normalizedHeaders.indexOf("receiver_account");
  const amountIdx = normalizedHeaders.indexOf("amount");
  const rowErrors = [];
  const inspectLimit = Math.min(lines.length, 26);
  for (let i = 1; i < inspectLimit; i++) {
    const cols = splitCsvLine(lines[i], delimiter);
    const senderVal = (cols[senderIdx] || "").trim();
    const receiverVal = (cols[receiverIdx] || "").trim();
    const rawAmount = (cols[amountIdx] || "").trim().replace(/\s+/g, "").replace(",", ".");
    const numAmount = Number(rawAmount);
    if (!senderVal || !receiverVal) {
      rowErrors.push({
        row: i + 1,
        column: !senderVal ? "sender_account" : "receiver_account",
        message: msg("пустой идентификатор счёта", "бос шот идентификаторы", "empty account ID"),
      });
    } else if (!Number.isFinite(numAmount) || numAmount < 0) {
      rowErrors.push({
        row: i + 1,
        column: "amount",
        message: msg(`некорректная сумма «${cols[amountIdx] || ""}»`, `қате сома «${cols[amountIdx] || ""}»`, `invalid amount "${cols[amountIdx] || ""}"`),
      });
    }
  }

  if (rowErrors.length >= Math.min(5, inspectLimit - 1)) {
    throw {
      code: "CSV_BAD_ROWS",
      message: msg(
        "Обнаружены повреждённые строки (пустые счета или некорректные суммы).",
        "Бүлінген жолдар анықталды (бос шоттар немесе қате сомалар).",
        "Corrupted rows detected (missing account IDs or invalid numeric amounts)."
      ),
      hint: msg(
        "Убедитесь, что в колонке amount указаны числа, а sender_account и receiver_account заполнены.",
        "amount бағанында сандар, ал sender_account пен receiver_account толтырылғанын тексеріңіз.",
        "Ensure amount contains valid numbers and sender_account / receiver_account are populated."
      ),
      missing: [],
      found: rawHeaders,
      row_errors: rowErrors,
    };
  }

  if (delimiter !== "," || hasBom || headerChanged) {
    const repairedLines = [normalizedHeaders.map(escapeCsvCell).join(",")];
    for (let i = 1; i < lines.length; i++) {
      const cols = splitCsvLine(lines[i], delimiter).map((c) => c.trim());
      repairedLines.push(cols.map(escapeCsvCell).join(","));
    }
    const repairedCsv = `${repairedLines.join("\r\n")}\r\n`;
    const repairedName = name ? name.replace(/\.[^.]+$/, "_fixed.csv") : "transactions_fixed.csv";
    const repairedFile = new File([repairedCsv], repairedName, { type: "text/csv;charset=utf-8" });

    const reasons = [];
    if (delimiter === ";") reasons.push(msg("разделитель «;»", "«;» бөлгіші", "semicolon delimiter"));
    if (delimiter === "\t") reasons.push(msg("разделитель TAB", "TAB бөлгіші", "tab delimiter"));
    if (hasBom) reasons.push("UTF-8 BOM");
    if (headerChanged) reasons.push(msg("нестандартные имена колонок", "стандартты емес баған атаулары", "non-standard header names"));

    throw {
      code: "CSV_NEEDS_REPAIR",
      message: msg(
        `Файл можно автоматически исправить (${reasons.join(", ")}).`,
        `Файлды автоматты түрде түзетуге болады (${reasons.join(", ")}).`,
        `File can be auto-repaired (${reasons.join(", ")}).`
      ),
      hint: msg(
        "Нажмите «Исправить и загрузить» — TRACE нормализует заголовки и разделитель в UTF-8 CSV.",
        "«Түзетіп жүктеу» батырмасын басыңыз — TRACE бағандар мен бөлгішті UTF-8 CSV форматына келтіреді.",
        "Click \"Fix & upload\" — TRACE will normalize headers and delimiter to standard UTF-8 CSV."
      ),
      missing: [],
      found: rawHeaders,
      row_errors: [],
      repairedFile,
    };
  }
}

/**
 * Загружает пользовательский CSV через POST /api/upload.
 * При HTTP 4xx/5xx бросает структурированный объект ошибки.
 * В офлайн-режиме (нет сети) бросает { code: "OFFLINE", message: ... }.
 */
export async function uploadCsv(file) {
  const formData = new FormData();
  formData.append("file", file);

  let res;
  try {
    res = await fetch("/api/upload", {
      method: "POST",
      body: formData,
    });
  } catch {
    throw {
      code: "OFFLINE",
      message: "Для загрузки нового CSV нужен запущенный backend (см. README)",
      missing: [],
      found: [],
      row_errors: [],
    };
  }

  if (!res.ok) {
    throw await parseErrorResponse(res);
  }

  const data = await res.json();
  return { ...data, mode: "api" };
}

function clampCoord(v) {
  return Math.round(Math.min(0.92, Math.max(0.08, v)) * 10000) / 10000;
}

function buildOfflineEgoGraph(account, depth, bundle) {
  const clampedDepth = depth === 2 ? 2 : 1;
  const transactions = Array.isArray(bundle?.transactions) ? bundle.transactions : [];
  const accountsList = Array.isArray(bundle?.accounts) ? bundle.accounts : [];

  const accountMap = new Map();
  for (const acc of accountsList) {
    if (acc && acc.id) accountMap.set(acc.id, acc);
  }

  const getAccInfo = (id) => {
    const acc = accountMap.get(id);
    const riskScore = acc?.risk_score ?? 0;
    return {
      id,
      role: acc?.ui_role || "neutral",
      risk_score: riskScore,
      risk_level: acc?.risk_level || scoreToLevel(riskScore),
      age_days: acc?.age_days ?? null,
      short_history: Boolean(acc?.short_history),
    };
  };

  // Кольцо 1: непосредственные соседи фокуса
  const ring1Volume = new Map();
  for (const tx of transactions) {
    if (tx.sender === account && tx.receiver && tx.receiver !== account) {
      ring1Volume.set(tx.receiver, (ring1Volume.get(tx.receiver) || 0) + (Number(tx.amount) || 0));
    } else if (tx.receiver === account && tx.sender && tx.sender !== account) {
      ring1Volume.set(tx.sender, (ring1Volume.get(tx.sender) || 0) + (Number(tx.amount) || 0));
    }
  }

  const sortByRiskThenVolume = (volumeMap) =>
    Array.from(volumeMap.keys()).sort((a, b) => {
      const riskDiff = (accountMap.get(b)?.risk_score ?? 0) - (accountMap.get(a)?.risk_score ?? 0);
      if (riskDiff !== 0) return riskDiff;
      const volDiff = (volumeMap.get(b) || 0) - (volumeMap.get(a) || 0);
      if (volDiff !== 0) return volDiff;
      return a.localeCompare(b);
    });

  const ring1All = sortByRiskThenVolume(ring1Volume);
  const ring1Kept = ring1All.slice(0, MAX_EGO_NODES_PER_RING);
  const hiddenRing1 = Math.max(0, ring1All.length - ring1Kept.length);
  const ring1Set = new Set(ring1Kept);

  // Кольцо 2: соседи узлов кольца 1
  let ring2Kept = [];
  let hiddenRing2 = 0;
  if (clampedDepth === 2 && ring1Kept.length > 0) {
    const ring2Volume = new Map();
    const reachable = new Set();
    for (const { sender, receiver } of transactions) {
      if (ring1Volume.has(sender) && receiver !== account && !ring1Volume.has(receiver)) reachable.add(receiver);
      if (ring1Volume.has(receiver) && sender !== account && !ring1Volume.has(sender)) reachable.add(sender);
    }
    for (const tx of transactions) {
      const sIn1 = ring1Set.has(tx.sender);
      const rIn1 = ring1Set.has(tx.receiver);
      if (sIn1 && reachable.has(tx.receiver)) {
        ring2Volume.set(tx.receiver, (ring2Volume.get(tx.receiver) || 0) + (Number(tx.amount) || 0));
      } else if (rIn1 && reachable.has(tx.sender)) {
        ring2Volume.set(tx.sender, (ring2Volume.get(tx.sender) || 0) + (Number(tx.amount) || 0));
      }
    }
    const ring2All = sortByRiskThenVolume(ring2Volume);
    ring2Kept = ring2All.slice(0, MAX_EGO_NODES_PER_RING);
    hiddenRing2 = Math.max(0, reachable.size - ring2Kept.length);
  }

  const keptIds = new Set([account, ...ring1Kept, ...ring2Kept]);

  // Круговая раскладка x, y ∈ [0.08..0.92]
  const nodes = [{ ...getAccInfo(account), x: 0.5, y: 0.5 }];

  const hasRing2 = ring2Kept.length > 0;
  const r1 = hasRing2 ? 0.23 : 0.36;
  const r2 = 0.41;

  ring1Kept.forEach((id, idx) => {
    const angle = -Math.PI / 2 + (2 * Math.PI * idx) / ring1Kept.length;
    nodes.push({
      ...getAccInfo(id),
      x: clampCoord(0.5 + r1 * Math.cos(angle)),
      y: clampCoord(0.5 + r1 * Math.sin(angle)),
    });
  });

  ring2Kept.forEach((id, idx) => {
    const offset = ring2Kept.length > 0 ? Math.PI / ring2Kept.length : 0;
    const angle = -Math.PI / 2 + offset + (2 * Math.PI * idx) / ring2Kept.length;
    nodes.push({
      ...getAccInfo(id),
      x: clampCoord(0.5 + r2 * Math.cos(angle)),
      y: clampCoord(0.5 + r2 * Math.sin(angle)),
    });
  });

  // Агрегация направленных рёбер между видимыми узлами
  const edgeGroups = new Map();
  for (const tx of transactions) {
    if (!keptIds.has(tx.sender) || !keptIds.has(tx.receiver)) continue;
    const key = JSON.stringify([tx.sender, tx.receiver]);
    if (!edgeGroups.has(key)) {
      edgeGroups.set(key, []);
    }
    edgeGroups.get(key).push(tx);
  }

  const edges = [];
  for (const [key, txs] of edgeGroups.entries()) {
    const sorted = [...txs].sort((a, b) => String(a.ts || "").localeCompare(String(b.ts || "")));
    let totalAmount = 0;
    let maxRisk = 0;
    let dominantChannel = sorted[0]?.channel || "";
    const txIds = [];

    for (const tx of sorted) {
      txIds.push(tx.id);
      totalAmount += Number(tx.amount) || 0;
      const score = Number(tx.risk_score) || 0;
      if (score >= maxRisk) {
        maxRisk = score;
        dominantChannel = tx.channel || dominantChannel;
      }
    }

    edges.push({
      id: key,
      source: sorted[0].sender,
      target: sorted[0].receiver,
      tx_ids: txIds,
      count: sorted.length,
      amount: Number(totalAmount.toFixed(2)),
      ts: sorted[0].ts || "",
      channel: dominantChannel,
      risk_score: maxRisk,
      risk_level: scoreToLevel(maxRisk),
      step: null,
      delta_min: null,
      pass_pct: null,
    });
  }

  return {
    kind: "account",
    case_id: null,
    focus: account,
    layout: "ego",
    depth: clampedDepth,
    nodes,
    edges,
    steps: [],
    hidden_nodes: hiddenRing1 + hiddenRing2,
  };
}

/**
 * Получает граф дела или ego-граф счёта.
 * В режиме "api" кеширует ответы в Map; в режиме "offline" использует bundle.graphs или строит ego-граф на клиенте.
 */
export async function fetchGraph({ datasetId, caseId, account, depth = 1, bundle } = {}) {
  const dsId = datasetId ?? bundle?.dataset_id ?? "";
  const isOffline = bundle?.mode === "offline";
  const cacheKey = `${dsId}|${caseId || ""}|${account || ""}|${depth}`;

  if (caseId && bundle?.graphs?.[caseId]) return bundle.graphs[caseId];
  if (graphCache.size > 100) graphCache.clear();
  if (graphCache.has(cacheKey)) {
    return graphCache.get(cacheKey);
  }

  if (isOffline) {
    let graph = null;
    if (caseId) {
      graph = bundle?.graphs?.[caseId] ?? null;
    } else if (account) {
      graph = buildOfflineEgoGraph(account, depth, bundle);
    }
    if (graph) {
      graphCache.set(cacheKey, graph);
    }
    return graph;
  }

  const params = new URLSearchParams();
  if (dsId) params.set("dataset_id", dsId);
  if (caseId) {
    params.set("case_id", caseId);
  } else if (account) {
    params.set("account", account);
    params.set("depth", String(depth));
  }

  let res;
  try {
    res = await fetch(`/api/graph?${params.toString()}`, {
      method: "GET",
      headers: { Accept: "application/json" },
    });
  } catch {
    if (bundle) {
      const fallback = caseId
        ? bundle.graphs?.[caseId] ?? null
        : account
          ? buildOfflineEgoGraph(account, depth, bundle)
          : null;
      if (fallback) {
        graphCache.set(cacheKey, fallback);
        return fallback;
      }
    }
    throw {
      code: "OFFLINE",
      message: "Не удалось получить граф: сервер недоступен.",
      missing: [],
      found: [],
      row_errors: [],
    };
  }

  if (!res.ok) {
    if (bundle && account && (res.status >= 500 || res.status === 404)) return buildOfflineEgoGraph(account, depth, bundle);
    throw await parseErrorResponse(res);
  }

  const data = await res.json();
  graphCache.set(cacheKey, data);
  return data;
}

function buildTemplateExplain({ caseId, account, bundle, lang = "ru" }) {
  const isEn = lang === "en";
  const isKz = lang === "kz";

  const baseUnknowns = isEn
    ? [
        "Payment purpose and economic rationale behind these transfers are not present in the export.",
        "KYC records and any family, personal, or contractual ties between account holders are unknown.",
        "Account history outside the analyzed period is not included in the dataset.",
        "Device fingerprints, IP addresses, and session geolocation are unavailable.",
      ]
    : isKz
      ? [
          "Төлемдердің мақсаты мен экономикалық негізі жүктелген файлда жоқ.",
          "KYC деректері және шот иелері арасындағы туыстық немесе шарттық байланыстар жүйеге белгісіз.",
          "Қарастырылып отырған кезеңнен тыс операциялар тарихы деректерде жоқ.",
          "Құрылғылар, IP-мекенжайлар және сессия геопозициясы жинаққа кірмейді.",
        ]
      : [
          "Назначение платежей и экономическое основание переводов отсутствуют в выгрузке.",
          "Данные KYC, родственные или договорные связи между владельцами счетов системе неизвестны.",
          "История операций счетов за пределами рассматриваемого периода не представлена.",
          "Сведения об устройствах, IP-адресах и геопозиции сессий не входят в набор данных.",
        ];

  if (caseId) {
    const c = (bundle?.cases || []).find((item) => item.id === caseId);
    if (c) {
      const titleLoc = localizeCaseTitle(c, lang);
      const durLoc = formatDurationLocalized(c.duration_min, lang);
      const anonAccs = (c.accounts || []).map((_, i) => `A${i + 1}`).join(", ");
      const facts = isEn
        ? [
            `Detected ${c.n_tx} linked transactions with ${formatAmount(c.total_in)} inflow and ${formatAmount(c.total_out)} outflow (${formatPercent(c.retention_pct)} pass-through).`,
            `Total episode duration is ${durLoc}; ${c.accounts?.length || 0} anonymized accounts involved (${anonAccs}).`,
            ...(c.top_reasons || []).slice(0, 3).map((r) => `${localizeReasonText(r, lang)} (+${r.points} pts).`),
          ]
        : isKz
          ? [
              `Кіріс сомасы ${formatAmount(c.total_in)} және шығыс сомасы ${formatAmount(c.total_out)} болатын ${c.n_tx} байланысты операция тіркелді (беру үлесі ${formatPercent(c.retention_pct)}).`,
              `Эпизодтың жалпы ұзақтығы — ${durLoc}; ${c.accounts?.length || 0} шот қатысқан (${anonAccs}).`,
              ...(c.top_reasons || []).slice(0, 3).map((r) => `${localizeReasonText(r, lang)} (+${r.points} ұп.).`),
            ]
          : [
              `Зафиксировано ${c.n_tx} связанных операций на входящую сумму ${formatAmount(c.total_in)} и исходящую ${formatAmount(c.total_out)} (доля передачи ${formatPercent(c.retention_pct)}).`,
              `Общая длительность эпизода составляет ${durLoc}; задействовано ${c.accounts?.length || 0} счетов (${anonAccs}).`,
              ...(c.top_reasons || []).slice(0, 3).map((r) => `${r.text} (+${r.points} баллов).`),
            ];

      const sentFeatures = isEn
        ? [
            { key: "Pattern type", value: titleLoc },
            { key: "Transactions", value: String(c.n_tx) },
            { key: "Inflow", value: formatAmount(c.total_in) },
            { key: "Outflow", value: formatAmount(c.total_out) },
            { key: "Pass-through", value: formatPercent(c.retention_pct) },
            { key: "Duration", value: durLoc },
            { key: "Participants (anonymized)", value: anonAccs },
          ]
        : isKz
          ? [
              { key: "Схема түрі", value: titleLoc },
              { key: "Операциялар саны", value: String(c.n_tx) },
              { key: "Кіріс сомасы", value: formatAmount(c.total_in) },
              { key: "Шығыс сомасы", value: formatAmount(c.total_out) },
              { key: "Беру үлесі", value: formatPercent(c.retention_pct) },
              { key: "Ұзақтығы", value: durLoc },
              { key: "Қатысушылар (иесіздендірілген)", value: anonAccs },
            ]
          : [
              { key: "Тип схемы", value: titleLoc },
              { key: "Число операций", value: String(c.n_tx) },
              { key: "Входящая сумма", value: formatAmount(c.total_in) },
              { key: "Исходящая сумма", value: formatAmount(c.total_out) },
              { key: "Доля передачи", value: formatPercent(c.retention_pct) },
              { key: "Длительность", value: durLoc },
              { key: "Участники (обезличено)", value: anonAccs },
            ];

      return {
        source: "template",
        draft: {
          summary: isEn
            ? `Indicators of pattern "${titleLoc}" detected with risk score ${c.score}/100. Priority L1 analyst review recommended.`
            : isKz
              ? `«${titleLoc}» схемасының белгілері анықталды (тәуекел бағасы ${c.score}/100). L1-аналитиктің басым тексеруі қажет.`
              : `Обнаружены признаки схемы «${titleLoc}» с оценкой риска ${c.score}/100. Требуется проверка аналитиком L1.`,
          facts,
          unknowns: baseUnknowns,
          next_steps: isEn
            ? [
                "Request KYC profiles and counterparty history for the collection/cash-out nodes.",
                "Verify payment purpose and check for any client disputes from the originating payer account.",
                "Cross-check devices, IP addresses, and confirmation channels for the episode window.",
              ]
            : isKz
              ? [
                  "Негізгі түйіндер (жинақтау/шығару нүктелері) бойынша KYC және контрагенттер тарихын сұрату.",
                  "Төлем мақсатын және бастапқы жіберуші шоттардан шағымдар бар-жоғын тексеру.",
                  "Эпизод кезеңіндегі құрылғыларды, IP-мекенжайларды және растау арналарын салыстыру.",
                ]
              : [
                  "Запросить у смежного подразделения данные KYC и историю контрагентов по ключевым узлам схемы.",
                  "Проверить назначение платежей и наличие возможных обращений от счетов-отправителей.",
                  "Сопоставить устройства, IP-адреса и каналы подтверждения операций за период эпизода.",
                ],
        },
        sent_features: sentFeatures,
      };
    }
  }

  if (account) {
    const acc = (bundle?.accounts || []).find((item) => item.id === account);
    const roleLoc = roleLabelLocalized(lang, acc?.ui_role);
    const levelLoc = riskLabel(lang, acc?.risk_level);
    const facts = acc
      ? isEn
        ? [
            `Account risk score: ${acc.risk_score}/100 (${levelLoc}), observed role: ${roleLoc}.`,
            `Inflows: ${acc.in_tx} tx totaling ${formatAmount(acc.in_sum)}; outflows: ${acc.out_tx} tx totaling ${formatAmount(acc.out_sum)}.`,
            ...(acc.reasons || []).slice(0, 2).map((r) => `${localizeReasonText(r, lang)} (+${r.points} pts).`),
          ]
        : isKz
          ? [
              `Шоттың тәуекел бағасы: ${acc.risk_score}/100 (${levelLoc}), байқалған рөлі: ${roleLoc}.`,
              `Кіріс: ${acc.in_tx} оп. (${formatAmount(acc.in_sum)}); шығыс: ${acc.out_tx} оп. (${formatAmount(acc.out_sum)}).`,
              ...(acc.reasons || []).slice(0, 2).map((r) => `${localizeReasonText(r, lang)} (+${r.points} ұп.).`),
            ]
          : [
              `Оценка риска счёта: ${acc.risk_score}/100 (${levelLoc}), наблюдаемая роль: ${roleLoc}.`,
              `Входящие: ${acc.in_tx} оп. на ${formatAmount(acc.in_sum)}; исходящие: ${acc.out_tx} оп. на ${formatAmount(acc.out_sum)}.`,
              ...(acc.reasons || []).slice(0, 2).map((r) => `${r.text} (+${r.points} баллов).`),
            ]
      : [
          isEn
            ? "Activity on the selected account requires manual context review."
            : isKz
              ? "Таңдалған шот бойынша операцияларды қолмен тексеру қажет."
              : "Операции по выбранному счёту требуют ручного сопоставления с контекстом.",
        ];

    return {
      source: "template",
      draft: {
        summary: isEn
          ? `Draft activity overview generated (role: ${roleLoc}). Indicators are advisory and require analyst verification.`
          : isKz
            ? `Шот белсенділігі бойынша шолу жобасы жасалды (рөлі: ${roleLoc}). Белгілер индикативті сипатта, аналитик тексеруі қажет.`
            : `Сформирован черновик обзора активности счёта (роль: ${roleLoc}). Признаки носят индикативный характер и требуют проверки.`,
        facts,
        unknowns: baseUnknowns,
        next_steps: isEn
          ? [
              "Inspect linked transfers on the 1–2 hop account graph and check counterparty regularity.",
              "Review client KYC profile and compare volume against historical baseline.",
              "Verify the purpose and supporting documents for the largest transfers.",
            ]
          : isKz
            ? [
                "1–2 қадамдық шот графындағы байланысты аударымдарды және контрагенттердің тұрақтылығын тексеру.",
                "Клиенттің KYC профилін қарап, айналымды бұрынғы кезеңдермен салыстыру.",
                "Ең ірі операциялардың мақсаты мен растайтын құжаттарын нақтылау.",
              ]
            : [
                "Изучить связанные переводы на графе счёта (1–2 шага) и оценить регулярность контрагентов.",
                "Проверить профиль клиента (KYC) и сопоставить обороты с типичной активностью за прошлые периоды.",
                "Уточнить назначение наиболее крупных операций и наличие подтверждающих документов.",
              ],
      },
      sent_features: [
        { key: isEn ? "Account (anonymized)" : isKz ? "Шот (иесіздендірілген)" : "Счёт (обезличено)", value: "A1" },
        { key: isEn ? "Role" : isKz ? "Рөлі" : "Роль", value: roleLoc },
        { key: isEn ? "Risk" : isKz ? "Тәуекел" : "Риск", value: `${acc?.risk_score ?? 0}/100` },
        { key: isEn ? "In / Out" : isKz ? "Кір / Шығ" : "Входящие / исходящие", value: `${acc?.in_tx ?? 0} / ${acc?.out_tx ?? 0}` },
      ],
    };
  }

  return {
    source: "template",
    draft: {
      summary: isEn
        ? "Base L1 analyst draft generated. Additional context review is required."
        : isKz
          ? "L1-аналитик үшін базалық жоба жасалды. Қосымша контекст тексеруі қажет."
          : "Сформирован базовый черновик справки для аналитика L1. Требуется дополнительная проверка контекста.",
      facts: [
        isEn
          ? "Detailed indicators are available in the case card and transactions table."
          : isKz
            ? "Толық белгілер іс карточкасында және операциялар кестесінде қолжетімді."
            : "Подробные признаки объекта доступны в карточке дела и таблице операций.",
      ],
      unknowns: baseUnknowns,
      next_steps: isEn
        ? ["Review transaction details and participant roles.", "Request KYC data and extended account history."]
        : isKz
          ? ["Операция мәліметтері мен қатысушылар рөлдерін тексеру.", "KYC деректері мен кеңейтілген тарихты сұрату."]
          : ["Проверить детали операций и роли участников в схеме.", "Запросить дополнительные данные KYC и историю за смежные периоды."],
    },
    sent_features: [],
  };
}

/**
 * Получает черновик справки (POST /api/explain в API-режиме,
 * в офлайн-режиме — bundle.drafts[caseId] для RU или локализованный шаблонный черновик).
 */
export async function fetchExplain({ datasetId, caseId, account, bundle, lang = "ru" } = {}) {
  const dsId = datasetId ?? bundle?.dataset_id ?? "";
  const isOffline = bundle?.mode === "offline";

  if (isOffline) {
    if (lang === "ru" && caseId && bundle?.drafts?.[caseId]) {
      return bundle.drafts[caseId];
    }
    return buildTemplateExplain({ caseId, account, bundle, lang });
  }

  const body = caseId
    ? { dataset_id: dsId, case_id: caseId, lang }
    : { dataset_id: dsId, account, lang };

  let res;
  try {
    res = await fetch("/api/explain", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(body),
    });
  } catch {
    if (lang === "ru" && caseId && bundle?.drafts?.[caseId]) {
      return bundle.drafts[caseId];
    }
    return buildTemplateExplain({ caseId, account, bundle, lang });
  }

  if (res.status >= 500 || (res.status === 404 && bundle)) {
    if (lang === "ru" && caseId && bundle?.drafts?.[caseId]) {
      return bundle.drafts[caseId];
    }
    return buildTemplateExplain({ caseId, account, bundle, lang });
  }
  if (!res.ok) {
    throw await parseErrorResponse(res);
  }

  return res.json();
}

function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function buildResultsCsvBlob(bundle) {
  const rows = ["transaction_id,risk_score"];
  const transactions = Array.isArray(bundle?.transactions) ? bundle.transactions : [];
  for (const tx of transactions) {
    const id = /[,"\r\n]/.test(tx.id) ? '"' + tx.id.replaceAll('"', '""') + '"' : tx.id;
    rows.push(`${id},${tx.risk_score}`);
  }
  return new Blob([`${rows.join("\r\n")}\r\n`], { type: "text/csv;charset=utf-8" });
}

/**
 * Скачивает results.csv: в режиме "api" через GET /api/results.csv?dataset_id=...,
 * в режиме "offline" формирует CSV на клиенте строго в порядке bundle.transactions.
 */
export async function downloadResultsCsv(bundle) {
  if (!bundle) return;

  if (bundle.mode !== "offline" && bundle.dataset_id) {
    try {
      const res = await fetch(
        `/api/results.csv?dataset_id=${encodeURIComponent(bundle.dataset_id)}`,
        { method: "GET" }
      );
      if (res.ok) {
        const blob = await res.blob();
        triggerBlobDownload(blob, "results.csv");
        return;
      }
      if (res.status < 500 && res.status !== 404) {
        throw await parseErrorResponse(res);
      }
    } catch (err) {
      if (err && typeof err === "object" && err.status && err.status < 500) {
        throw err;
      }
    }
  }

  const blob = buildResultsCsvBlob(bundle);
  triggerBlobDownload(blob, "results.csv");
}

// === Ревью аналитика в localStorage ===

export function loadReviews(datasetId) {
  if (!datasetId) return {};
  try {
    const raw = window.localStorage.getItem(`${REVIEW_STORAGE_PREFIX}${datasetId}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

export function saveReview(datasetId, targetId, { status, note = "" } = {}) {
  if (!datasetId || !targetId) return {};
  const reviews = loadReviews(datasetId);
  const cleanNote = typeof note === "string" ? note : "";

  if ((status === null || status === undefined) && !cleanNote) {
    delete reviews[targetId];
  } else {
    reviews[targetId] = {
      status: status ?? null,
      note: cleanNote,
      ts: new Date().toISOString(),
    };
  }

  try {
    window.localStorage.setItem(`${REVIEW_STORAGE_PREFIX}${datasetId}`, JSON.stringify(reviews));
  } catch {
    // Игнорируем ошибку квоты или недоступности localStorage
  }
  return reviews;
}

// === Форматтеры по §1.2 (ru-RU) ===

const intFormatter = new Intl.NumberFormat("ru-RU", {
  maximumFractionDigits: 0,
});

const oneDecimalFormatter = new Intl.NumberFormat("ru-RU", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

function normalizeSpaces(str) {
  return str.replace(/[\u00A0\u202F]/g, " ");
}

export function formatAmount(n) {
  const num = Number(n);
  if (!Number.isFinite(num)) return "0 ₸";
  return `${normalizeSpaces(intFormatter.format(Math.round(num)))} ₸`;
}

export function formatCompactAmount(n, lang = "ru") {
  const num = Number(n);
  if (!Number.isFinite(num)) return "0 ₸";
  if (Math.abs(num) >= 1_000_000) {
    const millions = num / 1_000_000;
    if (lang === "en") return `${millions.toFixed(1)}M ₸`;
    return `${normalizeSpaces(oneDecimalFormatter.format(millions))} млн ₸`;
  }
  return formatAmount(num);
}

export function formatDuration(min, lang = "ru") {
  const num = Number(min);
  if (min === null || min === undefined || !Number.isFinite(num)) return "—";
  if (Math.abs(num) >= 60) {
    const hours = num / 60;
    return `${hours.toLocaleString(lang === "en" ? "en-US" : "ru-RU", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} ${{ru:"ч", kz:"сағ", en:"h"}[lang]}`;
  }
  return `+${Math.round(num)} ${{ru:"мин", kz:"мин", en:"min"}[lang]}`;
}

export function formatPercent(p) {
  const num = Number(p);
  if (p === null || p === undefined || !Number.isFinite(num)) return "0%";
  return `${Math.round(num)}%`;
}

export function formatDateShort(isoOrTs) {
  if (!isoOrTs) return "—";
  const date = isoOrTs instanceof Date ? isoOrTs : new Date(isoOrTs);
  if (Number.isNaN(date.getTime())) return String(isoOrTs);
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const hh = String(date.getHours()).padStart(2, "0");
  const mi = String(date.getMinutes()).padStart(2, "0");
  return `${dd}.${mm} ${hh}:${mi}`;
}

export function riskLevelLabel(level) {
  const normalized = String(level || "").toLowerCase();
  if (normalized === "low") return "Низкий";
  if (normalized === "medium") return "Средний";
  if (normalized === "high") return "Высокий";
  return level || "—";
}

export function roleLabel(uiRole) {
  switch (uiRole) {
    case "victim":
      return "Возможный плательщик / вероятная жертва";
    case "transit":
      return "Транзитный посредник";
    case "sink":
      return "Точка сбора / вывода — приоритет проверки";
    case "neutral":
    default:
      return "Обычный счёт";
  }
}

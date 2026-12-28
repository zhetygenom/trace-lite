import { TransferCheck } from "./components/TransferCheck";
import { FalsePositiveGuard } from "./components/FalsePositiveGuard";
import { CryptoBridgeModal } from "./components/CryptoBridgeModal";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowRightLeft,
  Banknote,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Coins,
  CreditCard,
  Database,
  Download,
  FileText,
  Flag,
  Globe,
  Info,
  MoreVertical,
  Network,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Upload,
  User,
  Waypoints,
  X,
  Zap,
} from "lucide-react";
import { exportShiftDossierHtml } from "./lib/dossier";
import {
  downloadResultsCsv,
  fetchGraph,
  formatAmount,
  formatDateShort,
  loadDemo,
  loadReviews,
  saveReview,
  uploadCsv,
  validateAndInspectCsvFile,
} from "./lib/data";
import {
  formatCompactAmountLocalized,
  getInitialLang,
  LANGS,
  localizeCaseTitle,
  localizeFileName,
  localizeReasonText,
  riskLabel,
  roleLabelLocalized,
  saveLang,
  t,
} from "./lib/i18n";
import {
  Alert,
  AttachmentCard,
  KineticTraceLoader,
  Button,
  Card,
  DataTable,
  Dropzone,
  KazakhstanTravelMap,
  KpiCard,
  Modal,
  ShortHistoryBadge,
  Spinner,
  ThemeToggle,
} from "./components/ui";
import { GraphCanvas } from "./components/GraphCanvas";
import { CaseView } from "./components/CaseView";
import { HeroInteractiveBg } from "./components/HeroInteractiveBg";

const intFormatter = new Intl.NumberFormat("ru-RU", {
  maximumFractionDigits: 0,
});

function formatInt(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return "0";
  return intFormatter.format(Math.round(num)).replace(/[\u00A0\u202F]/g, " ");
}

function formatPoints(points) {
  const num = Number(points);
  if (!Number.isFinite(num)) return "0";
  const rounded = Math.round(num);
  if (rounded > 0) return `+${rounded}`;
  return String(rounded);
}

function formatPeriodDate(raw) {
  if (!raw) return "";
  const str = String(raw).trim();
  const match = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    return `${match[3]}.${match[2]}`;
  }
  const d = new Date(str);
  if (!Number.isNaN(d.getTime())) {
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    return `${dd}.${mm}`;
  }
  return str;
}

function formatPeriod(period) {
  if (!period) return "—";
  const from = formatPeriodDate(period.from);
  const to = formatPeriodDate(period.to);
  if (from && to) return `${from}–${to}`;
  return from || to || "—";
}

function cx(...parts) {
  return parts.filter(Boolean).join(" ");
}

function parseHash(hashStr) {
  const clean = String(hashStr || "").replace(/^#\/?/, "").trim();
  if (!clean) return { kind: "tab", tab: "cases" };

  let parts;
  try {
    parts = clean.split("/").map(decodeURIComponent);
  } catch {
    return { kind: "tab", tab: "cases" };
  }
  const [section, id] = parts;

  if (section === "cases") {
    return id ? { kind: "case", caseId: id } : { kind: "tab", tab: "cases" };
  }
  if (section === "transactions") {
    return { kind: "tab", tab: "transactions" };
  }
  if (section === "accounts") {
    return id ? { kind: "account", accountId: id } : { kind: "tab", tab: "accounts" };
  }
  if (section === "tx" && id) {
    return { kind: "tx", txId: id };
  }
  return { kind: "tab", tab: "cases" };
}

function setUrlHash(nextHash) {
  const normalized = nextHash.startsWith("#") ? nextHash : `#${nextHash}`;
  if (window.location.hash !== normalized) {
    window.location.hash = normalized;
  }
}

function getAnalyzeStageText(progress, lang) {
  if (progress >= 100) return t(lang, "analyze.stage100");
  if (progress >= 65) return t(lang, "analyze.stage65");
  if (progress >= 30) return t(lang, "analyze.stage30");
  return t(lang, "analyze.stage0");
}

function buildUploadError(err, fallbackMessage, lang = "ru") {
  const rawMsg = err?.message || fallbackMessage || t(lang, "upload.errorTitle");
  const isServerUnavailable =
    /502|503|504|bad gateway|failed to fetch|network/i.test(rawMsg) ||
    err?.status === 502 ||
    err?.status === 503 ||
    err?.status === 504;

  const message = isServerUnavailable ? t(lang, "upload.serverUnavailable") : rawMsg;

  return {
    code: err?.code || "UPLOAD_ERROR",
    message,
    hint: err?.hint || null,
    repairedFile: err?.repairedFile || null,
    isServerUnavailable,
    missing: Array.isArray(err?.missing) ? err.missing : [],
    found: Array.isArray(err?.found) ? err.found : [],
    row_errors: Array.isArray(err?.row_errors) ? err.row_errors : [],
  };
}

const TRAVEL_CITIES = [
  { name: "Уральск", patterns: [/уральск\w*/i, /uralsk/i, /\boral\b/i] },
  { name: "Атырау", patterns: [/атырау\w*/i, /atyrau/i] },
  { name: "Актобе", patterns: [/актоб\w*/i, /aktobe/i, /aqtobe/i] },
  { name: "Астана", patterns: [/астан\w*/i, /astana/i, /нур-султан\w*/i] },
  { name: "Караганда", patterns: [/караганд\w*/i, /karagand\w*/i, /қарағанды/i] },
  { name: "Шымкент", patterns: [/шымкент\w*/i, /shymkent/i] },
  { name: "Алматы", patterns: [/алмат\w*/i, /almaty/i] },
];

function findImpossibleTravelReason(reasons) {
  if (!Array.isArray(reasons)) return null;
  return (
    reasons.find((r) => {
      const code = String(r?.code || "").toUpperCase();
      if (code === "IMPOSSIBLE_TRAVEL") return true;
      const text = String(r?.text || "").toLowerCase();
      return (
        text.includes("невозможн") ||
        text.includes("перемещ") ||
        /(?:\d|\s)км(?:\b|[^\p{L}])/iu.test(text)
      );
    }) || null
  );
}

function parseTravelReason(reason, tx) {
  const text = String(reason?.text || "");
  const matches = [];

  for (const city of TRAVEL_CITIES) {
    let earliest = -1;
    for (const pattern of city.patterns) {
      const m = pattern.exec(text);
      if (m && (earliest === -1 || m.index < earliest)) {
        earliest = m.index;
      }
    }
    if (earliest !== -1) {
      matches.push({ name: city.name, index: earliest });
    }
  }

  matches.sort((a, b) => a.index - b.index);

  let fromCity;
  let toCity = tx?.city || undefined;

  if (matches.length >= 2) {
    fromCity = matches[0].name;
    toCity = matches[1].name;
  } else if (matches.length === 1) {
    if (tx?.city && matches[0].name.toLowerCase() !== String(tx.city).trim().toLowerCase()) {
      fromCity = matches[0].name;
      toCity = tx.city;
    } else {
      toCity = matches[0].name;
    }
  }

  const distMatch = text.match(/(\d+(?:[\s\u00A0]\d+)*(?:[.,]\d+)?)\s*км/i);
  const durMatch = text.match(/(\d+(?:[\s\u00A0]\d+)*(?:[.,]\d+)?)\s*мин/i);

  const parseNum = (m) => {
    if (!m) return undefined;
    const cleaned = m[1].replace(/[\s\u00A0]/g, "").replace(",", ".");
    const num = Number(cleaned);
    return Number.isFinite(num) ? num : undefined;
  };

  return {
    fromCity,
    toCity,
    distanceKm: parseNum(distMatch),
    durationMin: parseNum(durMatch),
    amount: tx?.amount,
    txId: tx?.id,
  };
}

const LEVEL_FILTER_KEYS = ["all", "high", "medium", "low"];

const RISK_BADGE_STYLES = {
  low: "text-emerald-700 dark:text-[#30A46C] bg-emerald-500/10 ring-emerald-500/30",
  medium: "text-amber-700 dark:text-[#F5A623] bg-amber-500/10 ring-amber-500/30",
  high: "text-[#E5484D] bg-[#E5484D]/10 ring-[#E5484D]/30",
};

const ROLE_CONFIG = {
  victim: {
    className:
      "border border-dashed border-[#A8A29E] bg-[#FAF9F6] text-[#57534E] dark:border-[#3A3A44] dark:bg-[#1A1A1F] dark:text-[#D1D1D6]",
    Icon: User,
  },
  transit: {
    className:
      "border border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-[#F5A623]",
    Icon: ArrowRightLeft,
  },
  sink: {
    className: "border border-[#E5484D]/40 bg-[#E5484D]/10 text-[#E5484D]",
    Icon: Banknote,
  },
  neutral: {
    className:
      "border border-[#E7E5E4] bg-[#F5F4F0] text-[#57534E] dark:border-[#232329] dark:bg-[#1A1A1F] dark:text-[#8E8E93]",
    Icon: null,
  },
};

function resolveRiskLevel(score, level) {
  if (level === "low" || level === "medium" || level === "high") return level;
  const n = Number(score);
  if (Number.isFinite(n)) {
    if (n >= 70) return "high";
    if (n >= 40) return "medium";
  }
  return "low";
}

function LocalizedRiskBadge({ score, level, lang }) {
  const resolvedLevel = resolveRiskLevel(score, level);
  const hasScore = score !== undefined && score !== null && Number.isFinite(Number(score));
  const label = riskLabel(lang, resolvedLevel);
  const text = hasScore ? `${Math.round(Number(score))} · ${label}` : label;

  return (
    <span
      className={cx(
        "inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold ring-1 ring-inset tabular-nums whitespace-nowrap",
        RISK_BADGE_STYLES[resolvedLevel] || RISK_BADGE_STYLES.low
      )}
    >
      {text}
    </span>
  );
}

function LocalizedRoleChip({ role = "neutral", lang }) {
  const normalized = role in ROLE_CONFIG ? role : "neutral";
  const { className, Icon } = ROLE_CONFIG[normalized];
  const label = roleLabelLocalized(lang, normalized);

  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium",
        className
      )}
    >
      {Icon && <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
      <span>{label}</span>
    </span>
  );
}

function LangSwitcher({ lang, onChange }) {
  return (
    <div
      role="group"
      aria-label={t(lang, "header.langAria")}
      className="inline-flex items-center p-0.5 rounded-lg bg-[#F5F4F0] dark:bg-[#1A1A1F] border border-[#EAE6DF] dark:border-[#232329] shrink-0"
    >
      {LANGS.map((code) => {
        const active = lang === code;
        return (
          <button
            key={code}
            type="button"
            onClick={() => onChange(code)}
            aria-pressed={active}
            className={cx(
              "h-7 px-2 rounded-md text-[11px] font-semibold uppercase tracking-wide transition-all duration-150 active:scale-[0.97] cursor-pointer select-none",
              active
                ? "bg-[#1A1918] text-white dark:bg-[#27272A] dark:border dark:border-[#52525B] dark:text-[#F5F5F7]"
                : "border border-transparent text-[#635F59] hover:text-[#1A1918] dark:text-[#8E8E93] dark:hover:text-[#F5F5F7]"
            )}
          >
            {code.toUpperCase()}
          </button>
        );
      })}
    </div>
  );
}

const RULES_TABLE = [
  {
    name: "Нетипичная сумма (p95 / p99)",
    group: "Базовое",
    threshold: "Выше p95 (309 030 ₸) / p99 (679 535 ₸) при n < 3 или > 3× медианы счёта",
  },
  {
    name: "Быстрый транзит (pass-through)",
    group: "Базовое",
    threshold: "Передача ≥ 80% поступившей суммы в течение ≤ 60 мин",
  },
  {
    name: "Новый счёт в подозрительной связке",
    group: "Базовое",
    threshold: "Возраст счёта ≤ 14–30 дн. при наличии поведенческих признаков",
  },
  {
    name: "Ночная серия переводов",
    group: "Базовое",
    threshold: "Серия исходящих переводов в 00:00–05:59 на разных получателей",
  },
  {
    name: "Дробление (Structuring)",
    group: "Базовое",
    threshold: "Серия однотипных переводов между парой счетов за короткое окно",
  },
  {
    name: "Дроп-цепочка (Chain)",
    group: "Скрытая схема",
    threshold: "Последовательная передача средств через ≥ 3 транзитных узла",
  },
  {
    name: "Ромб-распределение (Diamond)",
    group: "Скрытая схема",
    threshold: "Расщепление суммы на несколько дропов с последующим сбором на одном счёте",
  },
  {
    name: "Круговой возврат (Round-Tripping)",
    group: "Скрытая схема",
    threshold: "Замкнутый цикл переводов с возвратом средств к исходному узлу",
  },
  {
    name: "Сборщик и сброс (Collector-and-Drain)",
    group: "Скрытая схема",
    threshold: "Множество входящих от разных отправителей и быстрый вывод крупной суммы",
  },
  {
    name: "Невозможное перемещение (Impossible Travel)",
    group: "Скрытая схема",
    threshold: "Операции одного счёта в разных городах за физически невозможный интервал",
  },
];

function ChannelCell({ channel }) {
  const ch = String(channel || "").toLowerCase();
  let Icon = CreditCard;
  if (ch === "mobile" || ch === "app") Icon = Smartphone;
  else if (ch === "web" || ch === "online") Icon = Globe;
  else if (ch === "atm" || ch === "cash") Icon = Banknote;

  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-[#57534E] dark:text-[#D1D1D6] whitespace-nowrap">
      <Icon className="w-3.5 h-3.5 text-[#78716C] dark:text-[#8E8E93] shrink-0" aria-hidden="true" />
      <span>{channel || "—"}</span>
    </span>
  );
}

function LevelSegment({ value, onChange, ariaLabel, lang }) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className="inline-flex max-w-full overflow-x-auto rounded-lg border border-[#EAE6DF] dark:border-[#232329] shrink-0"
    >
      {LEVEL_FILTER_KEYS.map((key, idx) => {
        const active = value === key;
        return (
          <button
            key={key}
            type="button"
            onClick={() => onChange(key)}
            aria-pressed={active}
            className={cx(
              "min-h-[40px] sm:min-h-[36px] px-2 sm:px-3 text-xs font-medium transition-all duration-150 active:scale-[0.98] cursor-pointer whitespace-nowrap",
              idx > 0 && "border-l border-[#EAE6DF] dark:border-[#232329]",
              active
                ? "bg-[#111113] text-white dark:bg-[#F5F5F7] dark:text-[#0B0B0D]"
                : "bg-white text-[#57534E] hover:bg-[#F5F4F0] dark:bg-[#131316] dark:text-[#8E8E93] dark:hover:bg-[#1A1A1F]"
            )}
          >
            {t(lang, `filter.${key}`)}
          </button>
        );
      })}
    </div>
  );
}

export default function App() {
  const fileInputRef = useRef(null);
  const analyzeRunRef = useRef(0);
  const analyzeIntervalRef = useRef(null);
  const analyzeTimeoutRef = useRef(null);

  // Ручной переключатель светлой/тёмной темы (синхронизируется с localStorage и классом .dark)
  const [theme, setTheme] = useState(() => {
    if (typeof document !== "undefined") {
      return document.documentElement.classList.contains("dark") ? "dark" : "light";
    }
    return "dark";
  });

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      try {
        document.documentElement.classList.toggle("dark", next === "dark");
        localStorage.setItem("trace_theme", next);
      } catch {
        // Игнорируем ошибку доступа к localStorage
      }
      return next;
    });
  }, []);

  // Язык интерфейса (RU | KZ | EN), сохраняется в localStorage под ключом trace_lang
  const [lang, setLang] = useState(getInitialLang);
  const handleLangChange = useCallback((nextLang) => {
    setLang(nextLang);
    saveLang(nextLang);
  }, []);

  // Однократная анимация появления стартового экрана за сессию
  const [playIntro] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      return window.sessionStorage.getItem("trace_intro_done") !== "1";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (!playIntro || typeof window === "undefined") return undefined;
    const timer = window.setTimeout(() => {
      try {
        window.sessionStorage.setItem("trace_intro_done", "1");
      } catch {
        // Игнорируем ошибку доступа к sessionStorage
      }
    }, 1250);
    return () => window.clearTimeout(timer);
  }, [playIntro]);

  // 3-фазный поток входа: upload -> analyzing -> ready
  const [phase, setPhase] = useState("upload");
  const [analyzeProgress, setAnalyzeProgress] = useState(0);
  const [analyzingSource, setAnalyzingSource] = useState("");

  const [bundle, setBundle] = useState(null);
  const [reviews, setReviews] = useState({});
  const [uploadError, setUploadError] = useState(null);
  const [uploading, setUploading] = useState(false);

  // Инициализация навигации из текущего hash
  const initialRoute = useMemo(
    () => (typeof window !== "undefined" ? parseHash(window.location.hash) : { kind: "tab", tab: "cases" }),
    []
  );

  const [activeTab, setActiveTab] = useState(() =>
    initialRoute.kind === "tab" ? initialRoute.tab : "cases"
  );
  const [selectedCaseId, setSelectedCaseId] = useState(() =>
    initialRoute.kind === "case" ? initialRoute.caseId : null
  );
  const [selectedTxId, setSelectedTxId] = useState(() =>
    initialRoute.kind === "tx" ? initialRoute.txId : null
  );
  const [accountGraphModal, setAccountGraphModal] = useState(() =>
    initialRoute.kind === "account"
      ? { accountId: initialRoute.accountId, depth: 1 }
      : null
  );
  const [aboutOpen, setAboutOpen] = useState(false);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [calibratorOpen, setCalibratorOpen] = useState(false);
  const [riskThreshold, setRiskThreshold] = useState(70);
  const [cryptoOpen, setCryptoOpen] = useState(false);
  const [pilotTestState, setPilotTestState] = useState({ loading: false, result: null, ms: null, error: null });

  // Command Palette (⌘K / Ctrl+K)
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState("");

  // Live-поток банка (работает по реальным транзакциям загруженного датасета / CSV + edge-case инъекции)
  const [streamOpen, setStreamOpen] = useState(false);
  const [streamRunning, setStreamRunning] = useState(false);
  const [streamSpeed, setStreamSpeed] = useState(1); // 1 | 2
  const [streamCursor, setStreamCursor] = useState(0);
  const [streamAlertsCount, setStreamAlertsCount] = useState(0);
  const [streamToasts, setStreamToasts] = useState([]);
  const [streamWebhookOpen, setStreamWebhookOpen] = useState(false);
  const streamSeenCasesRef = useRef(new Set());

  // Фильтры таблиц
  const [txSearch, setTxSearch] = useState("");
  const [txLevelFilter, setTxLevelFilter] = useState("all");
  const [txDropzoneOpen, setTxDropzoneOpen] = useState(false);
  const [accSearch, setAccSearch] = useState("");
  const [accLevelFilter, setAccLevelFilter] = useState("all");

  // Состояние графа счёта в модалке
  const [accountGraphState, setAccountGraphState] = useState({
    key: null,
    graph: null,
    error: null,
  });

  const clearAnalyzeTimers = useCallback(() => {
    if (analyzeIntervalRef.current) {
      window.clearInterval(analyzeIntervalRef.current);
      analyzeIntervalRef.current = null;
    }
    if (analyzeTimeoutRef.current) {
      window.clearTimeout(analyzeTimeoutRef.current);
      analyzeTimeoutRef.current = null;
    }
  }, []);

  useEffect(() => clearAnalyzeTimers, [clearAnalyzeTimers]);

  const resetStreamState = useCallback(() => {
    setStreamRunning(false);
    setStreamCursor(0);
    setStreamAlertsCount(0);
    setStreamToasts([]);
    streamSeenCasesRef.current = new Set();
  }, []);

  // Глобальный шорткат ⌘K / Ctrl+K для быстрого поиска
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        if (!bundle) return;
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [bundle]);

  const applyBundle = useCallback(
    (nextBundle) => {
      setBundle(nextBundle);
      setReviews(loadReviews(nextBundle?.dataset_id));
      resetStreamState();
    },
    [resetStreamState]
  );

  // Синхронизация с hash (кнопка «Назад» / «Вперёд» в браузере)
  useEffect(() => {
    const handleHashChange = () => {
      const route = parseHash(window.location.hash);
      if (route.kind === "case") {
        setActiveTab("cases");
        setSelectedCaseId(route.caseId);
        setSelectedTxId(null);
        setAccountGraphModal(null);
      } else if (route.kind === "account") {
        setAccountGraphModal((prev) =>
          prev && prev.accountId === route.accountId
            ? prev
            : { accountId: route.accountId, depth: 1 }
        );
        setSelectedTxId(null);
      } else if (route.kind === "tx") {
        setSelectedTxId(route.txId);
        setAccountGraphModal(null);
      } else if (route.kind === "tab") {
        setActiveTab(route.tab);
        setSelectedTxId(null);
        setAccountGraphModal(null);
      }
    };

    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  // Загрузка ego-графа для модалки счёта
  const accountGraphKey =
    accountGraphModal && bundle
      ? `${bundle.dataset_id}:${accountGraphModal.accountId}:${accountGraphModal.depth}`
      : null;

  useEffect(() => {
    if (!accountGraphModal || !bundle || !accountGraphKey) return undefined;
    let cancelled = false;

    fetchGraph({
      datasetId: bundle.dataset_id,
      account: accountGraphModal.accountId,
      depth: accountGraphModal.depth,
      bundle,
    })
      .then((graph) => {
        if (cancelled) return;
        setAccountGraphState({ key: accountGraphKey, graph, error: null });
      })
      .catch((err) => {
        if (cancelled) return;
        setAccountGraphState({
          key: accountGraphKey,
          graph: null,
          error: err?.message || "Не удалось построить граф счёта.",
        });
      });

    return () => {
      cancelled = true;
    };
  }, [accountGraphModal, bundle, accountGraphKey]);

  const activeAccountGraph =
    accountGraphKey && accountGraphState.key === accountGraphKey
      ? accountGraphState.graph
      : null;
  const accountGraphLoading = Boolean(
    accountGraphKey && accountGraphState.key !== accountGraphKey
  );
  const accountGraphError =
    accountGraphKey && accountGraphState.key === accountGraphKey
      ? accountGraphState.error
      : null;

  // Навигационные обработчики (1 клик + hash)
  const handleSelectTab = useCallback((tab) => {
    setActiveTab(tab);
    setSelectedTxId(null);
    setAccountGraphModal(null);
    setUrlHash(`#/${tab}`);
  }, []);

  const handleSelectCase = useCallback((caseId) => {
    setActiveTab("cases");
    setSelectedCaseId(caseId);
    setSelectedTxId(null);
    setAccountGraphModal(null);
    setUrlHash(caseId ? `#/cases/${encodeURIComponent(caseId)}` : "#/cases");
  }, []);

  const handleOpenAccount = useCallback((accountId) => {
    if (!accountId) return;
    setSelectedTxId(null);
    setAccountGraphModal({ accountId, depth: 1 });
    setUrlHash(`#/accounts/${encodeURIComponent(accountId)}`);
  }, []);

  const handleOpenTx = useCallback((txId) => {
    if (!txId) return;
    setAccountGraphModal(null);
    setSelectedTxId(txId);
    setUrlHash(`#/tx/${encodeURIComponent(txId)}`);
  }, []);

  const handleCloseTxModal = useCallback(() => {
    setSelectedTxId(null);
    setUrlHash(
      activeTab === "cases" && selectedCaseId
        ? `#/cases/${encodeURIComponent(selectedCaseId)}`
        : `#/${activeTab}`
    );
  }, [activeTab, selectedCaseId]);

  const handleCloseAccountModal = useCallback(() => {
    setAccountGraphModal(null);
    setUrlHash(
      activeTab === "cases" && selectedCaseId
        ? `#/cases/${encodeURIComponent(selectedCaseId)}`
        : `#/${activeTab}`
    );
  }, [activeTab, selectedCaseId]);

  const handleOpenMediumTx = useCallback(() => {
    setActiveTab("transactions");
    setTxSearch("");
    setTxLevelFilter("medium");
    setSelectedTxId(null);
    setAccountGraphModal(null);
    setUrlHash("#/transactions");
  }, []);

  // Ревью аналитика
  const handleSaveReview = useCallback(
    (targetId, payload) => {
      if (!bundle?.dataset_id) return;
      const updated = saveReview(bundle.dataset_id, targetId, payload);
      setReviews(updated);
    },
    [bundle]
  );

  // Общий пайплайн входа через фазу анализа (минимум ~1000 мс + ожидание реального промиса)
  const runAnalysisFlow = useCallback(
    async ({ sourceLabel, loader, fallbackError, targetHashBuilder }) => {
      const runId = ++analyzeRunRef.current;
      const returnPhase = bundle ? "ready" : "upload";

      clearAnalyzeTimers();
      setUploading(true);
      setUploadError(null);
      setMobileMenuOpen(false);
      setUploadModalOpen(false);
      setAnalyzingSource(sourceLabel);
      setAnalyzeProgress(0);
      setPhase("analyzing");

      const startedAt = Date.now();
      const MIN_ANIMATION_MS = 950;
      const HOLD_AT_100_MS = 180;

      analyzeIntervalRef.current = window.setInterval(() => {
        if (analyzeRunRef.current !== runId) return;
        const elapsed = Date.now() - startedAt;
        // Плавный подъём до 92% за ~950 мс, затем мягкое дотягивание до 95% если сервер ещё отвечает
        const target =
          elapsed < MIN_ANIMATION_MS
            ? Math.round((elapsed / MIN_ANIMATION_MS) * 92)
            : Math.min(95, 92 + Math.floor((elapsed - MIN_ANIMATION_MS) / 400));
        setAnalyzeProgress((prev) => (target > prev ? target : prev));
      }, 40);

      try {
        const nextBundle = await loader();
        if (analyzeRunRef.current !== runId) return;

        const elapsed = Date.now() - startedAt;
        const remaining = Math.max(0, MIN_ANIMATION_MS - elapsed);

        await new Promise((resolve) => {
          analyzeTimeoutRef.current = window.setTimeout(resolve, remaining);
        });
        if (analyzeRunRef.current !== runId) return;

        clearAnalyzeTimers();
        setAnalyzeProgress(100);

        await new Promise((resolve) => {
          analyzeTimeoutRef.current = window.setTimeout(resolve, HOLD_AT_100_MS);
        });
        if (analyzeRunRef.current !== runId) return;

        applyBundle(nextBundle);
        setSelectedCaseId(nextBundle?.cases?.[0]?.id ?? null);
        setSelectedTxId(null);
        setAccountGraphModal(null);
        setTxDropzoneOpen(false);
        setActiveTab("cases");
        setUrlHash(targetHashBuilder(nextBundle));
        setPhase("ready");
      } catch (err) {
        if (analyzeRunRef.current !== runId) return;
        clearAnalyzeTimers();
        setUploadError(buildUploadError(err, fallbackError, lang));
        setPhase(returnPhase);
      } finally {
        if (analyzeRunRef.current === runId) {
          setUploading(false);
        }
      }
    },
    [applyBundle, bundle, clearAnalyzeTimers, lang]
  );

  // Загрузка CSV / Демо / Скачивание results.csv
  const handleFileUpload = useCallback(
    (file, { skipValidation = false } = {}) => {
      if (!file) return;
      runAnalysisFlow({
        sourceLabel: file.name || "transactions.csv",
        loader: async () => {
          if (!skipValidation) {
            await validateAndInspectCsvFile(file, lang);
          }
          return uploadCsv(file);
        },
        fallbackError: t(lang, "upload.errorTitle"),
        targetHashBuilder: (nextBundle) =>
          nextBundle?.cases?.[0]?.id
            ? `#/cases/${encodeURIComponent(nextBundle.cases[0].id)}`
            : "#/cases",
      });
    },
    [runAnalysisFlow, lang]
  );

  const handleLoadDemo = useCallback(() => {
    runAnalysisFlow({
      sourceLabel: t(lang, "upload.demoSource"),
      loader: () => loadDemo(),
      fallbackError: t(lang, "upload.errorTitle"),
      targetHashBuilder: () => "#/cases",
    });
  }, [runAnalysisFlow, lang]);

  const handleDownloadResults = useCallback(async () => {
    if (!bundle) return;
    setMobileMenuOpen(false);
    try {
      await downloadResultsCsv(bundle);
    } catch (err) {
      setUploadError(buildUploadError(err, t(lang, "upload.errorTitle"), lang));
    }
  }, [bundle, lang]);

  const triggerFilePicker = useCallback(() => {
    setMobileMenuOpen(false);
    fileInputRef.current?.click();
  }, []);

  const handleFileInputChange = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) {
      handleFileUpload(file);
    }
  };

  // Индексы транзакций и счетов
  const transactions = useMemo(
    () => (Array.isArray(bundle?.transactions) ? bundle.transactions : []),
    [bundle]
  );
  const accounts = useMemo(
    () => (Array.isArray(bundle?.accounts) ? bundle.accounts : []),
    [bundle]
  );
  const cases = useMemo(
    () => (Array.isArray(bundle?.cases) ? bundle.cases : []),
    [bundle]
  );

  const txMap = useMemo(() => {
    const map = new Map();
    for (const tx of transactions) {
      if (tx?.id) map.set(tx.id, tx);
    }
    return map;
  }, [transactions]);

  const accountMap = useMemo(() => {
    const map = new Map();
    for (const acc of accounts) {
      if (acc?.id) map.set(acc.id, acc);
    }
    return map;
  }, [accounts]);

  const caseMap = useMemo(() => {
    const map = new Map();
    for (const c of cases) {
      if (c?.id) map.set(c.id, c);
    }
    return map;
  }, [cases]);

  // Хронологический поток реальных транзакций из текущего датасета
  const streamTransactions = useMemo(() => {
    return [...transactions].sort((a, b) => {
      const ta = Date.parse(a?.ts || "") || 0;
      const tb = Date.parse(b?.ts || "") || 0;
      return ta - tb;
    });
  }, [transactions]);

  const streamTotal = streamTransactions.length;
  const streamLastTx =
    streamCursor > 0 && streamTotal > 0
      ? streamTransactions[Math.min(streamCursor - 1, streamTotal - 1)]
      : null;
  const streamCompleted = streamTotal > 0 && streamCursor >= streamTotal;

  useEffect(() => {
    if (!streamRunning || streamTotal === 0) return undefined;

    const batchSize = Math.max(1, Math.ceil(streamTotal / 36));
    const intervalMs = streamSpeed === 2 ? 420 : 850;

    const timer = window.setInterval(() => {
      setStreamCursor((prev) => {
        if (prev >= streamTotal) {
          setStreamRunning(false);
          return prev;
        }
        const next = Math.min(streamTotal, prev + batchSize);
        const slice = streamTransactions.slice(prev, next);
        const highRiskTxs = slice.filter((tx) => (Number(tx?.risk_score) || 0) >= 70);

        if (highRiskTxs.length > 0) {
          setStreamAlertsCount((cnt) => cnt + highRiskTxs.length);
          const newToasts = [];
          for (const tx of highRiskTxs) {
            const dedupKey = tx.case_id ? `case:${tx.case_id}` : `tx:${tx.id}`;
            if (streamSeenCasesRef.current.has(dedupKey)) continue;
            streamSeenCasesRef.current.add(dedupKey);
            const linkedCase = tx.case_id ? caseMap.get(tx.case_id) || null : null;
            const senderAcc = accountMap.get(tx.sender) || null;
            const receiverAcc = accountMap.get(tx.receiver) || null;
            const isAtm =
              String(tx.channel || "").toLowerCase() === "atm" ||
              (Array.isArray(linkedCase?.channels) &&
                linkedCase.channels.some((ch) => String(ch || "").toLowerCase() === "atm"));
            const isShort =
              Boolean(senderAcc?.short_history || receiverAcc?.short_history) ||
              (Number(tx.sender_age_days) || 999) <= 30;
            const suggestionKey = isAtm
              ? "stream.suggestAtm"
              : isShort
                ? "stream.suggestShortHistory"
                : "stream.suggestDefault";

            newToasts.push({
              toastId: `${dedupKey}-${Date.now()}`,
              tx,
              linkedCase,
              suggestionKey,
            });
          }

          if (newToasts.length > 0) {
            setStreamToasts((prevToasts) => [...newToasts, ...prevToasts].slice(0, 2));
          }
        }

        if (next >= streamTotal) {
          setStreamRunning(false);
        }
        return next;
      });
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [streamRunning, streamSpeed, streamTotal, streamTransactions, caseMap, accountMap]);

  const handleToggleStreamRun = useCallback(() => {
    if (streamTotal === 0) return;
    if (streamCursor >= streamTotal) {
      setStreamCursor(0);
      setStreamAlertsCount(0);
      setStreamToasts([]);
      streamSeenCasesRef.current = new Set();
      setStreamRunning(true);
      return;
    }
    setStreamRunning((prev) => !prev);
  }, [streamCursor, streamTotal]);

  const handleDismissToast = useCallback((toastId) => {
    setStreamToasts((prev) => prev.filter((item) => item.toastId !== toastId));
  }, []);

  const selectedTx = selectedTxId ? txMap.get(selectedTxId) || null : null;
  const modalAccount = accountGraphModal?.accountId
    ? accountMap.get(accountGraphModal.accountId) || null
    : null;

  const selectedTxTravelProps = useMemo(() => {
    if (!selectedTx) return null;
    const travelReason = findImpossibleTravelReason(selectedTx.reasons);
    if (travelReason) {
      return { ...parseTravelReason(travelReason, selectedTx), isSuspicious: true };
    }
    const toCity = String(selectedTx.city || "").trim();
    if (!toCity) return null;

    const explicitFrom = String(selectedTx.from_city || "").trim();
    if (explicitFrom && explicitFrom.toLowerCase() !== toCity.toLowerCase()) {
      return {
        fromCity: explicitFrom,
        toCity,
        amount: selectedTx.amount,
        txId: selectedTx.id,
        isSuspicious: false,
      };
    }

    const curTs = Date.parse(selectedTx.ts || "") || 0;
    let prevTx = null;
    for (const tx of streamTransactions) {
      if (tx.id === selectedTx.id) break;
      if (tx.sender === selectedTx.sender && tx.city) {
        prevTx = tx;
      }
    }
    const prevCity = String(prevTx?.city || "").trim();
    if (prevCity && prevCity.toLowerCase() !== toCity.toLowerCase()) {
      const prevTs = Date.parse(prevTx.ts || "") || 0;
      const durationMin =
        curTs > prevTs && prevTs > 0 ? Math.round((curTs - prevTs) / 60000) : undefined;
      return {
        fromCity: prevCity,
        toCity,
        durationMin,
        amount: selectedTx.amount,
        txId: selectedTx.id,
        isSuspicious: false,
      };
    }
    return null;
  }, [selectedTx, streamTransactions]);

  const selectedTxMiniGraph = useMemo(() => {
    if (!selectedTx?.sender || !selectedTx?.receiver) return null;
    const sAcc = accountMap.get(selectedTx.sender);
    const rAcc = accountMap.get(selectedTx.receiver);
    const nodes = [
      {
        id: selectedTx.sender,
        role: sAcc?.ui_role || "neutral",
        risk_score: sAcc?.risk_score ?? 0,
        risk_level: sAcc?.risk_level || resolveRiskLevel(sAcc?.risk_score),
        short_history: Boolean(sAcc?.short_history),
        x: 0.22,
        y: 0.5,
      },
      {
        id: selectedTx.receiver,
        role: rAcc?.ui_role || "neutral",
        risk_score: rAcc?.risk_score ?? 0,
        risk_level: rAcc?.risk_level || resolveRiskLevel(rAcc?.risk_score),
        short_history: Boolean(rAcc?.short_history),
        x: 0.78,
        y: 0.5,
      },
    ];
    return {
      kind: "case",
      case_id: selectedTx.id,
      layout: "chain",
      nodes,
      edges: [
        {
          id: `tx-${selectedTx.id}`,
          source: selectedTx.sender,
          target: selectedTx.receiver,
          tx_ids: [selectedTx.id],
          count: 1,
          amount: selectedTx.amount,
          ts: selectedTx.ts,
          channel: selectedTx.channel,
          risk_score: selectedTx.risk_score,
          risk_level: selectedTx.risk_level || resolveRiskLevel(selectedTx.risk_score),
          step: null,
          delta_min: null,
          pass_pct: null,
        },
      ],
      steps: [],
      hidden_nodes: 0,
    };
  }, [selectedTx, accountMap]);

  // Фильтрация и сортировка по risk_score ↓ для таблицы Транзакций
  const filteredTransactions = useMemo(() => {
    const q = txSearch.trim().toLowerCase();
    return transactions
      .filter((tx) => {
        if (txLevelFilter !== "all" && tx.risk_level !== txLevelFilter) return false;
        if (!q) return true;
        return (
          String(tx.id || "").toLowerCase().includes(q) ||
          String(tx.sender || "").toLowerCase().includes(q) ||
          String(tx.receiver || "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (Number(b.risk_score) || 0) - (Number(a.risk_score) || 0));
  }, [transactions, txSearch, txLevelFilter]);

  // Поиск сообществ в графе (Connected Components среди подозрительных счетов)
  const graphCommunities = useMemo(() => {
    const riskyIds = new Set(
      accounts.filter((a) => (Number(a.risk_score) || 0) >= 60).map((a) => a.id)
    );
    if (riskyIds.size === 0) return [];
    const adj = new Map();
    for (const id of riskyIds) adj.set(id, new Set());
    for (const tx of transactions) {
      if (riskyIds.has(tx.sender) && riskyIds.has(tx.receiver)) {
        adj.get(tx.sender).add(tx.receiver);
        adj.get(tx.receiver).add(tx.sender);
      }
    }
    const visited = new Set();
    const comps = [];
    for (const id of riskyIds) {
      if (visited.has(id)) continue;
      const queue = [id];
      const members = [];
      visited.add(id);
      while (queue.length) {
        const cur = queue.shift();
        members.push(cur);
        for (const nb of adj.get(cur) || []) {
          if (!visited.has(nb)) {
            visited.add(nb);
            queue.push(nb);
          }
        }
      }
      if (members.length >= 2) {
        const caseIds = new Set();
        let maxScore = 0;
        for (const m of members) {
          const acc = accountMap.get(m);
          if (acc) {
            maxScore = Math.max(maxScore, Number(acc.risk_score) || 0);
            for (const cid of acc.case_ids || []) caseIds.add(cid);
          }
        }
        comps.push({
          id: `G${String(comps.length + 1).padStart(2, "0")}`,
          members,
          caseIds: [...caseIds].sort(),
          maxScore,
        });
      }
    }
    return comps.sort((a, b) => b.members.length - a.members.length || b.maxScore - a.maxScore);
  }, [accounts, transactions, accountMap]);

  const runLivePilotEventTest = useCallback(async () => {
    if (!bundle) return;
    setPilotTestState({ loading: true, result: null, ms: null, error: null });
    const t0 = performance.now();
    const probeId = `PILOT_${Date.now().toString().slice(-6)}`;
    const payload = {
      transaction_id: probeId,
      timestamp: "2026-11-29 03:14:00",
      sender_account: "ACC0217",
      receiver_account: "ACC0223",
      amount: 890000,
      channel: "mobile",
      city: "Алматы",
      sender_age_days: 7,
    };
    try {
      const res = await fetch(
        `/api/v1/events/transaction?dataset_id=${encodeURIComponent(bundle.dataset_id || "demo")}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const ms = Math.round(performance.now() - t0);
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || `HTTP ${res.status}`);
      setPilotTestState({ loading: false, result: { ...data, transaction_id: probeId }, ms, error: null });
    } catch (err) {
      setPilotTestState({ loading: false, result: null, ms: null, error: err?.message || "API offline" });
    }
  }, [bundle]);

  // Фильтрация и сортировка по risk_score ↓ для таблицы Счетов
  const filteredAccounts = useMemo(() => {
    const q = accSearch.trim().toLowerCase();
    return accounts
      .filter((acc) => {
        if (accLevelFilter !== "all" && acc.risk_level !== accLevelFilter) return false;
        if (!q) return true;
        return String(acc.id || "").toLowerCase().includes(q);
      })
      .sort((a, b) => (Number(b.risk_score) || 0) - (Number(a.risk_score) || 0));
  }, [accounts, accSearch, accLevelFilter]);

  // Колонки таблицы Транзакций
  const txColumns = useMemo(
    () => [
      {
        key: "id",
        label: t(lang, "tx.col.id"),
        mono: true,
        render: (row) => (
          <span className="font-mono text-[13px] font-medium text-[#1A1918] dark:text-[#F5F5F7] whitespace-nowrap">
            {row.id}
          </span>
        ),
      },
      {
        key: "ts",
        label: t(lang, "tx.col.time"),
        render: (row) => (
          <span className="text-xs text-[#57534E] dark:text-[#8E8E93] tabular-nums whitespace-nowrap">
            {formatDateShort(row.ts)}
          </span>
        ),
      },
      {
        key: "parties",
        label: t(lang, "tx.col.parties"),
        render: (row) => (
          <div className="inline-flex items-center gap-1.5 font-mono text-[13px] whitespace-nowrap">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleOpenAccount(row.sender);
              }}
              className="text-[#1A1918] dark:text-[#F5F5F7] underline decoration-[#E7E5E4] dark:decoration-[#232329] underline-offset-2 hover:text-[#E5484D] hover:decoration-[#E5484D] dark:hover:text-[#E5484D] transition-colors cursor-pointer"
            >
              {row.sender}
            </button>
            <span className="text-[#78716C] dark:text-[#8E8E93]" aria-hidden="true">
              →
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleOpenAccount(row.receiver);
              }}
              className="text-[#1A1918] dark:text-[#F5F5F7] underline decoration-[#E7E5E4] dark:decoration-[#232329] underline-offset-2 hover:text-[#E5484D] hover:decoration-[#E5484D] dark:hover:text-[#E5484D] transition-colors cursor-pointer"
            >
              {row.receiver}
            </button>
          </div>
        ),
      },
      {
        key: "amount",
        label: t(lang, "tx.col.amount"),
        numeric: true,
        render: (row) => (
          <span className="font-medium tabular-nums whitespace-nowrap">
            {formatAmount(row.amount)}
          </span>
        ),
      },
      {
        key: "channel",
        label: t(lang, "tx.col.channel"),
        render: (row) => <ChannelCell channel={row.channel} />,
      },
      {
        key: "city",
        label: t(lang, "tx.col.city"),
        render: (row) => (
          <span className="text-xs text-[#57534E] dark:text-[#D1D1D6] whitespace-nowrap">
            {row.city || "—"}
          </span>
        ),
      },
      {
        key: "risk",
        label: t(lang, "tx.col.risk"),
        render: (row) => (
          <LocalizedRiskBadge score={row.risk_score} level={row.risk_level} lang={lang} />
        ),
      },
      {
        key: "reason",
        label: t(lang, "tx.col.reason"),
        render: (row) => {
          const text = localizeReasonText(row.reasons?.[0], lang) || t(lang, "tx.noDeviations");
          return (
            <div
              title={row.reasons?.[0]?.text ?? text}
              className="max-w-[240px] lg:max-w-[300px] truncate text-xs text-[#57534E] dark:text-[#8E8E93]"
            >
              {text}
            </div>
          );
        },
      },
      {
        key: "case_id",
        label: t(lang, "tx.col.case"),
        render: (row) =>
          row.case_id ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleSelectCase(row.case_id);
              }}
              className="text-xs font-medium text-[#E5484D] hover:underline whitespace-nowrap cursor-pointer"
            >
              {t(lang, "tx.casePrefix", { id: row.case_id })}
            </button>
          ) : (
            <span className="text-xs text-[#78716C] dark:text-[#8E8E93]">—</span>
          ),
      },
    ],
    [handleOpenAccount, handleSelectCase, lang]
  );

  // Колонки таблицы Счетов
  const accountColumns = useMemo(
    () => [
      {
        key: "id",
        label: t(lang, "acc.col.id"),
        mono: true,
        render: (row) => (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleOpenAccount(row.id);
            }}
            className="font-mono text-[13px] font-semibold text-[#1A1918] dark:text-[#F5F5F7] underline decoration-[#E7E5E4] dark:decoration-[#232329] underline-offset-2 hover:text-[#E5484D] hover:decoration-[#E5484D] dark:hover:text-[#E5484D] transition-colors whitespace-nowrap cursor-pointer"
          >
            {row.id}
          </button>
        ),
      },
      {
        key: "role",
        label: t(lang, "acc.col.role"),
        render: (row) => <LocalizedRoleChip role={row.ui_role} lang={lang} />,
      },
      {
        key: "risk",
        label: t(lang, "acc.col.risk"),
        render: (row) => (
          <LocalizedRiskBadge score={row.risk_score} level={row.risk_level} lang={lang} />
        ),
      },
      {
        key: "counts",
        label: t(lang, "acc.col.counts"),
        numeric: true,
        render: (row) => (
          <span className="tabular-nums whitespace-nowrap text-xs text-[#57534E] dark:text-[#D1D1D6]">
            {formatInt(row.in_tx)} / {formatInt(row.out_tx)}
          </span>
        ),
      },
      {
        key: "sums",
        label: t(lang, "acc.col.sums"),
        numeric: true,
        render: (row) => (
          <span className="tabular-nums whitespace-nowrap text-xs text-[#57534E] dark:text-[#D1D1D6]">
            {formatAmount(row.in_sum)} / {formatAmount(row.out_sum)}
          </span>
        ),
      },
      {
        key: "age_days",
        label: t(lang, "acc.col.age"),
        numeric: true,
        render: (row) => (
          <div className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap">
            <span className="tabular-nums text-xs text-[#57534E] dark:text-[#D1D1D6]">
              {formatInt(row.age_days)}
            </span>
            {row.short_history && <ShortHistoryBadge compact />}
          </div>
        ),
      },
      {
        key: "reason",
        label: t(lang, "acc.col.reason"),
        render: (row) => {
          const text = localizeReasonText(row.reasons?.[0], lang) || t(lang, "tx.noDeviations");
          return (
            <div
              title={text}
              className="max-w-[240px] lg:max-w-[300px] truncate text-xs text-[#57534E] dark:text-[#8E8E93]"
            >
              {text}
            </div>
          );
        },
      },
      {
        key: "action",
        label: t(lang, "acc.col.graph"),
        align: "right",
        render: (row) => (
          <Button
            variant="secondary"
            size="sm"
            icon={Network}
            onClick={(e) => {
              e.stopPropagation();
              handleOpenAccount(row.id);
            }}
          >
            {t(lang, "acc.col.graph")}
          </Button>
        ),
      },
    ],
    [handleOpenAccount, lang]
  );

  const summary = bundle?.summary || null;
  const nCases = summary?.n_cases ?? 0;
  const plural = new Intl.PluralRules(lang === "kz" ? "kk" : lang).select(nCases);
  const caseUnit = lang === "ru"
    ? ({ one: "дело", few: "дела", many: "дел" }[plural] ?? "дел")
    : lang === "en" ? (plural === "one" ? "case" : "cases") : "іс";
  const isApiMode = bundle?.mode === "api";
  const warnings = Array.isArray(bundle?.warnings) ? bundle.warnings : [];

  const tabs = [
    { key: "cases", label: t(lang, "tab.cases"), count: summary?.n_cases ?? cases.length },
    { key: "transactions", label: t(lang, "tab.transactions"), count: summary?.n_tx ?? transactions.length },
    { key: "accounts", label: t(lang, "tab.accounts"), count: summary?.n_accounts ?? accounts.length },
  ];

  // Фаза 1: Стартовый экран загрузки CSV с поэтапной анимацией (Icon -> вверх -> Dropzone)
  if (phase === "upload") {
    const heroCaps = [
      { key: "hero.cap1", Icon: Network },
      { key: "hero.cap2", Icon: Zap },
      { key: "hero.cap3", Icon: Sparkles },
      { key: "hero.cap4", Icon: ShieldCheck },
    ];

    return (
      <div className="relative overflow-hidden min-h-screen flex flex-col bg-[#FBF9F5] dark:bg-[#0B0B0D] text-[#1A1918] dark:text-[#F5F5F7]">
        <HeroInteractiveBg />

        <header
          className={cx(
            "relative z-10 w-full max-w-3xl mx-auto px-4 sm:px-6 pt-6 flex items-center justify-between gap-2",
            playIntro && "animate-intro-header"
          )}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-7 h-7 rounded-lg bg-[#111113] dark:bg-[#F5F5F7] flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <Waypoints className="w-4 h-4 text-white dark:text-[#0B0B0D]" />
            </div>
            <span className="font-editorial text-base sm:text-lg font-semibold tracking-tight text-[#1A1918] dark:text-[#F5F5F7] whitespace-nowrap hidden min-[380px]:inline">
              TRACE Lite
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <LangSwitcher lang={lang} onChange={handleLangChange} />
            <ThemeToggle theme={theme} onToggle={toggleTheme} />
            <Button
              variant="ghost"
              size="sm"
              icon={Info}
              onClick={() => setAboutOpen(true)}
            >
              <span className="hidden sm:inline">{t(lang, "header.about")}</span>
            </Button>
          </div>
        </header>

        <main className="relative z-10 flex-1 flex items-center justify-center px-4 sm:px-6 py-10">
          <div className="w-full max-w-2xl space-y-6">
            <div
              className={cx(
                "text-center space-y-3",
                playIntro ? "animate-intro-logo" : "animate-fade-up"
              )}
            >
              <div className="flex justify-center">
                <div
                  className="w-14 h-14 rounded-2xl bg-[#111113] dark:bg-[#F5F5F7] flex items-center justify-center shadow-sm ring-1 ring-black/5 dark:ring-white/10 transition-transform duration-300 hover:scale-105"
                  aria-hidden="true"
                >
                  <Waypoints className="w-7 h-7 text-white dark:text-[#0B0B0D]" />
                </div>
              </div>
              <div className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium bg-[#F5F4F0]/90 dark:bg-[#1A1A1F]/90 backdrop-blur-xs border border-[#EAE6DF] dark:border-[#232329] text-[#57534E] dark:text-[#8E8E93]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#E5484D] animate-pulse" aria-hidden="true" />
                <span>{t(lang, "brand.badge")}</span>
              </div>
              <h1 className="font-editorial text-3xl sm:text-4xl font-semibold tracking-tight text-[#1A1918] dark:text-[#F5F5F7]">
                TRACE Lite
              </h1>
              <p className="text-sm sm:text-base text-[#57534E] dark:text-[#8E8E93] leading-relaxed mt-3">
                {t(lang, "brand.heroSubtitle")}
              </p>
            </div>
            <div className="space-y-4 min-w-0 animate-fade-up">
              {uploadError && (
                <Alert
                  variant="error"
                  title={t(lang, "upload.errorTitle")}
                  onClose={() => setUploadError(null)}
                >
                  <p>{uploadError.message}</p>

                  {uploadError.hint && (
                    <p className="mt-1.5 text-xs text-[#57534E] dark:text-[#D1D1D6]">
                      <span className="font-semibold">{t(lang, "upload.hintLabel")}:</span> {uploadError.hint}
                    </p>
                  )}

                  {uploadError.missing?.length > 0 && (
                    <div className="mt-2 space-y-1">
                      <div className="text-xs font-medium">{t(lang, "upload.missingCols")}</div>
                      <div className="flex flex-wrap gap-1.5">
                        {uploadError.missing.map((col) => (
                          <span
                            key={col}
                            className="font-mono text-xs px-2 py-0.5 rounded bg-[#E5484D]/15 text-[#E5484D] border border-[#E5484D]/30"
                          >
                            {col}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {uploadError.found?.length > 0 && (
                    <div className="mt-2 space-y-1">
                      <div className="text-xs font-medium">{t(lang, "upload.foundCols")}</div>
                      <div className="flex flex-wrap gap-1.5">
                        {uploadError.found.map((col) => (
                          <span
                            key={col}
                            className="font-mono text-xs px-2 py-0.5 rounded bg-[#F5F4F0] text-[#57534E] border border-[#EAE6DF] dark:bg-[#1A1A1F] dark:text-[#8E8E93] dark:border-[#232329]"
                          >
                            {col}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {uploadError.row_errors.slice(0, 3).map((issue, idx) => (
                    <p key={idx} className="mt-1 text-xs">{t(lang, "upload.rowPrefix")} {issue.row} · {issue.column} {issue.message}</p>
                  ))}

                  {uploadError.repairedFile && (
                    <div className="mt-2.5">
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => handleFileUpload(uploadError.repairedFile, { skipValidation: true })}
                      >
                        {t(lang, "upload.fixAndUpload")}
                      </Button>
                    </div>
                  )}
                </Alert>
              )}

              <Card className="p-5 sm:p-6 space-y-5 shadow-sm bg-white/90 dark:bg-[#131316]/90 backdrop-blur-md transition-all duration-200 hover:border-[#D6D3D1] dark:hover:border-[#3A3A44]">
                <Dropzone lang={lang} onFileSelect={handleFileUpload} loading={uploading} />

                <div className="relative flex items-center justify-center">
                  <div
                    className="absolute inset-x-0 top-1/2 -translate-y-1/2 border-t border-[#EAE6DF] dark:border-[#232329]"
                    aria-hidden="true"
                  />
                  <span className="relative bg-white dark:bg-[#131316] px-3 text-xs font-medium uppercase tracking-wider text-[#78716C] dark:text-[#8E8E93]">
                    {t(lang, "upload.or")}
                  </span>
                </div>

                {uploadError && (
                  <AttachmentCard
                    fileName={analyzingSource || "transactions.csv"}
                    state="error"
                    subtitle={
                      uploadError.isServerUnavailable
                        ? t(lang, "upload.serverUnavailableShort")
                        : uploadError.message
                    }
                    onRetry={handleLoadDemo}
                    onRemove={() => setUploadError(null)}
                  />
                )}

                <div className="flex flex-col items-center gap-2">
                  <Button
                    variant="crimson"
                    size="lg"
                    icon={uploading ? undefined : Database}
                    disabled={uploading}
                    onClick={handleLoadDemo}
                    className="w-full sm:w-auto sm:min-w-[260px]"
                  >
                    {uploading && <Spinner className="w-4 h-4" />}
                    {uploading ? t(lang, "upload.analyzing") : t(lang, "upload.openDemo")}
                  </Button>
                  <p className="text-xs text-[#78716C] dark:text-[#8E8E93] text-center">
                    {t(lang, "upload.demoDesc")}
                  </p>
                </div>
              </Card>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {heroCaps.map(({ key, Icon }) => (
                  <div
                    key={key}
                    className="card-interactive flex items-center gap-2 rounded-xl border border-[#EAE6DF] dark:border-[#232329] bg-white/80 dark:bg-[#131316]/80 backdrop-blur-xs px-3 py-2 text-[11px] font-medium text-[#57534E] dark:text-[#D1D1D6]"
                  >
                    <Icon className="w-3.5 h-3.5 text-[#E5484D] shrink-0" aria-hidden="true" />
                    <span className="truncate">{t(lang, key)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </main>

        <footer
          className={cx(
            "relative z-10 w-full max-w-3xl mx-auto px-4 sm:px-6 pb-6 text-center",
            playIntro && "animate-intro-header"
          )}
        >
          <div className="inline-flex items-center justify-center gap-2 text-xs text-[#78716C] dark:text-[#8E8E93]">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{t(lang, "upload.footerEthical")}</span>
          </div>
        </footer>

        {/* Модалка «О системе и ограничениях» доступна и со стартового экрана */}
        <Modal
          open={aboutOpen}
          onClose={() => setAboutOpen(false)}
          title={t(lang, "header.aboutFull")}
          maxWidth="max-w-2xl"
        >
          <AboutModalContent lang={lang} />
        </Modal>
      </div>
    );
  }

  // Фаза 2: Экран анализа с анимированным загрузчиком
  if (phase === "analyzing") {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-4 bg-[#FBF9F5] dark:bg-[#0B0B0D] text-[#1A1918] dark:text-[#F5F5F7]">
        <Card className="w-full max-w-md p-8 sm:p-10 flex flex-col items-center text-center space-y-6 animate-fade-up shadow-sm">
          <div className="flex items-center gap-2 text-xs font-medium text-[#78716C] dark:text-[#8E8E93]">
            <Waypoints className="w-4 h-4 text-[#E5484D]" aria-hidden="true" />
            <span className="font-editorial text-sm font-semibold text-[#1A1918] dark:text-[#F5F5F7]">
              TRACE Lite
            </span>
            {analyzingSource && (
              <>
                <span aria-hidden="true">·</span>
                <span className="truncate max-w-[200px]">{analyzingSource}</span>
              </>
            )}
          </div>

          <KineticTraceLoader
            value={analyzeProgress}
            label={getAnalyzeStageText(analyzeProgress, lang)}
            sublabel={t(lang, "analyze.sublabel")}
          />
        </Card>
      </div>
    );
  }

  // Фаза 3: Основная консоль расследований
  return (
    <div className="min-h-screen flex flex-col bg-[#FBF9F5] dark:bg-[#0B0B0D] text-[#1A1918] dark:text-[#F5F5F7] transition-colors duration-200">
      {/* Скрытый input для быстрой загрузки CSV */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".csv,text/csv"
        onChange={handleFileInputChange}
        className="hidden"
        aria-label={t(lang, "tx.uploadBtn")}
      />

      {/* Мягкая полупрозрачная шапка с backdrop-blur-md */}
      <header className="sticky top-0 z-30 h-14 bg-white/85 dark:bg-[#131316]/85 backdrop-blur-md border-b border-[#EAE6DF] dark:border-[#232329] shrink-0">
        <div className="max-w-[1440px] mx-auto h-full px-4 lg:px-6 flex items-center justify-between gap-3">
          {/* Слева: бренд */}
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-6 h-6 rounded-md bg-[#111113] dark:bg-[#F5F5F7] flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <Waypoints className="w-3.5 h-3.5 text-white dark:text-[#0B0B0D]" />
            </div>
            <span className="font-editorial font-semibold text-base tracking-tight text-[#1A1918] dark:text-[#F5F5F7] whitespace-nowrap">
              TRACE Lite
            </span>
            <span className="hidden 2xl:inline text-xs text-[#78716C] dark:text-[#8E8E93] truncate">
              {t(lang, "brand.subtitle")}
            </span>
          </div>

          {/* Центр: статус API + What-If калибратор порога + экспорт L2-досье смены */}
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            {bundle && (
              <div
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-medium bg-[#F5F4F0] dark:bg-[#1A1A1F] border border-[#EAE6DF] dark:border-[#232329] text-[#57534E] dark:text-[#8E8E93] whitespace-nowrap shrink-0"
                title={isApiMode ? t(lang, "header.apiTitle") : t(lang, "header.offlineDemoTitle")}
              >
                <span
                  aria-hidden="true"
                  className={cx(
                    "w-2 h-2 rounded-full shrink-0",
                    isApiMode ? "bg-[#30A46C]" : "bg-[#78716C] dark:bg-[#8E8E93]"
                  )}
                />
                <span>{isApiMode ? t(lang, "header.api") : t(lang, "header.offlineDemo")}</span>
              </div>
            )}

            {bundle && (
              <button
                type="button"
                onClick={() => setCalibratorOpen(true)}
                className={cx(
                  "hidden md:inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-medium border transition-all duration-150 active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0 tabular-nums",
                  riskThreshold !== 70
                    ? "bg-[#E5484D]/10 border-[#E5484D]/40 text-[#E5484D]"
                    : "bg-[#F5F4F0] dark:bg-[#1A1A1F] border-[#EAE6DF] dark:border-[#232329] text-[#1A1918] dark:text-[#F5F5F7] hover:border-[#D6D3D1] dark:hover:border-[#3A3A44]"
                )}
                title={lang === "en" ? "What-If risk threshold simulator" : lang === "kz" ? "What-If тәуекел шегінің калибраторы" : "What-If калибратор порога риска"}
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#E5484D] shrink-0" aria-hidden="true" />
                <span>
                  {lang === "en" ? `Threshold ≥ ${riskThreshold}` : lang === "kz" ? `Шек ≥ ${riskThreshold}` : `Порог ≥ ${riskThreshold}`}
                </span>
                <span className="hidden lg:inline text-[#78716C] dark:text-[#8E8E93]">·</span>
                <span className="hidden lg:inline text-[#57534E] dark:text-[#D1D1D6]">
                  {formatInt(transactions.filter((tx) => (Number(tx.risk_score) || 0) >= riskThreshold).length)}
                </span>
              </button>
            )}

            {bundle && (
              <button
                type="button"
                onClick={() => setCryptoOpen(true)}
                className="hidden lg:inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-medium bg-[#F5F4F0] dark:bg-[#1A1A1F] border border-[#EAE6DF] dark:border-[#232329] text-[#1A1918] dark:text-[#F5F5F7] hover:border-[#E5484D]/50 hover:text-[#E5484D] transition-all duration-150 active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0"
                title={lang === "en" ? "Blockchain module: Bank to USDT correlation" : lang === "kz" ? "Блокчейн-модуль: Банк ↔ USDT байланысы" : "Блокчейн-модуль: связь банковских счетов и USDT-кошельков"}
              >
                <Coins className="w-3.5 h-3.5 text-[#E5484D] shrink-0" aria-hidden="true" />
                <span>{lang === "en" ? "Crypto Bridge" : lang === "kz" ? "Крипто-көпір" : "Крипто-мост"}</span>
              </button>
            )}

            {bundle && (
              <button
                type="button"
                onClick={() => exportShiftDossierHtml({ bundle, reviews, threshold: riskThreshold, lang })}
                className="hidden md:inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-medium bg-[#F5F4F0] dark:bg-[#1A1A1F] border border-[#EAE6DF] dark:border-[#232329] text-[#1A1918] dark:text-[#F5F5F7] hover:border-[#E5484D]/50 hover:text-[#E5484D] transition-all duration-150 active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0"
                title={lang === "en" ? "Export printable L2 shift dossier (HTML/PDF)" : lang === "kz" ? "L2 ауысым досьесін экспорттау (HTML/PDF)" : "Скачать печатное досье смены для L2 (HTML/PDF)"}
              >
                <FileText className="w-3.5 h-3.5 text-[#E5484D] shrink-0" aria-hidden="true" />
                <span>{lang === "en" ? "L2 Dossier" : lang === "kz" ? "L2 Досье" : "Досье L2"}</span>
              </button>
            )}
          </div>

          {/* Справа (desktop / tablet >= 768px) */}
          <div className="hidden md:flex items-center gap-1.5 lg:gap-2 shrink-0">
            {bundle && (
              <button
                type="button"
                onClick={() => {
                  setCmdQuery("");
                  setCmdOpen(true);
                }}
                title={t(lang, "cmd.btn")}
                aria-label={t(lang, "cmd.btn")}
                className="inline-flex items-center justify-center h-9 w-9 rounded-lg border border-[#EAE6DF] dark:border-[#232329] bg-[#F5F4F0] dark:bg-[#1A1A1F] text-[#57534E] dark:text-[#8E8E93] hover:text-[#1A1918] dark:hover:text-[#F5F5F7] hover:border-[#D6D3D1] dark:hover:border-[#3A3A44] transition-all duration-150 active:scale-[0.98] cursor-pointer shrink-0"
              >
                <Search className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>
            )}
            <LangSwitcher lang={lang} onChange={handleLangChange} />
            <ThemeToggle theme={theme} onToggle={toggleTheme} />

            <Button
              variant={streamOpen ? "outline-primary" : "secondary"}
              size="md"
              disabled={!bundle || uploading}
              onClick={() => setStreamOpen((prev) => !prev)}
              title={t(lang, "stream.title")}
              className={cx(
                streamRunning && "border-emerald-500/50 dark:border-[#30A46C]/60"
              )}
            >
              <span className="relative inline-flex items-center">
                <Radio className="w-4 h-4 shrink-0" aria-hidden="true" />
                {streamRunning && (
                  <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#30A46C] animate-pulse" />
                )}
              </span>
              <span className="hidden xl:inline">{t(lang, "stream.headerBtn")}</span>
            </Button>

            <Button
              variant="secondary"
              size="md"
              icon={Upload}
              disabled={uploading}
              onClick={() => setUploadModalOpen(true)}
              title={t(lang, "header.uploadCsv")}
            >
              <span className="hidden xl:inline">
                {uploading ? t(lang, "header.uploading") : t(lang, "header.uploadCsv")}
              </span>
            </Button>

            <Button
              variant="primary"
              size="md"
              icon={Download}
              disabled={!bundle || uploading}
              onClick={handleDownloadResults}
              title={t(lang, "header.downloadResults")}
            >
              <span className="hidden lg:inline">{t(lang, "header.downloadResults")}</span>
            </Button>

            <Button
              variant="ghost"
              size="icon"
              onClick={() => setAboutOpen(true)}
              title={t(lang, "header.aboutFull")}
              aria-label={t(lang, "header.aboutFull")}
            >
              <Info className="w-4 h-4" aria-hidden="true" />
            </Button>
          </div>

          {/* Справа (mobile < 768px): язык + тема + кнопка меню */}
          <div className="flex md:hidden items-center gap-1.5 shrink-0">
            <LangSwitcher lang={lang} onChange={handleLangChange} />
            <ThemeToggle theme={theme} onToggle={toggleTheme} />
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setMobileMenuOpen(true)}
              aria-label={t(lang, "header.openMenu")}
            >
              <MoreVertical className="w-5 h-5" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </header>

      {/* Основное содержимое */}
      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 lg:px-6 py-4 sm:py-5 space-y-4">
        {/* Ошибка загрузки CSV (прежний bundle остаётся на экране) */}
        {uploadError && (
          <Alert
            variant="error"
            title={t(lang, "upload.fileNotLoaded")}
            onClose={() => setUploadError(null)}
          >
            <p>{uploadError.message}</p>

            {uploadError.hint && (
              <p className="mt-1.5 text-xs text-[#57534E] dark:text-[#D1D1D6]">
                <span className="font-semibold">{t(lang, "upload.hintLabel")}:</span> {uploadError.hint}
              </p>
            )}

            {uploadError.missing?.length > 0 && (
              <div className="mt-2 space-y-1">
                <div className="text-xs font-medium">{t(lang, "upload.missingCols")}</div>
                <div className="flex flex-wrap gap-1.5">
                  {uploadError.missing.map((col) => (
                    <span
                      key={col}
                      className="font-mono text-xs px-2 py-0.5 rounded bg-[#E5484D]/15 text-[#E5484D] border border-[#E5484D]/30"
                    >
                      {col}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {uploadError.found?.length > 0 && (
              <div className="mt-2 space-y-1">
                <div className="text-xs font-medium">{t(lang, "upload.foundCols")}</div>
                <div className="flex flex-wrap gap-1.5">
                  {uploadError.found.map((col) => (
                    <span
                      key={col}
                      className="font-mono text-xs px-2 py-0.5 rounded bg-[#F5F4F0] text-[#57534E] border border-[#EAE6DF] dark:bg-[#1A1A1F] dark:text-[#8E8E93] dark:border-[#232329]"
                    >
                      {col}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-3 flex flex-wrap items-center gap-2">
              {uploadError.repairedFile && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => handleFileUpload(uploadError.repairedFile, { skipValidation: true })}
                >
                  {t(lang, "upload.fixAndUpload")}
                </Button>
              )}
              <Button variant="secondary" size="sm" icon={Upload} onClick={triggerFilePicker}>
                {t(lang, "upload.chooseAnother")}
              </Button>
              <Button variant="ghost" size="sm" icon={Database} onClick={handleLoadDemo}>
                {t(lang, "upload.openDemo")}
              </Button>
            </div>
          </Alert>
        )}

        {/* Предупреждения при загрузке CSV */}
        {warnings.length > 0 && (
          <Alert
            variant="warning"
            title={t(lang, "upload.warningsTitle", { count: formatInt(summary?.skipped_rows ?? warnings.length) })}
          >
            <details className="mt-1">
              <summary className="cursor-pointer select-none text-xs font-medium hover:underline">
                {t(lang, "upload.warningsDetails")}
              </summary>
              <ul className="mt-2 space-y-1 text-xs font-mono">
                {warnings.map((w, idx) => (
                  <li key={`${w.row}-${w.column}-${idx}`}>
                    {t(lang, "upload.rowPrefix")} {w.row}: {w.column ? `${w.column} — ` : ""}
                    {w.message}
                  </li>
                ))}
              </ul>
            </details>
          </Alert>
        )}

        {bundle && (
          <>
            {/* KPI-полоса */}
            <section
              aria-label={t(lang, "kpi.aria")}
              className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4"
            >
              <KpiCard
                label={t(lang, "kpi.transactions")}
                value={formatInt(summary?.n_tx)}
                barSegments={[
                  {
                    level: "low",
                    label: t(lang, "risk.lowFull"),
                    value: summary?.tx_levels?.low ?? 0,
                  },
                  {
                    level: "medium",
                    label: t(lang, "risk.mediumFull"),
                    value: summary?.tx_levels?.medium ?? 0,
                  },
                  {
                    level: "high",
                    label: t(lang, "risk.highFull"),
                    value: summary?.tx_levels?.high ?? 0,
                  },
                ]}
                subtitle={t(lang, "kpi.txSubtitle", {
                  low: formatInt(summary?.tx_levels?.low),
                  medium: formatInt(summary?.tx_levels?.medium),
                  high: formatInt(summary?.tx_levels?.high),
                })}
              />

              <KpiCard
                label={t(lang, "kpi.accounts")}
                value={formatInt(summary?.n_accounts)}
                subtitle={t(lang, "kpi.accSubtitle", {
                  high: formatInt(summary?.acc_levels?.high),
                })}
              />

              <KpiCard
                label={t(lang, "kpi.totalAmount")}
                value={formatCompactAmountLocalized(summary?.total_amount, lang)}
                subtitle={formatPeriod(summary?.period)}
              />

              <KpiCard
                accent
                label={t(lang, "kpi.toReview")}
                value={`${formatInt(nCases)} ${caseUnit}`}
                subtitle={summary?.ungrouped_high ? t(lang, "kpi.ungrouped", { n: summary.ungrouped_high }) : t(lang, "kpi.casesSubtitle", {
                  alerts: formatInt(summary?.tx_levels?.high),
                })}
              />
            </section>

            {/* Защита от ложных тревог (включена + просмотр удержанных переводов) */}
            <FalsePositiveGuard
              transactions={transactions}
              accounts={accounts}
              onOpenTx={handleOpenTx}
              lang={lang}
            />

            {/* Панель живого потока банка (реальное воспроизведение загруженных транзакций) */}
            {streamOpen && (
              <Card className="p-3.5 sm:p-4 space-y-3 border-[#EAE6DF] dark:border-[#232329] animate-fade-up">
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span
                      className={cx(
                        "w-2 h-2 rounded-full shrink-0",
                        streamRunning
                          ? "bg-[#30A46C] animate-pulse"
                          : streamCompleted
                            ? "bg-[#E5484D]"
                            : "bg-[#78716C] dark:bg-[#8E8E93]"
                      )}
                      aria-hidden="true"
                    />
                    <span className="font-editorial text-sm font-semibold text-[#1A1918] dark:text-[#F5F5F7]">
                      {t(lang, "stream.title")}
                    </span>
                    <span className="rounded-md px-1.5 py-0.5 text-[10px] font-medium bg-[#F5F4F0] text-[#57534E] border border-[#EAE6DF] dark:bg-[#1A1A1F] dark:text-[#8E8E93] dark:border-[#232329]">
                      {t(lang, "stream.badge")}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      variant={streamRunning ? "secondary" : "crimson"}
                      size="sm"
                      icon={streamRunning ? Pause : Play}
                      onClick={handleToggleStreamRun}
                    >
                      {streamRunning ? t(lang, "stream.pause") : t(lang, "stream.start")}
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={RotateCcw}
                      onClick={resetStreamState}
                      disabled={streamCursor === 0 && !streamRunning}
                    >
                      {t(lang, "stream.reset")}
                    </Button>
                    <button
                      type="button"
                      onClick={() => setStreamSpeed((s) => (s === 1 ? 2 : 1))}
                      className="h-8 px-2.5 rounded-lg border border-[#EAE6DF] dark:border-[#232329] bg-[#F5F4F0] dark:bg-[#1A1A1F] text-xs font-semibold tabular-nums text-[#1A1918] dark:text-[#F5F5F7] hover:border-[#D6D3D1] dark:hover:border-[#3A3A44] cursor-pointer"
                    >
                      {streamSpeed}×
                    </button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => {
                        setStreamRunning(false);
                        setStreamOpen(false);
                      }}
                      aria-label={t(lang, "stream.toastDismiss")}
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </Button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="h-1.5 w-full rounded-full bg-[#F5F4F0] dark:bg-[#1A1A1F] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#E5484D] transition-all duration-300"
                      style={{
                        width: `${streamTotal > 0 ? Math.round((streamCursor / streamTotal) * 100) : 0}%`,
                      }}
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#57534E] dark:text-[#8E8E93] tabular-nums">
                    <div className="flex flex-wrap items-center gap-3">
                      <span>
                        {t(lang, "stream.scanned", {
                          done: formatInt(streamCursor),
                          total: formatInt(streamTotal),
                        })}
                      </span>
                      <span className="font-medium text-[#E5484D]">
                        {t(lang, "stream.alertsFound", {
                          count: formatInt(streamAlertsCount),
                        })}
                      </span>
                      {streamCompleted && (
                        <span className="text-emerald-700 dark:text-[#30A46C] font-medium">
                          {t(lang, "stream.completed")}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setStreamWebhookOpen((prev) => !prev)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#1A1918] dark:text-[#F5F5F7] hover:text-[#E5484D] dark:hover:text-[#E5484D] cursor-pointer"
                    >
                      <span>{t(lang, "stream.webhookToggle")}</span>
                      {streamWebhookOpen ? (
                        <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                {streamLastTx && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#FAF9F6] dark:bg-[#0B0B0D] border border-[#EAE6DF] dark:border-[#232329] px-3 py-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[12px] text-[#1A1918] dark:text-[#F5F5F7]">
                      <span className="font-semibold">{streamLastTx.id}</span>
                      <span className="text-[#78716C] dark:text-[#8E8E93]">·</span>
                      <span>
                        {streamLastTx.sender} → {streamLastTx.receiver}
                      </span>
                      <span className="text-[#78716C] dark:text-[#8E8E93]">·</span>
                      <span className="font-sans font-semibold tabular-nums">
                        {formatAmount(streamLastTx.amount)}
                      </span>
                    </div>
                    <LocalizedRiskBadge
                      score={streamLastTx.risk_score}
                      level={streamLastTx.risk_level}
                      lang={lang}
                    />
                  </div>
                )}

                {streamWebhookOpen && (
                  <div className="rounded-lg bg-[#FAF9F6] dark:bg-[#0B0B0D] border border-[#EAE6DF] dark:border-[#232329] p-3 space-y-2.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[#57534E] dark:text-[#8E8E93] leading-relaxed">
                        {t(lang, "stream.webhookHint")} · <span className="font-mono text-[11px]">backend/kafka_consumer_example.py</span>
                      </p>
                      <Button
                        variant="crimson"
                        size="sm"
                        icon={pilotTestState.loading ? undefined : Zap}
                        disabled={pilotTestState.loading}
                        onClick={runLivePilotEventTest}
                      >
                        {pilotTestState.loading && <Spinner className="w-3.5 h-3.5" />}
                        {lang === "en" ? "Test live POST /api/v1/events/transaction" : "Проверить живой POST /api/v1/events/transaction"}
                      </Button>
                    </div>

                    {pilotTestState.error && (
                      <div className="rounded-md border border-[#E5484D]/30 bg-[#E5484D]/10 px-2.5 py-1.5 text-[11px] text-[#E5484D]">
                        {pilotTestState.error}
                      </div>
                    )}

                    {pilotTestState.result && (
                      <div className="rounded-md border border-emerald-500/30 bg-emerald-500/[0.06] px-2.5 py-2 space-y-1 text-[11px]">
                        <div className="flex flex-wrap items-center justify-between gap-2 font-semibold text-emerald-700 dark:text-[#30A46C]">
                          <span>LIVE API OK · {pilotTestState.result.transaction_id} · score {pilotTestState.result.risk_score}/100 ({pilotTestState.result.suggested_action})</span>
                          <span className="font-mono tabular-nums">{pilotTestState.ms} ms</span>
                        </div>
                        <div className="text-[#57534E] dark:text-[#D1D1D6]">
                          {(pilotTestState.result.reasons || []).slice(0, 2).join(" · ")}
                        </div>
                      </div>
                    )}

                    <pre className="overflow-x-auto rounded-md bg-white dark:bg-[#131316] border border-[#EAE6DF] dark:border-[#232329] p-2.5 font-mono text-[11px] text-[#1A1918] dark:text-[#D1D1D6]">
                      {JSON.stringify(
                        {
                          transaction_id: (streamLastTx || streamTransactions[0])?.id || "T000001",
                          timestamp: (streamLastTx || streamTransactions[0])?.ts || "2026-11-10T21:10:00Z",
                          sender_account: (streamLastTx || streamTransactions[0])?.sender || "ACC0217",
                          receiver_account: (streamLastTx || streamTransactions[0])?.receiver || "ACC0223",
                          amount: (streamLastTx || streamTransactions[0])?.amount ?? 0,
                          channel: (streamLastTx || streamTransactions[0])?.channel || "mobile",
                          city: (streamLastTx || streamTransactions[0])?.city || "Almaty",
                          sender_age_days: (streamLastTx || streamTransactions[0])?.sender_age_days ?? 0,
                        },
                        null,
                        2
                      )}
                    </pre>
                  </div>
                )}
              </Card>
            )}

            {/* Вкладки: mobile (сегмент grid-cols-3 без конфликта со sticky-шапкой дела) */}
            <nav
              aria-label={t(lang, "tab.aria")}
              className="sm:hidden -mx-4 px-4 py-2 bg-[#FBF9F5] dark:bg-[#0B0B0D] border-b border-[#EAE6DF] dark:border-[#232329]"
            >
              <div className="grid grid-cols-3 rounded-lg border border-[#EAE6DF] dark:border-[#232329] overflow-hidden bg-white dark:bg-[#131316]">
                {tabs.map((tab, idx) => {
                  const active = activeTab === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => handleSelectTab(tab.key)}
                      aria-current={active ? "page" : undefined}
                      className={cx(
                        "min-h-[44px] px-2 py-1.5 flex flex-col items-center justify-center gap-0.5 text-xs font-medium transition-all duration-150 active:scale-[0.98] cursor-pointer",
                        idx > 0 && "border-l border-[#EAE6DF] dark:border-[#232329]",
                        active
                          ? "bg-[#111113] text-white dark:bg-[#F5F5F7] dark:text-[#0B0B0D]"
                          : "text-[#57534E] hover:bg-[#F5F4F0] dark:text-[#8E8E93] dark:hover:bg-[#1A1A1F]"
                      )}
                    >
                      <span className="truncate">{tab.label}</span>
                      <span
                        className={cx(
                          "text-[11px] tabular-nums",
                          active ? "opacity-75" : "text-[#78716C] dark:text-[#8E8E93]"
                        )}
                      >
                        {formatInt(tab.count)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </nav>

            {/* Вкладки: desktop */}
            <nav
              aria-label={t(lang, "tab.aria")}
              className="hidden sm:flex items-center gap-4 lg:gap-6 border-b border-[#EAE6DF] dark:border-[#232329]"
            >
              {tabs.map((tab) => {
                const active = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => handleSelectTab(tab.key)}
                    aria-current={active ? "page" : undefined}
                    className={cx(
                      "inline-flex items-center gap-2 pb-2.5 pt-1 text-sm font-medium border-b-2 -mb-px transition-all duration-150 active:scale-[0.98] cursor-pointer",
                      active
                        ? "border-[#E5484D] text-[#1A1918] dark:text-[#F5F5F7]"
                        : "border-transparent text-[#57534E] hover:text-[#1A1918] hover:border-[#D6D3D1] dark:text-[#8E8E93] dark:hover:text-[#F5F5F7] dark:hover:border-[#3A3A44]"
                    )}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={cx(
                        "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium tabular-nums",
                        active
                          ? "bg-[#E5484D]/10 text-[#E5484D]"
                          : "bg-[#F5F4F0] text-[#57534E] dark:bg-[#1A1A1F] dark:text-[#8E8E93]"
                      )}
                    >
                      {formatInt(tab.count)}
                    </span>
                  </button>
                );
              })}
              <div className="ml-auto pb-1.5">
                <TransferCheck key={bundle.dataset_id} bundle={bundle} lang={lang} />
              </div>
            </nav>
            <div className="sm:hidden flex justify-end">
              <TransferCheck key={bundle.dataset_id} bundle={bundle} lang={lang} />
            </div>

            {/* Содержимое активной вкладки */}
            {activeTab === "cases" && (
              <CaseView key={bundle.dataset_id}
                bundle={bundle}
                selectedCaseId={selectedCaseId}
                onSelectCase={handleSelectCase}
                reviews={reviews}
                onSaveReview={handleSaveReview}
                onOpenAccount={handleOpenAccount}
                onOpenTx={handleOpenTx}
                onOpenMediumTx={handleOpenMediumTx}
                lang={lang}
              />
            )}

            {activeTab === "transactions" && (
              <section className="space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="font-editorial text-xl font-semibold text-[#1A1918] dark:text-[#F5F5F7]">
                    {t(lang, "tx.title")}
                  </h2>
                  <span className="text-xs text-[#78716C] dark:text-[#8E8E93] tabular-nums">
                    {t(lang, "tx.shown", {
                      shown: formatInt(filteredTransactions.length),
                      total: formatInt(transactions.length),
                    })}
                  </span>
                </div>

                {/* Компактный блок загрузки CSV над таблицей */}
                <Card className="p-3.5 sm:p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="text-xs sm:text-sm text-[#57534E] dark:text-[#8E8E93]">
                      {t(lang, "tx.uploadHint")}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        variant="primary"
                        size="sm"
                        icon={Upload}
                        disabled={uploading}
                        onClick={triggerFilePicker}
                      >
                        {uploading ? t(lang, "header.uploading") : t(lang, "tx.uploadBtn")}
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={txDropzoneOpen ? ChevronUp : ChevronDown}
                        onClick={() => setTxDropzoneOpen((prev) => !prev)}
                      >
                        {txDropzoneOpen ? t(lang, "tx.hideDropzone") : t(lang, "tx.dropFile")}
                      </Button>
                    </div>
                  </div>

                  {txDropzoneOpen && (
                    <Dropzone
                lang={lang}
                      onFileSelect={handleFileUpload}
                      onLoadDemo={handleLoadDemo}
                      loading={uploading}
                    />
                  )}
                </Card>

                {/* Фильтры Транзакций */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="relative flex-1 max-w-md">
                    <Search
                      className="w-4 h-4 text-[#78716C] dark:text-[#8E8E93] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={txSearch}
                      onChange={(e) => setTxSearch(e.target.value)}
                      placeholder={t(lang, "tx.searchPlaceholder")}
                      aria-label={t(lang, "tx.searchPlaceholder")}
                      className="w-full min-h-[44px] sm:min-h-[36px] pl-9 pr-8 rounded-lg border border-[#EAE6DF] dark:border-[#232329] bg-white dark:bg-[#131316] text-sm text-[#1A1918] dark:text-[#F5F5F7] placeholder:text-[#78716C] dark:placeholder:text-[#8E8E93] focus:outline-none focus:ring-2 focus:ring-[#111113] dark:focus:ring-[#F5F5F7]"
                    />
                    {txSearch && (
                      <button
                        type="button"
                        onClick={() => setTxSearch("")}
                        aria-label={t(lang, "tx.clearSearch")}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#78716C] hover:text-[#1A1918] dark:text-[#8E8E93] dark:hover:text-[#F5F5F7] cursor-pointer"
                      >
                        <X className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  <LevelSegment
                    value={txLevelFilter}
                    onChange={setTxLevelFilter}
                    ariaLabel={t(lang, "tx.title")}
                    lang={lang}
                  />
                </div>

                {/* Таблица Транзакций */}
                <DataTable
                  lang={lang}
                  columns={txColumns}
                  rows={filteredTransactions}
                  pageSizeOptions={[25, 50]}
                  defaultPageSize={25}
                  onRowClick={(row) => handleOpenTx(row.id)}
                  emptyText={t(lang, "tx.empty")}
                />
              </section>
            )}

            {activeTab === "accounts" && (
              <section className="space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="font-editorial text-xl font-semibold text-[#1A1918] dark:text-[#F5F5F7]">
                    {t(lang, "acc.title")}
                  </h2>
                  <span className="text-xs text-[#78716C] dark:text-[#8E8E93] tabular-nums">
                    {t(lang, "tx.shown", {
                      shown: formatInt(filteredAccounts.length),
                      total: formatInt(accounts.length),
                    })}
                  </span>
                </div>

                {graphCommunities.length > 0 && (
                  <Card className="p-3.5 sm:p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-semibold text-[#1A1918] dark:text-[#F5F5F7]">
                        <Network className="w-4 h-4 text-[#E5484D]" aria-hidden="true" />
                        <span>
                          {lang === "en"
                            ? `Graph communities (connected components): ${graphCommunities.length} clusters`
                            : lang === "kz"
                              ? `Графтағы қауымдастықтар (байланысқан компоненттер): ${graphCommunities.length} кластер`
                              : `Сообщества в графе (связные компоненты): ${graphCommunities.length} кластеров`}
                        </span>
                      </div>
                      <span className="text-[11px] text-[#78716C] dark:text-[#8E8E93]">
                        {lang === "en" ? "Risk ≥ 60" : "Счета с риском ≥ 60"}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {graphCommunities.slice(0, 8).map((comp) => (
                        <button
                          key={comp.id}
                          type="button"
                          onClick={() =>
                            comp.caseIds[0]
                              ? handleSelectCase(comp.caseIds[0])
                              : handleOpenAccount(comp.members[0])
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#EAE6DF] dark:border-[#232329] bg-[#FAF9F6] dark:bg-[#0B0B0D] px-2.5 py-1.5 text-xs hover:border-[#E5484D]/50 transition-colors cursor-pointer"
                        >
                          <span className="font-mono font-semibold text-[#E5484D]">{comp.id}</span>
                          <span className="text-[#1A1918] dark:text-[#F5F5F7] tabular-nums">
                            {comp.members.length} {lang === "en" ? "acc" : "сч."}
                          </span>
                          {comp.caseIds.length > 0 && (
                            <span className="text-[11px] text-[#78716C] dark:text-[#8E8E93]">
                              · {comp.caseIds.slice(0, 2).join(", ")}
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  </Card>
                )}

                {/* Фильтры Счетов */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="relative flex-1 max-w-md">
                    <Search
                      className="w-4 h-4 text-[#78716C] dark:text-[#8E8E93] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={accSearch}
                      onChange={(e) => setAccSearch(e.target.value)}
                      placeholder={t(lang, "acc.searchPlaceholder")}
                      aria-label={t(lang, "acc.searchPlaceholder")}
                      className="w-full min-h-[44px] sm:min-h-[36px] pl-9 pr-8 rounded-lg border border-[#EAE6DF] dark:border-[#232329] bg-white dark:bg-[#131316] text-sm text-[#1A1918] dark:text-[#F5F5F7] placeholder:text-[#78716C] dark:placeholder:text-[#8E8E93] focus:outline-none focus:ring-2 focus:ring-[#111113] dark:focus:ring-[#F5F5F7]"
                    />
                    {accSearch && (
                      <button
                        type="button"
                        onClick={() => setAccSearch("")}
                        aria-label={t(lang, "tx.clearSearch")}
                        className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#78716C] hover:text-[#1A1918] dark:text-[#8E8E93] dark:hover:text-[#F5F5F7] cursor-pointer"
                      >
                        <X className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  <LevelSegment
                    value={accLevelFilter}
                    onChange={setAccLevelFilter}
                    ariaLabel={t(lang, "acc.title")}
                    lang={lang}
                  />
                </div>

                {/* Таблица Счетов */}
                <DataTable
                  lang={lang}
                  columns={accountColumns}
                  rows={filteredAccounts}
                  pageSizeOptions={[25, 50]}
                  defaultPageSize={25}
                  onRowClick={(row) => handleOpenAccount(row.id)}
                  emptyText={t(lang, "acc.empty")}
                />
              </section>
            )}
          </>
        )}
      </main>

      {/* Футер */}
      <footer className="mt-8 border-t border-[#EAE6DF] dark:border-[#232329] bg-white/70 dark:bg-[#131316]/70">
        <div className="max-w-[1440px] mx-auto px-4 lg:px-6 py-4 flex items-center justify-end text-xs text-[#78716C] dark:text-[#8E8E93]">
          <button
            type="button"
            onClick={() => setAboutOpen(true)}
            className="text-right font-medium text-[#1A1918] dark:text-[#F5F5F7] hover:text-[#E5484D] dark:hover:text-[#E5484D] transition-colors whitespace-nowrap cursor-pointer"
          >
            {t(lang, "footer.rulesLink")}
          </button>
        </div>
      </footer>

      {/* Модалка загрузки другого CSV */}
      <Modal
        open={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        title={t(lang, "header.uploadCsv")}
        maxWidth="max-w-xl"
      >
        <div className="space-y-4">
          <Dropzone
                lang={lang}
            onFileSelect={handleFileUpload}
            onLoadDemo={handleLoadDemo}
            loading={uploading}
          />
          <p className="text-xs text-[#78716C] dark:text-[#8E8E93] text-center">
            {t(lang, "upload.modalHint")}
          </p>
        </div>
      </Modal>

      {/* Мобильное меню действий (< 768px) */}
      <Modal
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        title={t(lang, "header.actions")}
        maxWidth="max-w-sm"
      >
        <div className="space-y-3">
          {bundle && (
            <div className="rounded-lg bg-[#F5F4F0] dark:bg-[#1A1A1F] border border-[#EAE6DF] dark:border-[#232329] p-3 text-xs space-y-1">
              <div className="font-medium text-[#1A1918] dark:text-[#F5F5F7] truncate">
                {localizeFileName(bundle.file_name || "transactions.csv", lang)}
              </div>
              <div className="text-[#57534E] dark:text-[#8E8E93] tabular-nums">
                {formatInt(summary?.n_tx)} {t(lang, "header.rows")} ·{" "}
                {isApiMode ? t(lang, "header.api") : t(lang, "header.offlineDemo")}
              </div>
            </div>
          )}

          <div className="flex flex-col gap-2">
            <Button
              variant="secondary"
              size="lg"
              icon={Search}
              disabled={!bundle}
              onClick={() => {
                setMobileMenuOpen(false);
                setCmdQuery("");
                setCmdOpen(true);
              }}
              className="w-full justify-start"
            >
              {t(lang, "cmd.btn")}
            </Button>

            <Button
              variant="secondary"
              size="lg"
              icon={SlidersHorizontal}
              disabled={!bundle}
              onClick={() => {
                setMobileMenuOpen(false);
                setCalibratorOpen(true);
              }}
              className="w-full justify-start"
            >
              {lang === "en" ? `What-If Threshold (≥ ${riskThreshold})` : lang === "kz" ? `What-If шегі (≥ ${riskThreshold})` : `Калибратор порога (≥ ${riskThreshold})`}
            </Button>

            <Button
              variant="secondary"
              size="lg"
              icon={Coins}
              disabled={!bundle}
              onClick={() => {
                setMobileMenuOpen(false);
                setCryptoOpen(true);
              }}
              className="w-full justify-start"
            >
              {lang === "en" ? "Crypto Bridge (USDT)" : lang === "kz" ? "Крипто-көпір (USDT)" : "Крипто-мост (USDT)"}
            </Button>

            <Button
              variant="secondary"
              size="lg"
              icon={FileText}
              disabled={!bundle}
              onClick={() => {
                setMobileMenuOpen(false);
                exportShiftDossierHtml({ bundle, reviews, threshold: riskThreshold, lang });
              }}
              className="w-full justify-start"
            >
              {lang === "en" ? "Export L2 Shift Dossier" : lang === "kz" ? "L2 ауысым досьесін жүктеу" : "Скачать досье смены L2"}
            </Button>

            <Button
              variant="secondary"
              size="lg"
              icon={Radio}
              disabled={!bundle || uploading}
              onClick={() => {
                setMobileMenuOpen(false);
                setStreamOpen((prev) => !prev);
              }}
              className="w-full justify-start"
            >
              {t(lang, "stream.title")}
            </Button>

            <Button
              variant="secondary"
              size="lg"
              icon={Upload}
              disabled={uploading}
              onClick={() => {
                setMobileMenuOpen(false);
                setUploadModalOpen(true);
              }}
              className="w-full justify-start"
            >
              {uploading ? t(lang, "header.uploading") : t(lang, "header.uploadCsv")}
            </Button>

            <Button
              variant="secondary"
              size="lg"
              icon={Database}
              disabled={uploading}
              onClick={handleLoadDemo}
              className="w-full justify-start"
            >
              {t(lang, "upload.openDemo")}
            </Button>

            <Button
              variant="primary"
              size="lg"
              icon={Download}
              disabled={!bundle || uploading}
              onClick={handleDownloadResults}
              className="w-full justify-start"
            >
              {t(lang, "header.downloadResults")}
            </Button>

            <Button
              variant="ghost"
              size="lg"
              icon={Info}
              onClick={() => {
                setMobileMenuOpen(false);
                setAboutOpen(true);
              }}
              className="w-full justify-start"
            >
              {t(lang, "header.aboutFull")}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Модалка деталей транзакции */}
      <Modal
        open={Boolean(selectedTxId)}
        onClose={handleCloseTxModal}
        title={t(lang, "modal.txTitle", { id: selectedTx?.id || selectedTxId || "" })}
        maxWidth="max-w-2xl"
      >
        {!selectedTx ? (
          <p className="text-sm text-[#57534E] dark:text-[#8E8E93]">
            {t(lang, "modal.txNotFound", { id: selectedTxId })}
          </p>
        ) : (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EAE6DF] dark:border-[#232329]">
              <div className="space-y-0.5">
                <div className="text-xs text-[#57534E] dark:text-[#8E8E93]">
                  {t(lang, "modal.txAmount")}
                </div>
                <div className="text-2xl font-semibold tabular-nums text-[#1A1918] dark:text-[#F5F5F7]">
                  {formatAmount(selectedTx.amount)}
                </div>
              </div>
              <LocalizedRiskBadge
                score={selectedTx.risk_score}
                level={selectedTx.risk_level}
                lang={lang}
              />
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div className="rounded-lg bg-[#F5F4F0] dark:bg-[#1A1A1F] p-3">
                <dt className="text-xs text-[#57534E] dark:text-[#8E8E93]">
                  {t(lang, "modal.txSender")}
                </dt>
                <dd className="mt-0.5 font-mono text-[13px] font-semibold text-[#1A1918] dark:text-[#F5F5F7]">
                  {selectedTx.sender}
                </dd>
              </div>
              <div className="rounded-lg bg-[#F5F4F0] dark:bg-[#1A1A1F] p-3">
                <dt className="text-xs text-[#57534E] dark:text-[#8E8E93]">
                  {t(lang, "modal.txReceiver")}
                </dt>
                <dd className="mt-0.5 font-mono text-[13px] font-semibold text-[#1A1918] dark:text-[#F5F5F7]">
                  {selectedTx.receiver}
                </dd>
              </div>
              <div className="rounded-lg bg-[#F5F4F0] dark:bg-[#1A1A1F] p-3">
                <dt className="text-xs text-[#57534E] dark:text-[#8E8E93]">
                  {t(lang, "modal.txTime")}
                </dt>
                <dd className="mt-0.5 tabular-nums text-[#1A1918] dark:text-[#F5F5F7]">
                  {formatDateShort(selectedTx.ts)}
                </dd>
              </div>
              <div className="rounded-lg bg-[#F5F4F0] dark:bg-[#1A1A1F] p-3">
                <dt className="text-xs text-[#57534E] dark:text-[#8E8E93]">
                  {t(lang, "modal.txChannelCity")}
                </dt>
                <dd className="mt-0.5 flex items-center gap-2 text-[#1A1918] dark:text-[#F5F5F7]">
                  <ChannelCell channel={selectedTx.channel} />
                  <span className="text-[#78716C] dark:text-[#8E8E93]">·</span>
                  <span>{selectedTx.city || "—"}</span>
                </dd>
              </div>
              <div className="rounded-lg bg-[#F5F4F0] dark:bg-[#1A1A1F] p-3">
                <dt className="text-xs text-[#57534E] dark:text-[#8E8E93]">
                  {t(lang, "modal.txSenderAge")}
                </dt>
                <dd className="mt-0.5 tabular-nums text-[#1A1918] dark:text-[#F5F5F7]">
                  {formatInt(selectedTx.sender_age_days)} {t(lang, "modal.txDays")}
                </dd>
              </div>
              <div className="rounded-lg bg-[#F5F4F0] dark:bg-[#1A1A1F] p-3">
                <dt className="text-xs text-[#57534E] dark:text-[#8E8E93]">
                  {t(lang, "modal.txLinkedCase")}
                </dt>
                <dd className="mt-0.5 text-[#1A1918] dark:text-[#F5F5F7]">
                  {selectedTx.case_id
                    ? t(lang, "tx.casePrefix", { id: selectedTx.case_id })
                    : t(lang, "modal.txNoCase")}
                </dd>
              </div>
            </dl>

            {/* Компактный граф перевода */}
            {selectedTxMiniGraph && (
              <GraphCanvas
                compact
                graph={selectedTxMiniGraph}
                title={t(lang, "modal.txTransferGraph")}
                lang={lang}
                onNodeClick={(node) => node?.id && handleOpenAccount(node.id)}
              />
            )}

            {/* Карта перемещения по Казахстану (для любых межгородских переводов) */}
            {selectedTxTravelProps && (
              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-[#57534E] dark:text-[#8E8E93]">
                  {t(lang, selectedTxTravelProps.isSuspicious ? "modal.txTravel" : "modal.txRouteNormal")}
                </h3>
                <KazakhstanTravelMap {...selectedTxTravelProps} lang={lang} />
              </div>
            )}

            {/* Все причины с баллами */}
            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-[#57534E] dark:text-[#8E8E93]">
                {t(lang, "modal.txFactors")}
              </h3>
              {Array.isArray(selectedTx.reasons) && selectedTx.reasons.length > 0 ? (
                <ul className="divide-y divide-[#E7E5E4]/70 dark:divide-[#232329] rounded-lg border border-[#EAE6DF] dark:border-[#232329]">
                  {selectedTx.reasons.map((reason, idx) => {
                    const pts = Number(reason.points) || 0;
                    return (
                      <li
                        key={`${reason.code}-${idx}`}
                        className="px-3 py-2.5 flex items-start justify-between gap-3 text-xs"
                      >
                        <span className="text-[#1A1918] dark:text-[#F5F5F7] leading-relaxed">
                          {localizeReasonText(reason, lang)}
                        </span>
                        <span
                          className={cx(
                            "font-semibold tabular-nums shrink-0",
                            pts < 0
                              ? "text-emerald-700 dark:text-[#30A46C]"
                              : "text-[#1A1918] dark:text-[#F5F5F7]"
                          )}
                        >
                          {reason.points != null && formatPoints(pts)}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-xs text-[#57534E] dark:text-[#8E8E93]">
                  {t(lang, "modal.txNoFactors")}
                </p>
              )}
            </div>

            {/* Кнопки перехода */}
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#EAE6DF] dark:border-[#232329]">
              <Button
                variant="secondary"
                size="md"
                icon={Network}
                onClick={() => handleOpenAccount(selectedTx.sender)}
              >
                {t(lang, "modal.txSenderGraph")}
              </Button>
              <Button
                variant="secondary"
                size="md"
                icon={Network}
                onClick={() => handleOpenAccount(selectedTx.receiver)}
              >
                {t(lang, "modal.txReceiverGraph")}
              </Button>
              {selectedTx.case_id && (
                <Button
                  variant="primary"
                  size="md"
                  onClick={() => handleSelectCase(selectedTx.case_id)}
                >
                  {t(lang, "modal.txOpenCase", { id: selectedTx.case_id })}
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Модалка графа счёта */}
      <Modal
        open={Boolean(accountGraphModal)}
        onClose={handleCloseAccountModal}
        title={t(lang, "modal.accTitle", { id: accountGraphModal?.accountId || "" })}
        maxWidth="max-w-4xl"
      >
        {accountGraphModal && (
          <div className="space-y-4">
            {/* Сводка по счёту */}
            {modalAccount && (
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EAE6DF] dark:border-[#232329]">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-sm font-semibold text-[#1A1918] dark:text-[#F5F5F7]">
                    {modalAccount.id}
                  </span>
                  <LocalizedRoleChip role={modalAccount.ui_role} lang={lang} />
                  <LocalizedRiskBadge
                    score={modalAccount.risk_score}
                    level={modalAccount.risk_level}
                    lang={lang}
                  />
                  {modalAccount.short_history && <ShortHistoryBadge />}
                </div>

                {Array.isArray(modalAccount.case_ids) && modalAccount.case_ids.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {modalAccount.case_ids.map((cid) => (
                      <Button
                        key={cid}
                        variant="outline-primary"
                        size="sm"
                        onClick={() => handleSelectCase(cid)}
                      >
                        {t(lang, "tx.casePrefix", { id: cid })}
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </Button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {modalAccount && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div className="rounded-lg bg-[#F5F4F0] dark:bg-[#1A1A1F] p-2.5">
                  <div className="text-[#57534E] dark:text-[#8E8E93]">
                    {t(lang, "modal.accIncoming")}
                  </div>
                  <div className="mt-0.5 font-semibold tabular-nums text-[#1A1918] dark:text-[#F5F5F7]">
                    {formatInt(modalAccount.in_tx)} {t(lang, "case.opsUnit")} ·{" "}
                    {formatAmount(modalAccount.in_sum)}
                  </div>
                </div>
                <div className="rounded-lg bg-[#F5F4F0] dark:bg-[#1A1A1F] p-2.5">
                  <div className="text-[#57534E] dark:text-[#8E8E93]">
                    {t(lang, "modal.accOutgoing")}
                  </div>
                  <div className="mt-0.5 font-semibold tabular-nums text-[#1A1918] dark:text-[#F5F5F7]">
                    {formatInt(modalAccount.out_tx)} {t(lang, "case.opsUnit")} ·{" "}
                    {formatAmount(modalAccount.out_sum)}
                  </div>
                </div>
                <div className="rounded-lg bg-[#F5F4F0] dark:bg-[#1A1A1F] p-2.5">
                  <div className="text-[#57534E] dark:text-[#8E8E93]">
                    {t(lang, "modal.accAge")}
                  </div>
                  <div className="mt-0.5 font-semibold tabular-nums text-[#1A1918] dark:text-[#F5F5F7]">
                    {formatInt(modalAccount.age_days)} {t(lang, "modal.txDays")}
                  </div>
                </div>
                <div className="rounded-lg bg-[#F5F4F0] dark:bg-[#1A1A1F] p-2.5">
                  <div className="text-[#57534E] dark:text-[#8E8E93]">
                    {t(lang, "modal.accCases")}
                  </div>
                  <div className="mt-0.5 font-semibold tabular-nums text-[#1A1918] dark:text-[#F5F5F7]">
                    {modalAccount.case_ids?.length
                      ? modalAccount.case_ids.join(", ")
                      : t(lang, "modal.accNone")}
                  </div>
                </div>
              </div>
            )}

            {accountGraphError && (
              <Alert variant="error" title={t(lang, "modal.accGraphError")}>
                {accountGraphError}
              </Alert>
            )}

            <GraphCanvas
              graph={activeAccountGraph}
              loading={accountGraphLoading}
              title={t(lang, "modal.accConnections", { id: accountGraphModal.accountId })}
              depth={accountGraphModal.depth}
              txById={txMap}
              lang={lang}
              onDepthChange={(nextDepth) =>
                setAccountGraphModal((prev) =>
                  prev ? { ...prev, depth: nextDepth } : null
                )
              }
              selectedNodeId={accountGraphModal.accountId}
              onNodeClick={(node) => {
                if (node?.id && node.id !== accountGraphModal.accountId) {
                  handleOpenAccount(node.id);
                }
              }}
              onEdgeClick={(edge) => {
                const txId = edge?.tx_ids?.[0];
                if (txId) handleOpenTx(txId);
              }}
            />

            {/* Причины по счёту */}
            {modalAccount &&
              Array.isArray(modalAccount.reasons) &&
              modalAccount.reasons.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-[#57534E] dark:text-[#8E8E93]">
                    {t(lang, "modal.accFactors")}
                  </h3>
                  <ul className="divide-y divide-[#E7E5E4]/70 dark:divide-[#232329] rounded-lg border border-[#EAE6DF] dark:border-[#232329]">
                    {modalAccount.reasons.map((reason, idx) => {
                      const pts = Number(reason.points) || 0;
                      return (
                        <li
                          key={`${reason.code}-${idx}`}
                          className="px-3 py-2 flex items-start justify-between gap-3 text-xs"
                        >
                          <span className="text-[#1A1918] dark:text-[#F5F5F7] leading-relaxed">
                            {localizeReasonText(reason, lang)}
                          </span>
                          <span
                            className={cx(
                              "font-semibold tabular-nums shrink-0",
                              pts < 0
                                ? "text-emerald-700 dark:text-[#30A46C]"
                                : "text-[#1A1918] dark:text-[#F5F5F7]"
                            )}
                          >
                            {reason.points != null && formatPoints(pts)}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
          </div>
        )}
      </Modal>

      {/* Всплывающие уведомления живого потока с предложениями действий */}
      {streamToasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed bottom-20 md:bottom-4 right-4 z-40 w-[calc(100vw-2rem)] max-w-sm space-y-2.5 pointer-events-none"
        >
          {streamToasts.map((item) => {
            const { toastId, tx, linkedCase, suggestionKey } = item;
            const targetCaseId = linkedCase?.id || tx.case_id || null;
            const isFlagged = Boolean(targetCaseId && reviews?.[targetCaseId]?.status === "flagged");
            const topReason =
              localizeReasonText(linkedCase?.top_reasons?.[0] || tx.reasons?.[0], lang) ||
              t(lang, "tx.noDeviations");

            return (
              <div
                key={toastId}
                className="pointer-events-auto rounded-xl border border-[#E5484D]/40 bg-white/95 dark:bg-[#131316]/95 backdrop-blur-md shadow-lg p-3.5 space-y-2.5 animate-fade-up"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#E5484D]">
                    <Radio className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{t(lang, "stream.toastTitle")}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDismissToast(toastId)}
                    aria-label={t(lang, "stream.toastDismiss")}
                    className="p-0.5 text-[#78716C] hover:text-[#1A1918] dark:text-[#8E8E93] dark:hover:text-[#F5F5F7] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>

                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#1A1918] dark:text-[#F5F5F7] leading-snug">
                      {linkedCase
                        ? `${linkedCase.id} · ${localizeCaseTitle(linkedCase, lang)}`
                        : `${tx.id} · ${formatAmount(tx.amount)}`}
                    </div>
                    <div className="mt-0.5 font-mono text-xs text-[#57534E] dark:text-[#D1D1D6] truncate">
                      {tx.sender} → {tx.receiver} · {formatAmount(tx.amount)}
                    </div>
                  </div>
                  <LocalizedRiskBadge
                    score={linkedCase?.score ?? tx.risk_score}
                    level={linkedCase?.risk_level ?? tx.risk_level}
                    lang={lang}
                  />
                </div>

                <p className="text-xs text-[#57534E] dark:text-[#8E8E93] line-clamp-2 leading-relaxed">
                  {topReason}
                </p>

                <div className="rounded-lg bg-[#FAF9F6] dark:bg-[#1A1A1F] border border-[#EAE6DF] dark:border-[#232329] px-2.5 py-2 text-[11px] leading-relaxed text-[#57534E] dark:text-[#D1D1D6]">
                  {t(lang, suggestionKey)}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      if (targetCaseId) {
                        handleSelectCase(targetCaseId);
                      } else {
                        handleOpenTx(tx.id);
                      }
                      handleDismissToast(toastId);
                    }}
                  >
                    {targetCaseId ? t(lang, "stream.toastOpenCase", { id: targetCaseId }) : t(lang, "stream.toastOpenTx")}
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Button>

                  {targetCaseId && (
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={isFlagged ? CheckCircle2 : Flag}
                      disabled={isFlagged}
                      onClick={() => {
                        handleSaveReview(targetCaseId, {
                          status: "flagged",
                          note: reviews?.[targetCaseId]?.note || "",
                        });
                      }}
                    >
                      {isFlagged ? t(lang, "stream.toastFlagged") : t(lang, "stream.toastFlag")}
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Command Palette (⌘K / Ctrl+K) */}
      <Modal
        open={cmdOpen}
        onClose={() => {
          setCmdOpen(false);
          setCmdQuery("");
        }}
        title={t(lang, "cmd.btn")}
        maxWidth="max-w-xl"
      >
        {(() => {
          const q = cmdQuery.trim().toLowerCase();
          const matchedCases = cases
            .filter((c) => {
              if (!q) return true;
              const title = localizeCaseTitle(c, lang).toLowerCase();
              return (
                String(c.id || "").toLowerCase().includes(q) ||
                title.includes(q) ||
                (Array.isArray(c.accounts) &&
                  c.accounts.some((a) => String(a).toLowerCase().includes(q)))
              );
            })
            .slice(0, 5);
          const matchedAccounts = accounts
            .filter((a) => (!q ? true : String(a.id || "").toLowerCase().includes(q)))
            .slice(0, 5);
          const matchedTxs = transactions
            .filter((tx) => {
              if (!q) return true;
              return (
                String(tx.id || "").toLowerCase().includes(q) ||
                String(tx.sender || "").toLowerCase().includes(q) ||
                String(tx.receiver || "").toLowerCase().includes(q)
              );
            })
            .slice(0, 5);
          const quickActions = [
            {
              id: "stream",
              label: t(lang, "cmd.actStream"),
              Icon: Radio,
              run: () => setStreamOpen((prev) => !prev),
            },
            {
              id: "upload",
              label: t(lang, "cmd.actUpload"),
              Icon: Upload,
              run: () => setUploadModalOpen(true),
            },
            {
              id: "download",
              label: t(lang, "cmd.actDownload"),
              Icon: Download,
              run: () => handleDownloadResults(),
            },
            {
              id: "theme",
              label: t(lang, "cmd.actTheme"),
              Icon: Sparkles,
              run: () => toggleTheme(),
            },
          ].filter((act) => (!q ? true : act.label.toLowerCase().includes(q)));

          const hasAny =
            matchedCases.length > 0 ||
            matchedAccounts.length > 0 ||
            matchedTxs.length > 0 ||
            quickActions.length > 0;

          return (
            <div className="space-y-3.5">
              <div className="relative">
                <Search
                  className="w-4 h-4 text-[#78716C] dark:text-[#8E8E93] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  autoFocus
                  value={cmdQuery}
                  onChange={(e) => setCmdQuery(e.target.value)}
                  placeholder={t(lang, "cmd.placeholder")}
                  className="w-full h-10 pl-9 pr-3 rounded-lg border border-[#EAE6DF] dark:border-[#232329] bg-[#FAF9F6] dark:bg-[#0B0B0D] text-sm text-[#1A1918] dark:text-[#F5F5F7] placeholder:text-[#78716C] dark:placeholder:text-[#8E8E93] focus:outline-none focus:ring-2 focus:ring-[#E5484D]/50"
                />
              </div>

              {!hasAny ? (
                <div className="py-6 text-center text-xs text-[#78716C] dark:text-[#8E8E93]">
                  {t(lang, "cmd.empty")}
                </div>
              ) : (
                <div className="space-y-3 max-h-[55vh] overflow-y-auto pr-0.5">
                  {matchedCases.length > 0 && (
                    <div className="space-y-1">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-[#78716C] dark:text-[#8E8E93] px-1">
                        {t(lang, "cmd.cases")}
                      </div>
                      {matchedCases.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            handleSelectCase(c.id);
                            setCmdOpen(false);
                            setCmdQuery("");
                          }}
                          className="w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs hover:bg-[#F5F4F0] dark:hover:bg-[#1A1A1F] transition-colors cursor-pointer"
                        >
                          <div className="min-w-0 truncate">
                            <span className="font-mono font-semibold text-[#1A1918] dark:text-[#F5F5F7] mr-2">
                              {c.id}
                            </span>
                            <span className="text-[#57534E] dark:text-[#D1D1D6]">
                              {localizeCaseTitle(c, lang)}
                            </span>
                          </div>
                          <LocalizedRiskBadge score={c.score} level={c.risk_level} lang={lang} />
                        </button>
                      ))}
                    </div>
                  )}

                  {matchedAccounts.length > 0 && (
                    <div className="space-y-1">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-[#78716C] dark:text-[#8E8E93] px-1">
                        {t(lang, "cmd.accounts")}
                      </div>
                      {matchedAccounts.map((acc) => (
                        <button
                          key={acc.id}
                          type="button"
                          onClick={() => {
                            handleOpenAccount(acc.id);
                            setCmdOpen(false);
                            setCmdQuery("");
                          }}
                          className="w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs hover:bg-[#F5F4F0] dark:hover:bg-[#1A1A1F] transition-colors cursor-pointer"
                        >
                          <span className="font-mono font-semibold text-[#1A1918] dark:text-[#F5F5F7]">
                            {acc.id}
                          </span>
                          <LocalizedRiskBadge
                            score={acc.risk_score}
                            level={acc.risk_level}
                            lang={lang}
                          />
                        </button>
                      ))}
                    </div>
                  )}

                  {matchedTxs.length > 0 && (
                    <div className="space-y-1">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-[#78716C] dark:text-[#8E8E93] px-1">
                        {t(lang, "cmd.transactions")}
                      </div>
                      {matchedTxs.map((tx) => (
                        <button
                          key={tx.id}
                          type="button"
                          onClick={() => {
                            handleOpenTx(tx.id);
                            setCmdOpen(false);
                            setCmdQuery("");
                          }}
                          className="w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs hover:bg-[#F5F4F0] dark:hover:bg-[#1A1A1F] transition-colors cursor-pointer"
                        >
                          <div className="min-w-0 truncate font-mono text-[#1A1918] dark:text-[#F5F5F7]">
                            <span className="font-semibold mr-2">{tx.id}</span>
                            <span className="text-[#57534E] dark:text-[#8E8E93]">
                              {tx.sender} → {tx.receiver}
                            </span>
                          </div>
                          <span className="font-semibold tabular-nums text-[#1A1918] dark:text-[#F5F5F7] shrink-0">
                            {formatAmount(tx.amount)}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {quickActions.length > 0 && (
                    <div className="space-y-1">
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-[#78716C] dark:text-[#8E8E93] px-1">
                        {t(lang, "cmd.actions")}
                      </div>
                      {quickActions.map((act) => (
                        <button
                          key={act.id}
                          type="button"
                          onClick={() => {
                            act.run();
                            setCmdOpen(false);
                            setCmdQuery("");
                          }}
                          className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-[#1A1918] dark:text-[#F5F5F7] hover:bg-[#F5F4F0] dark:hover:bg-[#1A1A1F] transition-colors cursor-pointer"
                        >
                          <act.Icon className="w-3.5 h-3.5 text-[#E5484D] shrink-0" aria-hidden="true" />
                          <span>{act.label}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })()}
      </Modal>

      {/* Модалка What-If калибратора порога риска */}
      <Modal
        open={calibratorOpen}
        onClose={() => setCalibratorOpen(false)}
        title={lang === "en" ? "What-If Risk Threshold Calibrator" : lang === "kz" ? "What-If тәуекел шегінің калибраторы" : "What-If калибратор порога риска"}
        maxWidth="max-w-xl"
      >
        {(() => {
          const baseAlerts = transactions.filter((tx) => (Number(tx.risk_score) || 0) >= 70).length;
          const curAlerts = transactions.filter((tx) => (Number(tx.risk_score) || 0) >= riskThreshold).length;
          const curCases = cases.filter((c) => (Number(c.score) || 0) >= riskThreshold);
          const deltaPct = baseAlerts > 0 ? Math.round(((curAlerts - baseAlerts) / baseAlerts) * 100) : 0;
          const queueRed = curAlerts > 0 ? Math.max(0, Math.round(((curAlerts - curCases.length) / curAlerts) * 1000) / 10) : 0;
          const presets = [
            { v: 60, label: lang === "en" ? "60 · Strict" : lang === "kz" ? "60 · Қатаң" : "60 · Строгий" },
            { v: 70, label: lang === "en" ? "70 · Default" : lang === "kz" ? "70 · Базалық" : "70 · Базовый" },
            { v: 80, label: lang === "en" ? "80 · L1 Focus" : lang === "kz" ? "80 · L1 фокус" : "80 · Фокус L1" },
            { v: 90, label: lang === "en" ? "90 · Critical" : lang === "kz" ? "90 · Сыни" : "90 · Критичный" },
          ];
          const byType = new Map();
          for (const c of curCases) {
            const k = c.type || "chain";
            byType.set(k, (byType.get(k) || 0) + 1);
          }

          return (
            <div className="space-y-4">
              <p className="text-xs leading-relaxed text-[#57534E] dark:text-[#8E8E93]">
                {lang === "en"
                  ? "Simulate how changing the alert threshold impacts the L1 analyst queue on the current dataset without modifying results.csv."
                  : lang === "kz"
                    ? "Ағымдағы деректерде дабыл шегін өзгерту L1-аналитик кезегіне қалай әсер ететінін тексеріңіз (results.csv өзгермейді)."
                    : "Смоделируйте, как изменение порога тревоги меняет нагрузку на очередь L1-аналитиков на текущем файле (без изменения results.csv)."}
              </p>

              <div className="rounded-xl border border-[#EAE6DF] dark:border-[#232329] bg-[#FAF9F6] dark:bg-[#0B0B0D] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#57534E] dark:text-[#8E8E93]">
                    {lang === "en" ? "Alert threshold" : lang === "kz" ? "Дабыл шегі" : "Порог тревоги"}
                  </span>
                  <span className="font-mono text-lg font-semibold text-[#E5484D] tabular-nums">
                    ≥ {riskThreshold} / 100
                  </span>
                </div>

                <input
                  type="range"
                  min={40}
                  max={95}
                  step={5}
                  value={riskThreshold}
                  onChange={(e) => setRiskThreshold(Number(e.target.value))}
                  className="w-full accent-[#E5484D] cursor-pointer"
                />

                <div className="flex flex-wrap gap-1.5">
                  {presets.map((p) => (
                    <button
                      key={p.v}
                      type="button"
                      onClick={() => setRiskThreshold(p.v)}
                      className={cx(
                        "px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer",
                        riskThreshold === p.v
                          ? "bg-[#111113] text-white border-[#111113] dark:bg-[#F5F5F7] dark:text-[#0B0B0D] dark:border-[#F5F5F7]"
                          : "bg-white text-[#57534E] border-[#EAE6DF] hover:bg-[#F5F4F0] dark:bg-[#131316] dark:text-[#8E8E93] dark:border-[#232329]"
                      )}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5 text-center">
                <div className="rounded-lg border border-[#EAE6DF] dark:border-[#232329] p-3">
                  <div className="text-[11px] text-[#78716C] dark:text-[#8E8E93]">
                    {lang === "en" ? "Alerts" : lang === "kz" ? "Дабылдар" : "Тревоги"}
                  </div>
                  <div className="mt-1 text-xl font-semibold tabular-nums text-[#E5484D]">
                    {formatInt(curAlerts)}
                  </div>
                  <div className="text-[11px] tabular-nums text-[#57534E] dark:text-[#8E8E93]">
                    {deltaPct === 0 ? "0% vs 70" : `${deltaPct > 0 ? "+" : ""}${deltaPct}% vs 70`}
                  </div>
                </div>
                <div className="rounded-lg border border-[#EAE6DF] dark:border-[#232329] p-3">
                  <div className="text-[11px] text-[#78716C] dark:text-[#8E8E93]">
                    {lang === "en" ? "Cases" : lang === "kz" ? "Істер" : "Дела"}
                  </div>
                  <div className="mt-1 text-xl font-semibold tabular-nums text-[#1A1918] dark:text-[#F5F5F7]">
                    {formatInt(curCases.length)}
                  </div>
                  <div className="text-[11px] tabular-nums text-[#57534E] dark:text-[#8E8E93]">
                    {lang === "en" ? `of ${cases.length}` : lang === "kz" ? `${cases.length} ішінен` : `из ${cases.length}`}
                  </div>
                </div>
                <div className="rounded-lg border border-[#EAE6DF] dark:border-[#232329] p-3">
                  <div className="text-[11px] text-[#78716C] dark:text-[#8E8E93]">
                    {lang === "en" ? "Queue cut" : lang === "kz" ? "Кезек азаюы" : "Сжатие очереди"}
                  </div>
                  <div className="mt-1 text-xl font-semibold tabular-nums text-emerald-700 dark:text-[#30A46C]">
                    −{queueRed}%
                  </div>
                  <div className="text-[11px] text-[#57534E] dark:text-[#8E8E93]">
                    L1 triage
                  </div>
                </div>
              </div>

              {byType.size > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {Array.from(byType.entries()).map(([typeKey, cnt]) => (
                    <span
                      key={typeKey}
                      className="rounded-md bg-[#F5F4F0] dark:bg-[#1A1A1F] border border-[#EAE6DF] dark:border-[#232329] px-2 py-1 text-xs text-[#57534E] dark:text-[#D1D1D6] tabular-nums"
                    >
                      {t(lang, `case.type.${typeKey}`)}: <strong>{cnt}</strong>
                    </span>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#EAE6DF] dark:border-[#232329]">
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={riskThreshold === 70}
                  onClick={() => setRiskThreshold(70)}
                >
                  {lang === "en" ? "Reset to 70" : lang === "kz" ? "70-ке қайтару" : "Сбросить на 70"}
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  icon={FileText}
                  onClick={() => {
                    exportShiftDossierHtml({ bundle, reviews, threshold: riskThreshold, lang });
                    setCalibratorOpen(false);
                  }}
                >
                  {lang === "en" ? `Export L2 Dossier (≥ ${riskThreshold})` : lang === "kz" ? `L2 Досье (≥ ${riskThreshold})` : `Скачать досье L2 (≥ ${riskThreshold})`}
                </Button>
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* Блокчейн-модуль: Банк <-> Крипто (USDT) */}
      <CryptoBridgeModal
        open={cryptoOpen}
        onClose={() => setCryptoOpen(false)}
        bundle={bundle}
        onSelectCase={handleSelectCase}
        onOpenAccount={handleOpenAccount}
        lang={lang}
      />

      {/* Модалка «О системе и ограничениях» */}
      <Modal
        open={aboutOpen}
        onClose={() => setAboutOpen(false)}
        title={t(lang, "header.aboutFull")}
        maxWidth="max-w-2xl"
      >
        <AboutModalContent lang={lang} />
      </Modal>
    </div>
  );
}

const ABOUT_COPY = {
  ru: {
    whatTitle: "Что делает TRACE Lite",
    whatBody:
      "TRACE Lite — помощник L1-аналитика банка. Система анализирует выгрузку переводов, рассчитывает объяснимый риск-скор для транзакций и счетов, объединяет связанные тревоги в дела и строит интерактивный граф движения средств, чтобы сократить очередь ручной проверки.",
    rulesTitle: "Правила и пороги",
    colRule: "Правило",
    colType: "Тип",
    colThreshold: "Порог / условие",
    rules: RULES_TABLE,
    limitsTitle: "Честные ограничения",
    limits: [
      "Анализ охватывает только один загруженный период без исторического контекста вне файла.",
      "В данных отсутствуют сведения KYC, идентификаторы устройств, IP-адреса и назначение платежей.",
      "Пороги откалиброваны на демонстрационном наборе; мерчанты и зарплатные переводы определяются эвристикой.",
      "ИИ-черновик справки формируется по обезличенным признакам и может ошибаться — он не является выводом.",
    ],
    ethicsTitle: "Этика и ответственность",
    ethics: [
      "Город, возраст счёта или канал никогда не формируют риск в одиночку — учитываются только вместе с поведенческими признаками.",
      "ФИО и иные персональные данные не используются; демонстрационные данные полностью вымышленные.",
      "Система лишь подсвечивает риски и роли в схеме — решение всегда принимает человек.",
    ],
  },
  kz: {
    whatTitle: "TRACE Lite не істейді",
    whatBody:
      "TRACE Lite — банк L1-аналитигінің көмекшісі. Жүйе аударымдар жүктемесін талдап, транзакциялар мен шоттарға түсіндірілетін тәуекел-скор есептейді, байланысты дабылдарды істерге біріктіреді және қолмен тексеру кезегін қысқарту үшін қаражат қозғалысының интерактивті графын құрады.",
    rulesTitle: "Ережелер мен шектер",
    colRule: "Ереже",
    colType: "Түрі",
    colThreshold: "Шек / шарт",
    rules: [
      {
        name: "Әдеттен тыс сома (p95 / p99)",
        group: "Базалық",
        threshold: "n < 3 кезінде p95 (309 030 ₸) / p99 (679 535 ₸) жоғары немесе шот медианасынан > 3×",
      },
      {
        name: "Жылдам транзит (pass-through)",
        group: "Базалық",
        threshold: "≤ 60 мин ішінде түскен соманың ≥ 80% әрі қарай аудару",
      },
      {
        name: "Күдікті байланыстағы жаңа шот",
        group: "Базалық",
        threshold: "Мінез-құлық белгілері болғанда шот жасы ≤ 14–30 күн",
      },
      {
        name: "Түнгі аударымдар сериясы",
        group: "Базалық",
        threshold: "00:00–05:59 аралығында әртүрлі алушыларға шығыс аударымдар сериясы",
      },
      {
        name: "Бөлшектеу (Structuring)",
        group: "Базалық",
        threshold: "Қысқа уақыт ішінде екі шот арасында бір типті аударымдар сериясы",
      },
      {
        name: "Дроп-тізбек (Chain)",
        group: "Жасырын схема",
        threshold: "Қаражатты ≥ 3 транзиттік торап арқылы дәйекті өткізу",
      },
      {
        name: "Ромб-схема (Diamond)",
        group: "Жасырын схема",
        threshold: "Соманы бірнеше дропқа бөліп, кейін бір шотқа жинау",
      },
      {
        name: "Тұйық қайтарым (Round-Tripping)",
        group: "Жасырын схема",
        threshold: "Қаражаттың бастапқы шотқа қайтып келетін тұйық циклі",
      },
      {
        name: "Жинақтаушы және шығару (Collector-and-Drain)",
        group: "Жасырын схема",
        threshold: "Көптеген жіберушіден кіріс жинап, ірі соманы жылдам шығару",
      },
      {
        name: "Мүмкін емес орын ауыстыру (Impossible Travel)",
        group: "Жасырын схема",
        threshold: "Бір шоттың физикалық тұрғыдан мүмкін емес интервалда әртүрлі қаладағы операциялары",
      },
    ],
    limitsTitle: "Ашық шектеулер",
    limits: [
      "Талдау файлдан тыс тарихи контекстсіз тек жүктелген бір кезеңді қамтиды.",
      "Деректерде KYC мәліметтері, құрылғы идентификаторлары, IP-мекенжайлар және төлем мақсаты жоқ.",
      "Шектер демонстрациялық жинақта калибрленген; мерчанттар мен жалақы аударымдары эвристикамен анықталады.",
      "ЖИ-анықтама жобасы иесіздендірілген белгілер негізінде жасалады және қателесуі мүмкін — ол қорытынды емес.",
    ],
    ethicsTitle: "Этика және жауапкершілік",
    ethics: [
      "Қала, шот жасы немесе арна ешқашан жалғыз өзі тәуекел қалыптастырмайды — тек мінез-құлық белгілерімен бірге ескеріледі.",
      "Аты-жөні және өзге дербес деректер қолданылмайды; демонстрациялық деректер толығымен ойдан шығарылған.",
      "Жүйе тек тәуекелдер мен схемадағы рөлдерді көрсетеді — соңғы шешімді әрқашан адам қабылдайды.",
    ],
  },
  en: {
    whatTitle: "What TRACE Lite does",
    whatBody:
      "TRACE Lite is an assistant for L1 bank analysts. It analyzes transaction exports, computes explainable risk scores for transactions and accounts, groups linked alerts into cases, and renders an interactive fund-flow graph to reduce the manual review queue.",
    rulesTitle: "Rules & thresholds",
    colRule: "Rule",
    colType: "Type",
    colThreshold: "Threshold / condition",
    rules: [
      {
        name: "Unusual amount (p95 / p99)",
        group: "Core",
        threshold: "Above p95 (309,030 ₸) / p99 (679,535 ₸) when n < 3, or > 3× account median",
      },
      {
        name: "Rapid pass-through",
        group: "Core",
        threshold: "Forwarding ≥ 80% of received funds within ≤ 60 min",
      },
      {
        name: "New account in suspicious link",
        group: "Core",
        threshold: "Account age ≤ 14–30 days combined with behavioral signals",
      },
      {
        name: "Night transfer burst",
        group: "Core",
        threshold: "Series of outgoing transfers during 00:00–05:59 to distinct recipients",
      },
      {
        name: "Structuring",
        group: "Core",
        threshold: "Repeated similar transfers between a pair of accounts in a short window",
      },
      {
        name: "Drop chain (Chain)",
        group: "Hidden pattern",
        threshold: "Sequential pass-through across ≥ 3 transit nodes",
      },
      {
        name: "Diamond split (Diamond)",
        group: "Hidden pattern",
        threshold: "Splitting funds across multiple drops and reconverging on one sink account",
      },
      {
        name: "Circular loop (Round-Tripping)",
        group: "Hidden pattern",
        threshold: "Closed transfer cycle returning funds back to the origin account",
      },
      {
        name: "Collector-and-Drain",
        group: "Hidden pattern",
        threshold: "Multiple inflows from distinct senders followed by rapid bulk cash-out",
      },
      {
        name: "Impossible Travel",
        group: "Hidden pattern",
        threshold: "Transactions by the same account in distant cities within an impossible time gap",
      },
    ],
    limitsTitle: "Honest limitations",
    limits: [
      "Analysis covers only the uploaded period with no historical context outside the file.",
      "The dataset contains no KYC records, device fingerprints, IP addresses, or payment purposes.",
      "Thresholds are calibrated on a synthetic demo set; merchants and payroll transfers are detected heuristically.",
      "The AI case brief is a draft built from anonymized features and can make mistakes — it is not a conclusion.",
    ],
    ethicsTitle: "Ethics & accountability",
    ethics: [
      "City, account age, or channel never trigger high risk on their own — they are only combined with behavioral signals.",
      "Names and personal data are never used; all demo records are completely synthetic.",
      "The system only highlights risks and graph roles — the final decision is always made by a human analyst.",
    ],
  },
};

function AboutModalContent({ lang = "ru" }) {
  const copy = ABOUT_COPY[lang] || ABOUT_COPY.ru;

  return (
    <div className="space-y-5">
      {/* Описание */}
      <section className="space-y-1.5">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-[#57534E] dark:text-[#8E8E93]">
          {copy.whatTitle}
        </h3>
        <p className="text-sm leading-relaxed text-[#57534E] dark:text-[#D1D1D6]">
          {copy.whatBody}
        </p>
      </section>

      {/* Таблица правил и порогов */}
      <section className="space-y-2">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-[#57534E] dark:text-[#8E8E93]">
          {copy.rulesTitle}
        </h3>
        <div className="overflow-x-auto rounded-lg border border-[#EAE6DF] dark:border-[#232329]">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-[#F5F4F0] dark:bg-[#1A1A1F] border-b border-[#EAE6DF] dark:border-[#232329] text-[#57534E] dark:text-[#8E8E93]">
              <tr>
                <th className="px-3 py-2 font-semibold">{copy.colRule}</th>
                <th className="px-3 py-2 font-semibold">{copy.colType}</th>
                <th className="px-3 py-2 font-semibold">{copy.colThreshold}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7E5E4]/70 dark:divide-[#232329]">
              {copy.rules.map((rule) => (
                <tr key={rule.name}>
                  <td className="px-3 py-2 font-medium text-[#1A1918] dark:text-[#F5F5F7]">
                    {rule.name}
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap text-[#78716C] dark:text-[#8E8E93]">
                    {rule.group}
                  </td>
                  <td className="px-3 py-2 text-[#57534E] dark:text-[#D1D1D6]">
                    {rule.threshold}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Честные ограничения */}
      <section className="space-y-1.5">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-[#57534E] dark:text-[#8E8E93]">
          {copy.limitsTitle}
        </h3>
        <ul className="list-disc pl-5 space-y-1 text-xs leading-relaxed text-[#57534E] dark:text-[#D1D1D6]">
          {copy.limits.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>

      {/* Этика */}
      <section className="space-y-1.5 rounded-lg bg-[#F5F4F0] dark:bg-[#1A1A1F] border border-[#EAE6DF] dark:border-[#232329] p-3.5">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#1A1918] dark:text-[#F5F5F7]">
          <ShieldCheck className="w-4 h-4 text-[#E5484D] shrink-0" aria-hidden="true" />
          <span>{copy.ethicsTitle}</span>
        </div>
        <ul className="list-disc pl-5 space-y-1 text-xs leading-relaxed text-[#57534E] dark:text-[#D1D1D6]">
          {copy.ethics.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}

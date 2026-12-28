import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowRightLeft,
  Banknote,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Diamond,
  Flag,
  GitCommitHorizontal,
  HelpCircle,
  Layers,
  Merge,
  MoonStar,
  RefreshCw,
  Search,
  Send,
  ShieldOff,
  SlidersHorizontal,
  Sparkles,
  User,
  X,
} from "lucide-react";
import {
  AccordionItem,
  Alert,
  Button,
  Card,
  Modal,
  RiskRuler,
  ShortHistoryBadge,
  SkeletonBlock,
} from "./ui";
import { GraphCanvas } from "./GraphCanvas";
import { askCaseQuestion, fetchExplain, fetchGraph, formatAmount } from "../lib/data";
import {
  formatDurationLocalized,
  localizeCaseTitle,
  localizeReasonText,
  reviewStatusLabel,
  riskLabel,
  roleLabelLocalized,
  t,
} from "../lib/i18n";

const CASE_TYPES = [
  { key: "diamond", Icon: Diamond },
  { key: "collector", Icon: Merge },
  { key: "chain", Icon: GitCommitHorizontal },
  { key: "cycle", Icon: RefreshCw },
  { key: "night_burst", Icon: MoonStar },
  { key: "structuring", Icon: Layers },
];

const CASE_TYPE_MAP = Object.fromEntries(CASE_TYPES.map((item) => [item.key, item]));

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

function LocalizedRiskBadge({ score, level, lang }) {
  const resolvedLevel = resolveRiskLevel(score, level);
  const hasScore = score !== undefined && score !== null && Number.isFinite(Number(score));
  const label = riskLabel(lang, resolvedLevel);
  const text = hasScore ? `${Math.round(Number(score))} · ${label}` : label;

  return (
    <span
      className={cx(
        "inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold ring-1 ring-inset tabular-nums whitespace-nowrap shrink-0",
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

function LocalizedReviewChip({ status, lang }) {
  const label = reviewStatusLabel(lang, status);
  if (status === "flagged") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap text-amber-700 dark:text-[#F5A623] bg-amber-500/10 ring-amber-500/30">
        <Flag className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }
  if (status === "cleared") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap text-emerald-700 dark:text-[#30A46C] bg-emerald-500/10 ring-emerald-500/30">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap text-[#57534E] bg-[#F5F4F0] ring-[#E7E5E4] dark:bg-[#1A1A1F] dark:text-[#8E8E93] dark:ring-[#232329]">
      <span>{label}</span>
    </span>
  );
}

function AssistantOrbIcon({ thinking = false, size = 20 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <g className={thinking ? "animate-orb-spin" : "animate-orb-spin-slow"}>
        <circle
          cx="12"
          cy="12"
          r="9.5"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeDasharray={thinking ? "14 7 5 7" : "22 8"}
          strokeLinecap="round"
          className={thinking ? "text-[#E5484D]" : "text-[#F5A623]"}
        />
        <circle
          cx="12"
          cy="2.5"
          r="1.8"
          className={thinking ? "fill-[#E5484D]" : "fill-[#F5A623]"}
        />
      </g>
      <g className={thinking ? "animate-orb-reverse" : ""}>
        <circle
          cx="12"
          cy="12"
          r="6"
          stroke="currentColor"
          strokeWidth="1.1"
          strokeDasharray="6 6"
          strokeLinecap="round"
          className="text-[#E5484D]/70 dark:text-[#F5A623]/70"
        />
      </g>
      <circle
        cx="12"
        cy="12"
        r="3.2"
        className={cx(
          "animate-orb-breathe",
          thinking ? "fill-[#E5484D]" : "fill-[#F5A623]"
        )}
      />
    </svg>
  );
}

function buildCustomCaseAnswer(question, activeCase, participants, lang) {
  if (!activeCase) return "";
  const q = String(question || "").trim().toLowerCase();
  if (!q) return "";

  const sinks = participants.filter((p) => p.ui_role === "sink");
  const transits = participants.filter((p) => p.ui_role === "transit");
  const channels = Array.isArray(activeCase.channels) ? activeCase.channels.filter(Boolean) : [];
  const atmUsed = hasAtmChannel(channels);
  const topReasons = Array.isArray(activeCase.top_reasons) ? activeCase.top_reasons : [];
  const leadReason = topReasons[0] ? localizeReasonText(topReasons[0], lang) : "";

  if (/ложн|false|ошиб|қате|норма|legit|salary|зарплат/.test(q)) {
    return buildDeterministicFollowUp("false_positive", activeCase, participants, lang);
  }
  if (/рол|role|кто|who|участник|рөл|дроп|drop|сбор|sink|транзит|transit/.test(q)) {
    return buildDeterministicFollowUp("roles", activeCase, participants, lang);
  }
  if (/провер|check|шаг|step|дел|action|приоритет|тексер|дальше|next/.test(q)) {
    return buildDeterministicFollowUp("priority", activeCase, participants, lang);
  }
  if (/atm|банкомат|нал|cash|канал|channel/.test(q)) {
    if (lang === "en") {
      return atmUsed
        ? `ATM channel is present in case ${activeCase.id} (channels: ${channels.join(", ")}). Check withdrawal terminal and timing right after the incoming transfer.`
        : `No ATM cash-out was detected in case ${activeCase.id} (channels: ${channels.join(", ") || "mobile/card"}).`;
    }
    if (lang === "kz") {
      return atmUsed
        ? `${activeCase.id} ісінде ATM арнасы тіркелген (арналар: ${channels.join(", ")}). Кіріс аударымнан кейінгі терминал мен уақытты тексеріңіз.`
        : `${activeCase.id} ісінде ATM арқылы қолма-қол ақша шығару тіркелмеген (арналар: ${channels.join(", ") || "mobile/card"}).`;
    }
    return atmUsed
      ? `В деле ${activeCase.id} зафиксирован канал ATM (всего: ${channels.join(", ")}). Проверьте терминал и интервал между зачислением и снятием наличных.`
      : `В деле ${activeCase.id} снятие через ATM не зафиксировано (каналы: ${channels.join(", ") || "mobile/card"}).`;
  }
  if (/сумм|amount|сома|скольк|время|time|минут|уақыт|быстр|speed/.test(q)) {
    if (lang === "en") {
      return `Case ${activeCase.id}: ${formatAmount(activeCase.total_in)} inflow → ${formatAmount(activeCase.total_out)} outflow across ${activeCase.n_tx} ops within ${formatDurationLocalized(activeCase.duration_min, lang)}.`;
    }
    if (lang === "kz") {
      return `${activeCase.id} ісі: кіріс ${formatAmount(activeCase.total_in)} → шығыс ${formatAmount(activeCase.total_out)}, ${activeCase.n_tx} оп. ${formatDurationLocalized(activeCase.duration_min, lang)} ішінде.`;
    }
    return `По делу ${activeCase.id}: входящий поток ${formatAmount(activeCase.total_in)} → исходящий ${formatAmount(activeCase.total_out)} за ${activeCase.n_tx} оп. (${formatDurationLocalized(activeCase.duration_min, lang)}).`;
  }

  if (lang === "en") {
    return `Case ${activeCase.id} (${localizeCaseTitle(activeCase, lang)}) scored ${Math.round(Number(activeCase.score) || 0)}/100 across ${participants.length} accounts (${sinks.length} sink, ${transits.length} transit).${leadReason ? ` Main signal: ${leadReason}.` : ""} Final review remains with the analyst.`;
  }
  if (lang === "kz") {
    return `${activeCase.id} ісі (${localizeCaseTitle(activeCase, lang)}) ${Math.round(Number(activeCase.score) || 0)}/100 ұпай алды, ${participants.length} шот қатысады.${leadReason ? ` Негізгі сигнал: ${leadReason}.` : ""} Соңғы шешімді аналитик қабылдайды.`;
  }
  return `Дело ${activeCase.id} (${localizeCaseTitle(activeCase, lang)}): риск ${Math.round(Number(activeCase.score) || 0)}/100, участников ${participants.length} (точек сбора: ${sinks.length}, транзит: ${transits.length}).${leadReason ? ` Главный сигнал: ${leadReason}.` : ""} Итоговое решение принимает аналитик.`;
}


function buildDeterministicFollowUp(questionKey, activeCase, participants, lang) {
  if (!activeCase) return "";
  const sinks = participants.filter((p) => p.ui_role === "sink");
  const transits = participants.filter((p) => p.ui_role === "transit");
  const victims = participants.filter((p) => p.ui_role === "victim");
  const shortHistoryAccs = participants.filter((p) => p.short_history === true);
  const channels = Array.isArray(activeCase.channels) ? activeCase.channels.filter(Boolean) : [];
  const atmUsed = hasAtmChannel(channels);
  const topReasons = Array.isArray(activeCase.top_reasons) ? activeCase.top_reasons : [];
  const sortedByRisk = [...participants].sort(
    (a, b) => (Number(b.risk_score) || 0) - (Number(a.risk_score) || 0)
  );
  const primaryAcc = sinks[0] || sortedByRisk[0] || null;

  if (questionKey === "roles") {
    const parts = [];
    if (lang === "en") {
      if (sinks.length > 0) {
        parts.push(`Collection/cash-out (${sinks.map((p) => p.id).join(", ")}): receives aggregated inflows.`);
      }
      if (transits.length > 0) {
        parts.push(`Transit (${transits.map((p) => p.id).join(", ")}): passes funds onward within ${formatDurationLocalized(activeCase.duration_min, lang)}.`);
      }
      if (victims.length > 0) {
        parts.push(`Possible payer (${victims.map((p) => p.id).join(", ")}): origin of incoming funds (${formatAmount(activeCase.total_in)} → ${formatAmount(activeCase.total_out)}).`);
      }
      if (parts.length === 0) {
        parts.push(`All ${participants.length} accounts are marked based on transfer direction (${formatAmount(activeCase.total_in)} → ${formatAmount(activeCase.total_out)}).`);
      }
      parts.push("Roles reflect position in the transfer graph only, not a conclusion.");
      return parts.join(" ");
    }
    if (lang === "kz") {
      if (sinks.length > 0) {
        parts.push(`Жинақтау/шығару нүктесі (${sinks.map((p) => p.id).join(", ")}): кіріс ағындарын өзіне жинайды.`);
      }
      if (transits.length > 0) {
        parts.push(`Транзиттік делдал (${transits.map((p) => p.id).join(", ")}): қаражатты ${formatDurationLocalized(activeCase.duration_min, lang)} ішінде әрі қарай өткізеді.`);
      }
      if (victims.length > 0) {
        parts.push(`Ықтимал төлеуші (${victims.map((p) => p.id).join(", ")}): бастапқы аударым көзі (${formatAmount(activeCase.total_in)} → ${formatAmount(activeCase.total_out)}).`);
      }
      if (parts.length === 0) {
        parts.push(`Барлық ${participants.length} шот аударым бағыты бойынша белгіленген (${formatAmount(activeCase.total_in)} → ${formatAmount(activeCase.total_out)}).`);
      }
      parts.push("Рөлдер тек графтағы орынды көрсетеді, бұл соңғы қорытынды емес.");
      return parts.join(" ");
    }
    if (sinks.length > 0) {
      parts.push(`Точка сбора/вывода (${sinks.map((p) => p.id).join(", ")}): аккумулирует входящий поток.`);
    }
    if (transits.length > 0) {
      parts.push(`Транзит (${transits.map((p) => p.id).join(", ")}): пропускает средства дальше за ${formatDurationLocalized(activeCase.duration_min, lang)}.`);
    }
    if (victims.length > 0) {
      parts.push(`Возможный плательщик (${victims.map((p) => p.id).join(", ")}): источник входящих переводов (${formatAmount(activeCase.total_in)} → ${formatAmount(activeCase.total_out)}).`);
    }
    if (parts.length === 0) {
      parts.push(`Для ${participants.length} счетов роли определены по направлению потока (${formatAmount(activeCase.total_in)} → ${formatAmount(activeCase.total_out)}).`);
    }
    parts.push("Роль отражает позицию в графе, а не вывод о статусе клиента.");
    return parts.join(" ");
  }

  if (questionKey === "priority") {
    const localizedLead = topReasons[0] ? localizeReasonText(topReasons[0], lang) : null;
    const leadReason = localizedLead ? `«${localizedLead}»` : null;
    if (lang === "en") {
      const target = primaryAcc
        ? `Start with ${primaryAcc.id} (risk ${Math.round(Number(primaryAcc.risk_score) || 0)}/100).`
        : "Start with the highest-risk account in the graph.";
      const atmNote = atmUsed
        ? " Channels include ATM — check cash-out timing and terminal location."
        : channels.length > 0
          ? ` Channels used: ${channels.join(", ")}.`
          : "";
      const reasonNote = leadReason ? ` Primary signal: ${leadReason}.` : "";
      return `${target}${atmNote}${reasonNote} Verify KYC profile and economic purpose of the transfers.`;
    }
    if (lang === "kz") {
      const target = primaryAcc
        ? `Алдымен ${primaryAcc.id} шотын тексеріңіз (тәуекел ${Math.round(Number(primaryAcc.risk_score) || 0)}/100).`
        : "Алдымен графтағы ең жоғары тәуекелді шоттан бастаңыз.";
      const atmNote = atmUsed
        ? " Арналарда ATM бар — қолма-қол ақша шығару уақыты мен терминалын тексеріңіз."
        : channels.length > 0
          ? ` Қолданылған арналар: ${channels.join(", ")}.`
          : "";
      const reasonNote = leadReason ? ` Негізгі сигнал: ${leadReason}.` : "";
      return `${target}${atmNote}${reasonNote} KYC профилі мен аударым мақсатын нақтылаңыз.`;
    }
    const target = primaryAcc
      ? `В первую очередь проверьте счёт ${primaryAcc.id} (риск ${Math.round(Number(primaryAcc.risk_score) || 0)}/100).`
      : "Начните с узла с наибольшим риском в графе.";
    const atmNote = atmUsed
      ? " В каналах зафиксирован ATM — проверьте время и точку снятия наличных."
      : channels.length > 0
        ? ` Задействованные каналы: ${channels.join(", ")}.`
        : "";
    const reasonNote = leadReason ? ` Ключевой сигнал: ${leadReason}.` : "";
    return `${target}${atmNote}${reasonNote} Сверьте KYC и назначение платежей по цепочке.`;
  }

  // false_positive
  if (lang === "en") {
    const shortNote =
      shortHistoryAccs.length > 0
        ? `${shortHistoryAccs.length} account(s) (${shortHistoryAccs.map((p) => p.id).join(", ")}) have short history (n < 3), so amounts were compared against global p95/p99 thresholds.`
        : "All participants have baseline history, yet the system lacks KYC, device, and payment purpose data.";
    const channelNote = !atmUsed
      ? " No ATM cash-out was observed in this case — the flow may be a legitimate group transfer, family support, or business settlement."
      : " Even with ATM activity, verify whether the withdrawals match normal customer behavior outside this file.";
    return `${shortNote}${channelNote}`;
  }
  if (lang === "kz") {
    const shortNote =
      shortHistoryAccs.length > 0
        ? `${shortHistoryAccs.length} шотта (${shortHistoryAccs.map((p) => p.id).join(", ")}) тарих аз (n < 3), сондықтан сомалар жалпы p95/p99 шектерімен салыстырылды.`
        : "Қатысушыларда базалық тарих бар, бірақ жүйеде KYC, құрылғы және төлем мақсаты жоқ.";
    const channelNote = !atmUsed
      ? " Бұл істе ATM арқылы шығару тіркелмеген — бұл топтық жинау, отбасылық аударым немесе бизнес есеп айырысу болуы мүмкін."
      : " ATM операциясы болса да, бұл клиенттің осы файлдан тыс қалыпты мінез-құлқына сай келетінін тексеріңіз.";
    return `${shortNote}${channelNote}`;
  }
  const shortNote =
    shortHistoryAccs.length > 0
      ? `У ${shortHistoryAccs.length} счетов (${shortHistoryAccs.map((p) => p.id).join(", ")}) мало истории (n < 3) — сравнение шло с общими порогами p95/p99.`
      : "У участников достаточно операций в файле, но система не видит KYC, устройства и назначение платежей.";
  const channelNote = !atmUsed
    ? " Вывод через ATM не зафиксирован — схема может оказаться семейным переводом, групповым сбором или расчётом по сделке."
    : " Даже при наличии ATM проверьте, не является ли снятие типичным для клиента вне выгруженного периода.";
  return `${shortNote}${channelNote}`;
}

function cx(...parts) {
  return parts.filter(Boolean).join(" ");
}

function resolveRiskLevel(score, level) {
  if (level === "high" || level === "medium" || level === "low") return level;
  const n = Number(score);
  if (Number.isFinite(n)) {
    if (n >= 70) return "high";
    if (n >= 40) return "medium";
  }
  return "low";
}

function getRiskLeftBorder(level) {
  if (level === "high") return "border-l-[#E5484D]";
  if (level === "medium") return "border-l-[#F5A623]";
  return "border-l-[#30A46C]";
}

function getRiskBarFill(level) {
  if (level === "high") return "bg-[#E5484D]";
  if (level === "medium") return "bg-[#F5A623]";
  return "bg-[#30A46C]";
}

function formatCasePath(accounts) {
  if (!Array.isArray(accounts) || accounts.length === 0) return "—";
  if (accounts.length === 1) return accounts[0];
  if (accounts.length === 2) return `${accounts[0]} → ${accounts[1]}`;
  return `${accounts[0]} → … → ${accounts[accounts.length - 1]}`;
}

function hasAtmChannel(channels) {
  if (!Array.isArray(channels)) return false;
  return channels.some((ch) => String(ch || "").toLowerCase() === "atm");
}

function buildDraftPlainText(activeCase, explain, lang) {
  if (!explain?.draft) return "";
  const { summary, facts = [], unknowns = [], next_steps = [] } = explain.draft;
  const lines = [
    t(lang, "assistant.disclaimer"),
    activeCase ? `${t(lang, "case.label", { id: activeCase.id })}: ${localizeCaseTitle(activeCase, lang)} (${activeCase.score}/100)` : "",
    "",
    `${t(lang, "assistant.summary")}:`,
    summary || "",
    "",
    `${t(lang, "assistant.facts")}:`,
    ...facts.map((f) => `- ${f}`),
    "",
    `${t(lang, "assistant.unknowns")}:`,
    ...unknowns.map((u) => `- ${u}`),
    "",
    `${t(lang, "assistant.nextSteps")}:`,
    ...next_steps.map((s) => `- ${s}`),
  ];
  return lines.join("\n").trim();
}

export function CaseView({
  bundle,
  selectedCaseId,
  onSelectCase,
  reviews = {},
  onSaveReview,
  onOpenAccount,
  onOpenTx,
  onOpenMediumTx,
  lang = "ru",
}) {
  const bundleCases = bundle?.cases;
  const bundleAccounts = bundle?.accounts;
  const bundleTransactions = bundle?.transactions;

  const cases = useMemo(
    () => (bundleCases ?? []).map((item) => ({
      ...item,
      title: lang === "ru" ? item.title : t(lang, `case.type.${item.type}`),
    })),
    [bundleCases, lang]
  );

  const accountMap = useMemo(() => {
    const map = new Map();
    const list = Array.isArray(bundleAccounts) ? bundleAccounts : [];
    for (const acc of list) {
      if (acc?.id) map.set(acc.id, acc);
    }
    return map;
  }, [bundleAccounts]);

  const txById = useMemo(() => {
    const map = new Map();
    const list = Array.isArray(bundleTransactions) ? bundleTransactions : [];
    for (const tx of list) {
      const key = tx?.id ?? tx?.tx_id;
      if (key) map.set(key, tx);
    }
    return map;
  }, [bundleTransactions]);

  const [typeFilter, setTypeFilter] = useState("all");
  const [allCasesOpen, setAllCasesOpen] = useState(false);
  const [caseSort, setCaseSort] = useState("priority");
  const [caseStatusFilter, setCaseStatusFilter] = useState("all");
  const [caseSearch, setCaseSearch] = useState("");
  const [mobileOpen, setMobileOpen] = useState(Boolean(selectedCaseId));
  const [mobileTab, setMobileTab] = useState("graph"); // "graph" | "analysis" | "participants"

  // Граф выбранного дела
  const [graphState, setGraphState] = useState({
    caseId: null,
    graph: null,
    error: null,
  });
  const [selectedNodeState, setSelectedNodeState] = useState({
    caseId: null,
    node: null,
  });

  // Помощник расследования и черновики справок по ID дела
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [explainByCase, setExplainByCase] = useState({});
  const [explainLoadingCaseId, setExplainLoadingCaseId] = useState(null);
  const [explainErrorState, setExplainErrorState] = useState({
    caseId: null,
    message: null,
  });
  const [copiedCaseId, setCopiedCaseId] = useState(null);
  const [quickQuestionByCase, setQuickQuestionByCase] = useState({});
  const [customQuestion, setCustomQuestion] = useState("");
  const [customAnswerByCase, setCustomAnswerByCase] = useState({});
  const [qaThinking, setQaThinking] = useState(false);

  // Доступные типы схем в текущем наборе
  const availableTypes = useMemo(() => {
    const present = new Set(cases.map((c) => c.type).filter(Boolean));
    return CASE_TYPES.filter((t) => present.has(t.key));
  }, [cases]);

  const activeFilter =
    typeFilter === "all" || availableTypes.some((t) => t.key === typeFilter)
      ? typeFilter
      : "all";

  const filteredCases = useMemo(() => {
    const list =
      activeFilter === "all" ? [...cases] : cases.filter((c) => c.type === activeFilter);
    const priorityWeight = (c) => {
      const st = reviews?.[c.id]?.status;
      const unreviewedBonus = !st ? 1000 : st === "flagged" ? 500 : 0;
      const atmBonus = hasAtmChannel(c.channels) ? 15 : 0;
      const scoreVal = Number(c.score) || 0;
      return unreviewedBonus + scoreVal * 5 + atmBonus + Math.min(20, (Number(c.total_in) || 0) / 100000);
    };
    return list.sort((a, b) => priorityWeight(b) - priorityWeight(a));
  }, [cases, activeFilter, reviews]);

  const activeCase = useMemo(() => {
    if (cases.length === 0) return null;
    if (selectedCaseId) {
      const found = filteredCases.find((c) => c.id === selectedCaseId);
      if (found) return found;
    }
    return filteredCases[0] || cases[0];
  }, [cases, filteredCases, selectedCaseId]);

  const sidebarCases = useMemo(() => {
    const top = filteredCases.slice(0, 2);
    if (
      activeCase &&
      filteredCases.some((c) => c.id === activeCase.id) &&
      !top.some((c) => c.id === activeCase.id)
    ) {
      return [top[0], activeCase].filter(Boolean);
    }
    return top;
  }, [filteredCases, activeCase]);

  const hiddenCasesCount = Math.max(0, filteredCases.length - sidebarCases.length);

  const modalCases = useMemo(() => {
    const q = caseSearch.trim().toLowerCase();
    const list = cases.filter((c) => {
      if (activeFilter !== "all" && c.type !== activeFilter) return false;
      const st = reviews?.[c.id]?.status || "unreviewed";
      if (caseStatusFilter !== "all" && st !== caseStatusFilter) return false;
      if (!q) return true;
      const title = localizeCaseTitle(c, lang).toLowerCase();
      const accs = Array.isArray(c.accounts) ? c.accounts.join(" ").toLowerCase() : "";
      return (
        String(c.id || "").toLowerCase().includes(q) ||
        title.includes(q) ||
        accs.includes(q)
      );
    });
    const priorityWeight = (c) => {
      const st = reviews?.[c.id]?.status;
      const unreviewedBonus = !st ? 1000 : st === "flagged" ? 500 : 0;
      const atmBonus = hasAtmChannel(c.channels) ? 15 : 0;
      const scoreVal = Number(c.score) || 0;
      return unreviewedBonus + scoreVal * 5 + atmBonus + Math.min(20, (Number(c.total_in) || 0) / 100000);
    };
    return [...list].sort((a, b) => {
      if (caseSort === "risk") return (Number(b.score) || 0) - (Number(a.score) || 0);
      if (caseSort === "amount") return (Number(b.total_in) || 0) - (Number(a.total_in) || 0);
      if (caseSort === "duration") {
        const da = Number.isFinite(Number(a.duration_min)) ? Number(a.duration_min) : 999999;
        const db = Number.isFinite(Number(b.duration_min)) ? Number(b.duration_min) : 999999;
        return da - db;
      }
      if (caseSort === "txCount") return (Number(b.n_tx) || 0) - (Number(a.n_tx) || 0);
      return priorityWeight(b) - priorityWeight(a);
    });
  }, [cases, activeFilter, caseStatusFilter, caseSearch, caseSort, reviews, lang]);

  const reviewedCount = useMemo(() => {
    return cases.reduce((acc, c) => {
      const st = reviews?.[c.id]?.status;
      return acc + (st === "flagged" || st === "cleared" ? 1 : 0);
    }, 0);
  }, [cases, reviews]);

  const reviewProgressPct =
    cases.length > 0 ? Math.round((reviewedCount / cases.length) * 100) : 0;

  // Ленивая подгрузка графа для выбранного дела
  useEffect(() => {
    if (!activeCase || !bundle) return undefined;
    let cancelled = false;

    fetchGraph({
      datasetId: bundle.dataset_id,
      caseId: activeCase.id,
      bundle,
    })
      .then((graph) => {
        if (cancelled) return;
        setGraphState({
          caseId: activeCase.id,
          graph,
          error: null,
        });
      })
      .catch((err) => {
        if (cancelled) return;
        setGraphState({
          caseId: activeCase.id,
          graph: null,
          error: err?.message || "Не удалось загрузить граф дела",
        });
      });

    return () => {
      cancelled = true;
    };
  }, [activeCase, bundle]);

  const activeGraph =
    activeCase && graphState.caseId === activeCase.id ? graphState.graph : null;
  const graphLoading = Boolean(activeCase && graphState.caseId !== activeCase.id);
  const graphError =
    activeCase && graphState.caseId === activeCase.id ? graphState.error : null;
  const selectedNode =
    activeCase && selectedNodeState.caseId === activeCase.id
      ? selectedNodeState.node
      : null;

  const handleSelectCase = (caseId) => {
    onSelectCase?.(caseId);
    setMobileOpen(true);
    setMobileTab("graph");
  };

  // Участники активного дела
  const participants = useMemo(() => {
    if (!activeCase) return [];
    const ids = Array.isArray(activeCase.accounts) ? activeCase.accounts : [];
    return ids.map((id) => {
      const acc = accountMap.get(id);
      if (acc) return { ...acc, ui_role: activeCase.roles?.[id] ?? acc.ui_role };
      return {
        id,
        risk_score: 0,
        risk_level: "low",
        ui_role: "neutral",
        short_history: false,
      };
    });
  }, [activeCase, accountMap]);

  const anyShortHistory = useMemo(
    () => participants.some((acc) => acc.short_history === true),
    [participants]
  );

  // Ревью активного дела
  const activeReview = activeCase ? reviews?.[activeCase.id] || {} : {};
  const activeStatus = activeReview.status ?? null;
  const activeNote = activeReview.note ?? "";

  const handleToggleStatus = (nextStatus) => {
    if (!activeCase) return;
    const resolved = activeStatus === nextStatus ? null : nextStatus;
    onSaveReview?.(activeCase.id, { status: resolved, note: activeNote });
  };

  const handleNoteChange = (e) => {
    if (!activeCase) return;
    onSaveReview?.(activeCase.id, { status: activeStatus, note: e.target.value });
  };

  // Черновик справки
  const activeExplainKey = activeCase ? `${activeCase.id}:${lang}` : null;
  const activeExplain = activeExplainKey ? explainByCase[activeExplainKey] || null : null;
  const explainLoading = Boolean(activeCase && explainLoadingCaseId === activeCase.id);
  const explainError =
    activeCase && explainErrorState.caseId === activeCase.id
      ? explainErrorState.message
      : null;
  const copied = Boolean(activeCase && copiedCaseId === activeCase.id);

  const handleGenerateExplain = async () => {
    if (!activeCase || !bundle) return;
    const targetCaseId = activeCase.id;
    setExplainLoadingCaseId(targetCaseId);
    setExplainErrorState({ caseId: targetCaseId, message: null });
    setCopiedCaseId(null);
    try {
      const data = await fetchExplain({
        datasetId: bundle.dataset_id,
        caseId: targetCaseId,
        lang,
        bundle,
      });
      setExplainByCase((prev) => ({ ...prev, [`${targetCaseId}:${lang}`]: data }));
    } catch (err) {
      setExplainErrorState({
        caseId: targetCaseId,
        message: err?.message || "Не удалось сформировать черновик справки",
      });
    } finally {
      setExplainLoadingCaseId((prev) => (prev === targetCaseId ? null : prev));
    }
  };

  const handleCopyDraft = async () => {
    if (!activeCase) return;
    const text = buildDraftPlainText(activeCase, activeExplain, lang);
    if (!text) return;
    const targetCaseId = activeCase.id;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCaseId(targetCaseId);
      setTimeout(() => {
        setCopiedCaseId((prev) => (prev === targetCaseId ? null : prev));
      }, 2000);
    } catch {
      // Игнорируем ошибку доступа к буферу обмена
    }
  };

  const mediumTxCount = Number(bundle?.summary?.tx_levels?.medium) || 0;

  // Пустое состояние — нет подозрительных схем
  if (cases.length === 0) {
    return (
      <div className="space-y-4">
        <Alert variant="success" title={t(lang, "case.emptyTitle")}>
          {t(lang, "case.emptyText")}
        </Alert>

        {mediumTxCount > 0 && (
          <button
            type="button"
            onClick={() => onOpenMediumTx?.()}
            className="w-full sm:w-auto inline-flex items-center gap-2 rounded-lg border border-[#F5A623]/35 bg-[#F5A623]/10 px-4 py-2.5 text-left text-xs font-medium text-amber-800 dark:text-[#F5A623] hover:bg-[#F5A623]/15 transition-all duration-150 active:scale-[0.98] cursor-pointer"
          >
            <span>{t(lang, "case.mediumTxBanner", { count: mediumTxCount })}</span>
          </button>
        )}
      </div>
    );
  }

  // Данные для правой панели
  const activeLevel = activeCase
    ? resolveRiskLevel(activeCase.score, activeCase.risk_level ?? activeCase.level)
    : "low";
  const activeScore = activeCase
    ? Math.min(100, Math.max(0, Math.round(Number(activeCase.score) || 0)))
    : 0;
  const isHighRiskCase = activeLevel === "high" || activeScore >= 70;
  const activeCaseKey = activeCase?.case_id ?? activeCase?.id ?? "empty";
  const topReasons = Array.isArray(activeCase?.top_reasons) ? activeCase.top_reasons : [];
  const totalPoints = topReasons.reduce((sum, r) => sum + (Number(r.points) || 0), 0);
  const maxReasonPoints = Math.max(
    1,
    ...topReasons.map((r) => Math.max(0, Number(r.points) || 0))
  );

  // Секция графа + мини-плашка выбранного узла
  const renderGraphSection = () => (
    <div className="h-full flex flex-col gap-3">
      {graphError && (
        <Alert variant="error" title={t(lang, "case.graphErrorTitle")}>
          {graphError}
        </Alert>
      )}

      <GraphCanvas
        className="flex-1"
        graph={activeGraph}
        loading={graphLoading}
        title={activeCase ? `${activeCase.id} · ${localizeCaseTitle(activeCase, lang)}` : t(lang, "case.graphFallbackTitle")}
        selectedNodeId={selectedNode?.id ?? null}
        txById={txById}
        lang={lang}
        onNodeClick={(node) =>
          setSelectedNodeState({ caseId: activeCase?.id ?? null, node })
        }
        onEdgeClick={(edge) => {
          const txId = edge?.tx_ids?.[0];
          if (txId) onOpenTx?.(txId);
        }}
      />

      {selectedNode && (
        <Card className="p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="font-mono text-[13px] font-semibold text-[#111113] dark:text-[#F5F5F7]">
              {selectedNode.id}
            </span>
            <LocalizedRoleChip
              role={selectedNode.role || accountMap.get(selectedNode.id)?.ui_role}
              lang={lang}
            />
            <LocalizedRiskBadge
              score={selectedNode.risk_score}
              level={selectedNode.risk_level}
              lang={lang}
            />
            {selectedNode.short_history && <ShortHistoryBadge compact />}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="outline-primary"
              size="sm"
              onClick={() => onOpenAccount?.(selectedNode.id)}
            >
              {t(lang, "case.openAccountGraph")}
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setSelectedNodeState({ caseId: null, node: null })}
              aria-label={t(lang, "case.hideAccountCard")}
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </Button>
          </div>
        </Card>
      )}
    </div>
  );

  // Секция 1: Заголовок + Шкала скора (RiskRuler)
  const renderScoreSection = () => {
    if (!activeCase) return null;
    return (
      <div
        className={cx(
          "p-4 sm:p-5 space-y-4 rounded-t-xl border-b transition-colors duration-150",
          isHighRiskCase
            ? "bg-[#E5484D]/[0.04] border-[#E5484D]/25 dark:bg-[#1C1013] dark:border-[#E5484D]/30"
            : "bg-[#FAF9F6]/60 border-[#E7E5E4] dark:bg-[#1A1A1F]/40 dark:border-[#232329]"
        )}
      >
        <div className="space-y-1">
          <div className="text-xs font-mono text-[#78716C] dark:text-[#8E8E93]">
            {t(lang, "case.label", { id: activeCase.id })}
          </div>
          <h2 className="font-editorial text-xl font-semibold text-[#111113] dark:text-[#F5F5F7] leading-snug">
            {localizeCaseTitle(activeCase, lang)}
          </h2>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-baseline gap-1">
            <span
              className={cx(
                "text-4xl font-semibold tabular-nums tracking-tight",
                isHighRiskCase
                  ? "text-[#E5484D]"
                  : "text-[#111113] dark:text-[#F5F5F7]"
              )}
            >
              {activeScore}
            </span>
            <span className="text-base text-[#78716C] dark:text-[#8E8E93] tabular-nums">
              /100
            </span>
          </div>
          <LocalizedRiskBadge score={activeCase.score} level={activeLevel} lang={lang} />
        </div>

        <RiskRuler score={activeScore} threshold={70} lang={lang} />

        {anyShortHistory && (
          <div>
            <span className="inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset tabular-nums text-amber-700 dark:text-[#F5A623] bg-amber-500/10 ring-amber-500/30">
              {t(lang, "case.shortHistoryFull")}
            </span>
          </div>
        )}
      </div>
    );
  };

  // Секция 2: Почему сработало + Механика паттерна (Accordion)
  const renderReasonsSection = () => {
    const mechanicKey = activeCase?.type ? `case.mechanic.${activeCase.type}` : null;
    const mechanicText =
      mechanicKey && CASE_TYPE_MAP[activeCase.type] ? t(lang, mechanicKey) : null;
    return (
      <>
        <AccordionItem
          title={t(lang, "case.whyTriggered")}
          defaultOpen
          className="border-t-0"
          badge={
            <span className="text-xs text-[#78716C] dark:text-[#8E8E93] tabular-nums">
              {activeCase.peak_tx_id} · {totalPoints === activeScore
                ? `${totalPoints} ${t(lang, "case.pointsUnit")}`
                : `${activeScore}/100`}
            </span>
          }
        >
          <div className="space-y-3">
            {topReasons.length === 0 ? (
              <p className="text-xs text-[#78716C] dark:text-[#8E8E93]">
                {t(lang, "case.noReasons")}
              </p>
            ) : (
              <ul className="space-y-2.5">
                {topReasons.map((reason, idx) => {
                  const pts = Math.max(0, Number(reason.points) || 0);
                  const widthPct = Math.max(8, Math.round((pts / maxReasonPoints) * 100));
                  return (
                    <li key={`${reason.code}-${idx}`} className="space-y-1">
                      <div className="flex items-start justify-between gap-2 text-xs">
                        <span className="text-[#57534E] dark:text-[#D1D1D6] leading-snug">
                          {localizeReasonText(reason, lang)}
                        </span>
                        <span className="font-semibold tabular-nums text-[#111113] dark:text-[#F5F5F7] shrink-0">
                          +{pts}
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-[#F5F4F0] dark:bg-[#1A1A1F] overflow-hidden">
                        <div
                          className={cx("h-full rounded-full", getRiskBarFill(activeLevel))}
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </AccordionItem>
        {mechanicText && (
          <AccordionItem title={t(lang, "case.patternMechanics")} defaultOpen={false}>
            <p className="text-xs leading-relaxed text-[#57534E] dark:text-[#D1D1D6]">
              {mechanicText}
            </p>
          </AccordionItem>
        )}
      </>
    );
  };

  // Секция 3: Решение аналитика
  const renderReviewSection = () => (
    <div className="p-4 sm:p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-editorial text-sm font-semibold text-[#111113] dark:text-[#F5F5F7]">
          {t(lang, "case.decisionTitle")}
        </h3>
        <LocalizedReviewChip status={activeStatus} lang={lang} />
      </div>

      <div className="flex items-center gap-1.5 rounded-lg bg-[#FAF9F6] dark:bg-[#1A1A1F] border border-[#E7E5E4] dark:border-[#232329] px-2.5 py-1.5 text-xs text-[#57534E] dark:text-[#8E8E93]">
        <ShieldOff className="w-3.5 h-3.5 shrink-0 text-[#78716C] dark:text-[#8E8E93]" aria-hidden="true" />
        <span>{t(lang, "case.noAutoblock")}</span>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          variant={activeStatus === "flagged" ? "secondary" : "crimson"}
          icon={Flag}
          aria-pressed={activeStatus === "flagged"}
          onClick={() => handleToggleStatus("flagged")}
          className={cx(
            "flex-1 min-w-[180px] text-xs sm:text-sm px-3",
            activeStatus === "flagged" &&
              "border-[#E5484D] text-[#E5484D] bg-[#E5484D]/10 hover:bg-[#E5484D]/15 dark:border-[#E5484D]/70 dark:text-[#E5484D] dark:bg-[#E5484D]/15 dark:hover:bg-[#E5484D]/20 ring-1 ring-[#E5484D]/35"
          )}
        >
          {t(lang, "case.flagBtn")}
        </Button>
        <Button
          variant="secondary"
          icon={CheckCircle2}
          aria-pressed={activeStatus === "cleared"}
          onClick={() => handleToggleStatus("cleared")}
          className={cx(
            "flex-1 min-w-[160px] text-xs sm:text-sm px-3",
            activeStatus === "cleared" &&
              "border-[#30A46C] text-emerald-700 bg-emerald-500/10 hover:bg-emerald-500/15 dark:border-[#30A46C]/70 dark:text-[#30A46C] dark:bg-[#30A46C]/15 dark:hover:bg-[#30A46C]/20 ring-1 ring-[#30A46C]/35"
          )}
        >
          {t(lang, "case.clearBtn")}
        </Button>
      </div>

      <div className="space-y-1">
        <label
          htmlFor={`case-note-${activeCase?.id}`}
          className="block text-xs font-medium text-[#57534E] dark:text-[#8E8E93]"
        >
          {t(lang, "case.noteLabel")}
        </label>
        <textarea
          id={`case-note-${activeCase?.id}`}
          rows={2}
          value={activeNote}
          onChange={handleNoteChange}
          placeholder={t(lang, "case.notePlaceholder")}
          className="w-full rounded-lg border border-[#E7E5E4] dark:border-[#232329] bg-[#FAF9F6] dark:bg-[#0B0B0D] px-3 py-2 text-sm text-[#111113] dark:text-[#F5F5F7] placeholder:text-[#78716C] dark:placeholder:text-[#8E8E93] focus:outline-none focus:ring-2 focus:ring-[#111113] dark:focus:ring-[#F5F5F7] transition-colors duration-150"
        />
        <p className="text-xs text-[#78716C] dark:text-[#8E8E93]">
          {t(lang, "case.noteLocalOnly")}
        </p>
      </div>
    </div>
  );

  // Секция 4: ИИ-помощник расследования («Спросить помощника»)
  const activeQuickKey = activeCase ? quickQuestionByCase[activeCase.id] || null : null;
  const activeQuickAnswer =
    activeCase && activeQuickKey
      ? buildDeterministicFollowUp(activeQuickKey, activeCase, participants, lang)
      : null;

  const quickQuestions = [
    { key: "roles", label: t(lang, "assistant.q.roles") },
    { key: "priority", label: t(lang, "assistant.q.priority") },
    { key: "false_positive", label: t(lang, "assistant.q.falsePositive") },
  ];

  const activeCustomEntry = activeCase ? customAnswerByCase[activeCase.id] || null : null;

  const handleAskCustomQuestion = async (e) => {
    e.preventDefault();
    const trimmed = customQuestion.trim();
    if (!trimmed || !activeCase || qaThinking) return;
    const targetCase = activeCase;
    const targetParticipants = participants;
    const targetLang = lang;
    setQaThinking(true);
    setCustomQuestion("");
    try {
      const apiRes = await askCaseQuestion({
        datasetId: bundle?.dataset_id,
        caseId: targetCase.id,
        question: trimmed,
        lang: targetLang,
        bundle,
      });
      const answer = apiRes?.answer || buildCustomCaseAnswer(trimmed, targetCase, targetParticipants, targetLang);
      const source = apiRes?.source || "template";
      setCustomAnswerByCase((prev) => ({
        ...prev,
        [targetCase.id]: { question: trimmed, answer, source },
      }));
    } finally {
      setQaThinking(false);
    }
  };

  const renderExplainSection = () => (
    <div className="border-t border-[#E7E5E4] dark:border-[#232329]">
      {/* Кнопка-триггер «Спросить помощника» */}
      <button
        type="button"
        onClick={() => setAssistantOpen((prev) => !prev)}
        aria-expanded={assistantOpen}
        className="w-full flex items-center justify-between gap-2 px-4 sm:px-5 py-3.5 text-left transition-all duration-150 hover:bg-[#F5F4F0]/60 dark:hover:bg-[#1A1A1F]/60 cursor-pointer"
      >
        <span className="inline-flex items-center gap-2.5 min-w-0">
          <AssistantOrbIcon thinking={explainLoading || qaThinking} size={20} />
          <span className="font-editorial text-sm font-semibold text-[#111113] dark:text-[#F5F5F7] truncate">
            {t(lang, "assistant.trigger")}
          </span>
          <span className="rounded px-1.5 py-0.5 text-[10px] font-medium bg-[#F5F4F0] text-[#57534E] border border-[#E7E5E4] dark:bg-[#1A1A1F] dark:text-[#8E8E93] dark:border-[#232329] shrink-0">
            {t(lang, "assistant.badge")}
          </span>
        </span>
        <span className="inline-flex items-center gap-2 shrink-0">
          {activeExplain?.source === "llm" && (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-700 dark:text-[#30A46C]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#30A46C] animate-pulse" aria-hidden="true" />
              {t(lang, "assistant.sourceLlm")}
            </span>
          )}
          <ChevronDown
            className={cx(
              "w-4 h-4 text-[#635F59] dark:text-[#8E8E93] transition-transform duration-200",
              assistantOpen && "rotate-180"
            )}
            aria-hidden="true"
          />
        </span>
      </button>

      {assistantOpen && (
        <div className="px-4 sm:px-5 pb-4 sm:pb-5 pt-0.5 space-y-3 animate-fade-up">
          <Button
            variant="secondary"
            disabled={explainLoading}
            onClick={handleGenerateExplain}
            className="w-full"
          >
            {explainLoading ? (
              <AssistantOrbIcon thinking size={16} />
            ) : (
              <Sparkles className="w-4 h-4 text-[#F5A623] shrink-0" aria-hidden="true" />
            )}
            <span>
              {explainLoading
                ? t(lang, "assistant.loading")
                : activeExplain
                  ? t(lang, "assistant.refreshBtn")
                  : t(lang, "assistant.explainBtn")}
            </span>
          </Button>

          {explainError && (
            <Alert variant="error" title={t(lang, "assistant.errorTitle")}>
              {explainError}
            </Alert>
          )}

          {explainLoading && !activeExplain && (
            <div className="space-y-2">
              <SkeletonBlock className="h-8 w-full" />
              <SkeletonBlock className="h-24 w-full" />
            </div>
          )}

          {activeExplain?.draft && (
            <div className="rounded-xl border border-[#E7E5E4] dark:border-[#232329] overflow-hidden bg-[#FAF9F6] dark:bg-[#0B0B0D]">
              {/* Верхняя amber-плашка */}
              <div className="px-3.5 py-2 bg-[#F5A623]/12 dark:bg-[#F5A623]/15 border-b border-[#F5A623]/30 text-[11px] font-semibold tracking-wide text-amber-800 dark:text-[#F5A623]">
                {t(lang, "assistant.disclaimer")}
              </div>

              <div className="p-3.5 space-y-3.5 text-sm text-[#57534E] dark:text-[#D1D1D6]">
                {/* 1. Кратко */}
                {activeExplain.draft.summary && (
                  <div className="space-y-1">
                    <div className="text-xs font-semibold text-[#111113] dark:text-[#F5F5F7]">
                      {t(lang, "assistant.summary")}
                    </div>
                    <p className="text-xs leading-relaxed text-[#57534E] dark:text-[#D1D1D6]">
                      {activeExplain.draft.summary}
                    </p>
                  </div>
                )}

                {/* 2. Наблюдаемые факты */}
                {Array.isArray(activeExplain.draft.facts) &&
                  activeExplain.draft.facts.length > 0 && (
                    <div className="space-y-1">
                      <div className="text-xs font-semibold text-[#111113] dark:text-[#F5F5F7]">
                        {t(lang, "assistant.facts")}
                      </div>
                      <ul className="list-disc pl-4 space-y-1 text-xs leading-relaxed">
                        {activeExplain.draft.facts.map((fact, idx) => (
                          <li key={idx}>{fact}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                {/* 3. Чего система не знает — ВСЕГДА виден, янтарный акцент #F5A623 */}
                <div className="rounded-lg border border-[#F5A623]/35 bg-[#F5A623]/[0.08] dark:bg-[#F5A623]/[0.09] dark:border-[#F5A623]/30 p-3 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-1.5 text-xs font-semibold text-amber-900 dark:text-[#F5A623]">
                      <HelpCircle
                        className="w-4 h-4 text-[#F5A623] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{t(lang, "assistant.unknowns")}</span>
                    </div>
                    <span className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium bg-[#F5A623]/15 text-amber-800 dark:text-[#F5A623]">
                      {t(lang, "assistant.badge")}
                    </span>
                  </div>
                  <ul className="list-disc pl-5 space-y-1 text-xs leading-relaxed text-[#57534E] dark:text-[#D1D1D6]">
                    {(Array.isArray(activeExplain.draft.unknowns) &&
                    activeExplain.draft.unknowns.length > 0
                      ? activeExplain.draft.unknowns
                      : [
                          t(lang, "assistant.unknownDefault1"),
                          t(lang, "assistant.unknownDefault2"),
                          t(lang, "assistant.unknownDefault3"),
                        ]
                    ).map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>

                {/* 4. Что проверить дальше */}
                {Array.isArray(activeExplain.draft.next_steps) &&
                  activeExplain.draft.next_steps.length > 0 && (
                    <div className="space-y-1">
                      <div className="text-xs font-semibold text-[#111113] dark:text-[#F5F5F7]">
                        {t(lang, "assistant.nextSteps")}
                      </div>
                      <ul className="list-disc pl-4 space-y-1 text-xs leading-relaxed">
                        {activeExplain.draft.next_steps.map((step, idx) => (
                          <li key={idx}>{step}</li>
                        ))}
                      </ul>
                    </div>
                  )}
              </div>

              {/* Подвал черновика */}
              <div className="px-3.5 py-2.5 border-t border-[#E7E5E4] dark:border-[#232329] bg-[#F5F4F0] dark:bg-[#1A1A1F] space-y-2 text-xs text-[#57534E] dark:text-[#8E8E93]">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 min-w-0">
                    <span className="truncate">{t(lang, "assistant.anonymized")}</span>
                    {activeExplain?.source && activeExplain.source !== "llm" && (
                      <span className="text-[10px] opacity-45 shrink-0">
                        · {t(lang, "assistant.sourceTemplate")}
                      </span>
                    )}
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={copied ? Check : Copy}
                    onClick={handleCopyDraft}
                    className="shrink-0"
                  >
                    {copied ? t(lang, "assistant.copied") : t(lang, "assistant.copy")}
                  </Button>
                </div>

                {Array.isArray(activeExplain.sent_features) &&
                  activeExplain.sent_features.length > 0 && (
                    <details className="group">
                      <summary className="cursor-pointer select-none font-medium text-[#111113] dark:text-[#F5F5F7] hover:text-[#E5484D] dark:hover:text-[#E5484D] transition-colors duration-150">
                        {t(lang, activeExplain.source === "llm" ? "assistant.whatSent" : "assistant.inputs")}
                      </summary>
                      <dl className="mt-2 space-y-1 border-t border-[#E7E5E4] dark:border-[#232329] pt-2">
                        {activeExplain.sent_features.map((feat, idx) => (
                          <div
                            key={feat.key || idx}
                            className="flex items-baseline justify-between gap-3 text-xs"
                          >
                            <dt className="text-[#78716C] dark:text-[#8E8E93]">{feat.key}</dt>
                            <dd className="text-right font-medium text-[#111113] dark:text-[#F5F5F7] tabular-nums">
                              {String(feat.value ?? "—")}
                            </dd>
                          </div>
                        ))}
                      </dl>
                    </details>
                  )}
              </div>
            </div>
          )}

          {/* 3 быстрых детерминированных уточнения после получения объяснения */}
          {activeExplain?.draft && (
            <div className="space-y-2 pt-1">
              <div className="text-[11px] font-medium text-[#78716C] dark:text-[#8E8E93]">
                {t(lang, "assistant.quickTitle")}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {quickQuestions.map((q) => {
                  const isActive = activeQuickKey === q.key;
                  return (
                    <button
                      key={q.key}
                      type="button"
                      onClick={() =>
                        setQuickQuestionByCase((prev) => ({
                          ...prev,
                          [activeCase.id]: prev[activeCase.id] === q.key ? null : q.key,
                        }))
                      }
                      aria-pressed={isActive}
                      className={cx(
                        "rounded-lg border px-2.5 py-1.5 text-left text-xs font-medium transition-all duration-150 active:scale-[0.98] cursor-pointer",
                        isActive
                          ? "bg-[#1A1918] text-white border-[#1A1918] dark:bg-[#27272A] dark:border-[#52525B] dark:text-[#F5F5F7]"
                          : "bg-white text-[#57534E] border-[#E7E5E4] hover:border-[#D6D3D1] hover:bg-[#F5F4F0] dark:bg-[#131316] dark:text-[#D1D1D6] dark:border-[#232329] dark:hover:border-[#3A3A44] dark:hover:bg-[#1A1A1F]"
                      )}
                    >
                      {q.label}
                    </button>
                  );
                })}
              </div>

              {activeQuickAnswer && (
                <div className="rounded-lg border border-[#E7E5E4] dark:border-[#232329] bg-[#FAF9F6] dark:bg-[#1A1A1F]/70 p-3 text-xs leading-relaxed text-[#57534E] dark:text-[#D1D1D6] animate-fade-up">
                  {activeQuickAnswer}
                </div>
              )}
            </div>
          )}

          {/* Интерактивный вопрос помощнику по текущему делу */}
          <form onSubmit={handleAskCustomQuestion} className="pt-1 space-y-2">
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={customQuestion}
                onChange={(e) => setCustomQuestion(e.target.value)}
                placeholder={t(lang, "assistant.askPlaceholder")}
                disabled={qaThinking}
                className="flex-1 min-w-0 h-9 rounded-lg border border-[#E7E5E4] dark:border-[#232329] bg-[#FAF9F6] dark:bg-[#0B0B0D] px-3 text-xs text-[#111113] dark:text-[#F5F5F7] placeholder:text-[#78716C] dark:placeholder:text-[#8E8E93] focus:outline-none focus:ring-2 focus:ring-[#111113] dark:focus:ring-[#F5F5F7]"
              />
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={qaThinking || !customQuestion.trim()}
                aria-label={t(lang, "assistant.askBtn")}
                className="h-9 px-3 shrink-0"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
              </Button>
            </div>

            {qaThinking && (
              <div className="flex items-center gap-2 rounded-lg border border-[#E7E5E4] dark:border-[#232329] bg-[#FAF9F6] dark:bg-[#1A1A1F]/70 px-3 py-2 text-xs text-[#57534E] dark:text-[#8E8E93] animate-fade-up">
                <AssistantOrbIcon thinking size={16} />
                <span>{t(lang, "assistant.thinking")}</span>
              </div>
            )}

            {!qaThinking && activeCustomEntry && (
              <div className="rounded-lg border border-[#E7E5E4] dark:border-[#232329] bg-[#FAF9F6] dark:bg-[#1A1A1F]/70 p-3 space-y-1.5 text-xs animate-fade-up">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-[#111113] dark:text-[#F5F5F7]">
                    {activeCustomEntry.question}
                  </span>
                  <span className="text-[10px] shrink-0 text-[#78716C] dark:text-[#8E8E93]">
                    {activeCustomEntry.source === "llm" ? t(lang, "assistant.sourceLlm") : t(lang, "assistant.sourceTemplate")}
                  </span>
                </div>
                <p className="leading-relaxed text-[#57534E] dark:text-[#D1D1D6]">
                  {activeCustomEntry.answer}
                </p>
              </div>
            )}
          </form>
        </div>
      )}
    </div>
  );

  // Секция 5: Участники дела (компактная 2-колоночная сетка на широких экранах)
  const renderParticipantsSection = ({ borderTop = true } = {}) => (
    <AccordionItem
      title={t(lang, "case.participantsTitle")}
      defaultOpen
      className={!borderTop ? "border-t-0" : undefined}
      badge={
        <span className="text-xs text-[#78716C] dark:text-[#8E8E93] tabular-nums">
          {participants.length}
        </span>
      }
    >
      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {participants.map((acc) => (
          <li
            key={acc.id}
            className="rounded-lg border border-[#E7E5E4]/80 dark:border-[#232329] bg-[#FAF9F6]/70 dark:bg-[#1A1A1F]/40 px-3 py-2 space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onOpenAccount?.(acc.id)}
                className="font-mono text-[13px] font-semibold text-[#111113] dark:text-[#F5F5F7] hover:text-[#E5484D] dark:hover:text-[#E5484D] underline decoration-[#E7E5E4] dark:decoration-[#232329] underline-offset-4 hover:decoration-[#E5484D] transition-colors duration-150 cursor-pointer"
              >
                {acc.id}
              </button>
              <div className="flex items-center gap-1.5 shrink-0">
                {acc.short_history && <ShortHistoryBadge compact />}
                <LocalizedRiskBadge score={acc.risk_score} level={acc.risk_level} lang={lang} />
              </div>
            </div>
            <div>
              <LocalizedRoleChip role={acc.ui_role} lang={lang} />
            </div>
          </li>
        ))}
      </ul>
    </AccordionItem>
  );

  // Левая колонка — очередь дел
  const renderCaseListColumn = () => (
    <aside
      className={cx(
        "w-full flex-col gap-3 h-full",
        mobileOpen ? "hidden md:flex" : "flex"
      )}
    >
      {/* Прогресс-бар */}
      <Card className="p-3.5 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-[#111113] dark:text-[#F5F5F7] tabular-nums">
            {t(lang, "case.reviewedProgress", { done: reviewedCount, total: cases.length })}
          </span>
          <span className="text-[#78716C] dark:text-[#8E8E93] tabular-nums">
            {reviewProgressPct}%
          </span>
        </div>
        <div className="h-1 w-full rounded-full bg-[#F5F4F0] dark:bg-[#1A1A1F] overflow-hidden">
          <div
            className="h-full bg-[#111113] dark:bg-[#F5F5F7] rounded-full transition-all duration-150"
            style={{ width: `${reviewProgressPct}%` }}
          />
        </div>
      </Card>

      {/* Фильтры по типу схемы */}
      {availableTypes.length > 1 && (
        <div
          role="group"
          aria-label={t(lang, "case.filterAria")}
          className="flex flex-wrap gap-1.5"
        >
          <button
            type="button"
            onClick={() => setTypeFilter("all")}
            aria-pressed={activeFilter === "all"}
            className={cx(
              "min-h-[36px] sm:min-h-[28px] px-2.5 rounded-lg text-xs font-medium border transition-all duration-150 active:scale-[0.98] cursor-pointer tabular-nums",
              activeFilter === "all"
                ? "bg-[#111113] text-white border-[#111113] dark:bg-[#F5F5F7] dark:text-[#0B0B0D] dark:border-[#F5F5F7]"
                : "bg-white text-[#57534E] border-[#E7E5E4] hover:border-[#D6D3D1] hover:bg-[#F5F4F0] dark:bg-[#131316] dark:text-[#8E8E93] dark:border-[#232329] dark:hover:border-[#3A3A44] dark:hover:bg-[#1A1A1F]"
            )}
          >
            {t(lang, "filter.all")} ({cases.length})
          </button>
          {availableTypes.map((typeItem) => {
            const count = cases.filter((c) => c.type === typeItem.key).length;
            const active = activeFilter === typeItem.key;
            return (
              <button
                key={typeItem.key}
                type="button"
                onClick={() => setTypeFilter(typeItem.key)}
                aria-pressed={active}
                className={cx(
                  "min-h-[36px] sm:min-h-[28px] px-2.5 rounded-lg text-xs font-medium border transition-all duration-150 active:scale-[0.98] cursor-pointer tabular-nums",
                  active
                    ? "bg-[#111113] text-white border-[#111113] dark:bg-[#F5F5F7] dark:text-[#0B0B0D] dark:border-[#F5F5F7]"
                    : "bg-white text-[#57534E] border-[#E7E5E4] hover:border-[#D6D3D1] hover:bg-[#F5F4F0] dark:bg-[#131316] dark:text-[#8E8E93] dark:border-[#232329] dark:hover:border-[#3A3A44] dark:hover:bg-[#1A1A1F]"
                )}
              >
                {t(lang, `case.type.${typeItem.key}`)} ({count})
              </button>
            );
          })}
        </div>
      )}

      {/* Топ-2 приоритетных дела в сайдбаре */}
      <div className="space-y-2.5">
        {sidebarCases.map((c) => {
          const isSelected = activeCase?.id === c.id;
          const level = resolveRiskLevel(c.score, c.risk_level ?? c.level);
          const TypeIcon = CASE_TYPE_MAP[c.type]?.Icon || GitCommitHorizontal;
          const reviewStatus = reviews?.[c.id]?.status;
          const showAtm = hasAtmChannel(c.channels);

          return (
            <Card
              key={c.id}
              onClick={() => handleSelectCase(c.id)}
              role="button"
              tabIndex={0}
              aria-current={isSelected ? "true" : undefined}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  handleSelectCase(c.id);
                }
              }}
              className={cx(
                "p-3.5 border-l-[3px] cursor-pointer card-interactive",
                getRiskLeftBorder(level),
                isSelected
                  ? "bg-[#FAF9F6] dark:bg-[#1B1B22] border-[#111113]/40 dark:border-[#E5484D]/60 ring-1 ring-inset ring-[#111113]/25 dark:ring-[#E5484D]/45 shadow-xs"
                  : "hover:bg-[#FAF9F6] hover:border-[#D6D3D1] dark:hover:bg-[#1A1A1F]/70 dark:hover:border-[#3A3A44]"
              )}
            >
              {/* Строка 1: иконка + полный заголовок без truncate + RiskBadge */}
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-1.5 min-w-0">
                  <TypeIcon
                    className="w-4 h-4 text-[#78716C] dark:text-[#8E8E93] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span className="text-sm font-semibold text-[#111113] dark:text-[#F5F5F7] leading-snug break-words">
                    {localizeCaseTitle(c, lang)}
                  </span>
                </div>
                <LocalizedRiskBadge score={c.score} level={level} lang={lang} />
              </div>

              {/* Строка 2: путь моноширинным шрифтом */}
              <div className="mt-1.5 font-mono text-[13px] text-[#57534E] dark:text-[#D1D1D6] truncate">
                {formatCasePath(c.accounts)}
              </div>

              {/* Строка 3: чипы-метрики */}
              <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] tabular-nums">
                <span className="rounded bg-[#F5F4F0] dark:bg-[#1A1A1F] px-1.5 py-0.5 text-[#57534E] dark:text-[#D1D1D6]">
                  {["structuring", "night_burst"].includes(c.type) ? formatAmount(c.total_out) : `${formatAmount(c.total_in)} → ${formatAmount(c.total_out)}`}
                </span>
                <span className="rounded bg-[#F5F4F0] dark:bg-[#1A1A1F] px-1.5 py-0.5 text-[#57534E] dark:text-[#D1D1D6]">
                  {c.n_tx} {t(lang, "case.opsUnit")}
                </span>
                <span className="rounded bg-[#F5F4F0] dark:bg-[#1A1A1F] px-1.5 py-0.5 text-[#57534E] dark:text-[#D1D1D6]">
                  {formatDurationLocalized(c.duration_min, lang)}
                </span>
                {showAtm && (
                  <span className="rounded bg-[#F5F4F0] dark:bg-[#1A1A1F] px-1.5 py-0.5 text-[#57534E] dark:text-[#D1D1D6]">
                    {t(lang, "case.atmCashout")}
                  </span>
                )}
              </div>

              {/* Строка 4: главная причина */}
              {localizeReasonText(c.top_reasons?.[0], lang) && (
                <p className="mt-2 text-xs text-[#57534E] dark:text-[#8E8E93] line-clamp-1">
                  {localizeReasonText(c.top_reasons[0], lang)}
                </p>
              )}

              {/* Низ: ReviewChip + индикатор активного дела */}
              <div className="mt-2.5 flex items-center justify-between gap-2">
                <LocalizedReviewChip status={reviewStatus} lang={lang} />
                <div className="flex items-center gap-1.5 shrink-0">
                  {isSelected && (
                    <span className="rounded px-1.5 py-0.5 text-[10px] font-semibold bg-[#111113] text-white dark:bg-[#E5484D]/20 dark:text-[#E5484D]">
                      {t(lang, "case.activeBadge")}
                    </span>
                  )}
                  <span className="font-mono text-[11px] text-[#78716C] dark:text-[#8E8E93]">
                    {c.id}
                  </span>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Кнопка открытия полной очереди дел с сортировкой и поиском */}
      <button
        type="button"
        onClick={() => setAllCasesOpen(true)}
        className="w-full flex items-center justify-between gap-2 rounded-xl border border-[#E7E5E4] dark:border-[#232329] bg-white dark:bg-[#131316] px-3.5 py-2.5 text-xs font-medium text-[#111113] dark:text-[#F5F5F7] hover:bg-[#FAF9F6] hover:border-[#D6D3D1] dark:hover:bg-[#1A1A1F] dark:hover:border-[#3A3A44] transition-all duration-150 active:scale-[0.98] cursor-pointer"
      >
        <span className="inline-flex items-center gap-2 min-w-0">
          <SlidersHorizontal className="w-3.5 h-3.5 text-[#78716C] dark:text-[#8E8E93] shrink-0" aria-hidden="true" />
          <span className="truncate">
            {hiddenCasesCount > 0
              ? t(lang, "case.moreCasesBtn", { more: hiddenCasesCount, total: filteredCases.length })
              : t(lang, "case.allCasesBtn", { total: cases.length })}
          </span>
        </span>
        <ArrowRight className="w-3.5 h-3.5 text-[#78716C] dark:text-[#8E8E93] shrink-0" aria-hidden="true" />
      </button>

      {/* Ссылка на операции среднего риска — выравнивается по нижней границе графа на desktop */}
      {mediumTxCount > 0 && (
        <button
          type="button"
          onClick={() => onOpenMediumTx?.()}
          className="w-full md:flex-1 flex items-center rounded-xl border border-[#F5A623]/35 bg-[#F5A623]/10 px-4 py-3 text-left text-xs font-medium leading-relaxed text-amber-800 dark:text-[#F5A623] hover:bg-[#F5A623]/15 transition-all duration-150 active:scale-[0.98] cursor-pointer"
        >
          <span>{t(lang, "case.mediumTxBanner", { count: mediumTxCount })}</span>
        </button>
      )}
    </aside>
  );

  return (
    <div className="space-y-4">
      {/* Верхний ряд: очередь дел слева + граф справа (одинаковая высота на desktop) */}
      <div className="grid grid-cols-1 md:grid-cols-[320px_minmax(0,1fr)] xl:grid-cols-[340px_minmax(0,1fr)] gap-4 items-stretch">
        {renderCaseListColumn()}

        {activeCase && (
          <div
            key={activeCaseKey}
            className={cx(
              "min-w-0 w-full animate-fade-up",
              mobileOpen ? "block" : "hidden md:block"
            )}
          >
            {/* Mobile: липкая шапка «← Дела» + заголовок + бейдж + подвкладки */}
            <div className="md:hidden sticky top-14 z-20 -mx-4 px-4 pt-2 pb-2.5 mb-3 bg-[#FAF9F6]/95 dark:bg-[#0B0B0D]/95 backdrop-blur-xs border-b border-[#E7E5E4] dark:border-[#232329] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  className="min-h-[44px] inline-flex items-center gap-1.5 text-sm font-medium text-[#111113] dark:text-[#F5F5F7] hover:text-[#E5484D] dark:hover:text-[#E5484D] cursor-pointer shrink-0 transition-colors duration-150"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  <span>{t(lang, "case.mobileBack")}</span>
                </button>
                <span className="font-editorial text-sm font-semibold text-[#111113] dark:text-[#F5F5F7] truncate">
                  {localizeCaseTitle(activeCase, lang)}
                </span>
                <LocalizedRiskBadge score={activeCase.score} level={activeLevel} lang={lang} />
              </div>

              <div
                role="tablist"
                aria-label={t(lang, "tab.aria")}
                className="grid grid-cols-3 rounded-lg border border-[#E7E5E4] dark:border-[#232329] overflow-hidden bg-white dark:bg-[#131316]"
              >
                {[
                  { key: "graph", label: t(lang, "case.mobileTabGraph") },
                  { key: "analysis", label: t(lang, "case.mobileTabAnalysis") },
                  { key: "participants", label: t(lang, "case.mobileTabParticipants") },
                ].map((tab, idx) => {
                  const active = mobileTab === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setMobileTab(tab.key)}
                      className={cx(
                        "min-h-[40px] px-2 text-xs font-medium transition-all duration-150 active:scale-[0.98] cursor-pointer",
                        idx > 0 && "border-l border-[#E7E5E4] dark:border-[#232329]",
                        active
                          ? "bg-[#111113] text-white dark:bg-[#F5F5F7] dark:text-[#0B0B0D]"
                          : "text-[#57534E] hover:bg-[#F5F4F0] dark:text-[#8E8E93] dark:hover:bg-[#1A1A1F]"
                      )}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Mobile содержимое по подвкладкам */}
            <div className="md:hidden space-y-4 pb-20">
              {mobileTab === "graph" && renderGraphSection()}
              {mobileTab === "analysis" && (
                <Card className="overflow-hidden">
                  {renderScoreSection()}
                  {renderReasonsSection()}
                  <div className="border-t border-[#EAE6DF] dark:border-[#232329]">{renderReviewSection()}</div>
                  {renderExplainSection()}
                </Card>
              )}
              {mobileTab === "participants" && (
                <Card>{renderParticipantsSection({ borderTop: false })}</Card>
              )}
            </div>

            {/* Mobile липкая нижняя панель с 2 кнопками ревью по 50% */}
            <div className="md:hidden fixed bottom-0 left-0 right-0 z-20 bg-white dark:bg-[#131316] border-t border-[#E7E5E4] dark:border-[#232329] p-2.5 grid grid-cols-2 gap-2">
              <Button
                variant={activeStatus === "flagged" ? "secondary" : "crimson"}
                icon={Flag}
                aria-pressed={activeStatus === "flagged"}
                onClick={() => handleToggleStatus("flagged")}
                className={cx(
                  "w-full min-h-[44px]",
                  activeStatus === "flagged" &&
                    "border-[#E5484D] text-[#E5484D] bg-[#E5484D]/10 dark:border-[#E5484D]/70 dark:text-[#E5484D] dark:bg-[#E5484D]/15 ring-1 ring-[#E5484D]/35"
                )}
              >
                {t(lang, "case.flagBtnShort")}
              </Button>
              <Button
                variant="secondary"
                icon={CheckCircle2}
                aria-pressed={activeStatus === "cleared"}
                onClick={() => handleToggleStatus("cleared")}
                className={cx(
                  "w-full min-h-[44px]",
                  activeStatus === "cleared" &&
                    "border-[#30A46C] text-emerald-700 bg-emerald-500/10 dark:border-[#30A46C]/70 dark:text-[#30A46C] dark:bg-[#30A46C]/15 ring-1 ring-[#30A46C]/35"
                )}
              >
                {t(lang, "case.clearBtnShort")}
              </Button>
            </div>

            {/* Desktop & Tablet: граф в верхнем ряду */}
            <div className="hidden md:block w-full min-w-0 h-full">
              {renderGraphSection()}
            </div>
          </div>
        )}
      </div>

      {/* Нижний ряд (Desktop & Tablet): карточка дела слева + расширенная аналитика справа на одном уровне */}
      {activeCase && (
        <div
          key={`${activeCaseKey}-details`}
          className="hidden md:grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch animate-fade-up"
        >
          <Card className="lg:col-span-5 w-full h-full flex flex-col overflow-hidden">
            {renderScoreSection()}
            {renderReasonsSection()}
          </Card>

          <Card className="lg:col-span-7 w-full h-full flex flex-col overflow-hidden">
            {renderReviewSection()}
            {renderExplainSection()}
            {renderParticipantsSection()}
          </Card>
        </div>
      )}

      {/* Модалка полной очереди дел с поиском, статусом и сортировкой */}
      <Modal
        open={allCasesOpen}
        onClose={() => setAllCasesOpen(false)}
        title={t(lang, "case.allCasesTitle", { count: cases.length })}
        maxWidth="max-w-3xl"
      >
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-[#78716C] dark:text-[#8E8E93] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={caseSearch}
                onChange={(e) => setCaseSearch(e.target.value)}
                placeholder={t(lang, "case.searchPlaceholder")}
                className="w-full h-9 pl-9 pr-8 rounded-lg border border-[#E7E5E4] dark:border-[#232329] bg-[#FAF9F6] dark:bg-[#0B0B0D] text-xs sm:text-sm text-[#111113] dark:text-[#F5F5F7] placeholder:text-[#78716C] dark:placeholder:text-[#8E8E93] focus:outline-none focus:ring-2 focus:ring-[#111113] dark:focus:ring-[#F5F5F7]"
              />
              {caseSearch && (
                <button
                  type="button"
                  onClick={() => setCaseSearch("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#78716C] hover:text-[#111113] dark:text-[#8E8E93] dark:hover:text-[#F5F5F7] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <label
                htmlFor="case-queue-sort"
                className="text-xs text-[#78716C] dark:text-[#8E8E93] whitespace-nowrap"
              >
                {t(lang, "case.sortLabel")}
              </label>
              <select
                id="case-queue-sort"
                value={caseSort}
                onChange={(e) => setCaseSort(e.target.value)}
                className="h-9 rounded-lg border border-[#E7E5E4] dark:border-[#232329] bg-white dark:bg-[#131316] px-2.5 text-xs font-medium text-[#111113] dark:text-[#F5F5F7] focus:outline-none focus:ring-2 focus:ring-[#111113] dark:focus:ring-[#F5F5F7] cursor-pointer"
              >
                <option value="priority">{t(lang, "case.sort.priority")}</option>
                <option value="risk">{t(lang, "case.sort.risk")}</option>
                <option value="amount">{t(lang, "case.sort.amount")}</option>
                <option value="duration">{t(lang, "case.sort.duration")}</option>
                <option value="txCount">{t(lang, "case.sort.txCount")}</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {["all", "unreviewed", "flagged", "cleared"].map((stKey) => {
              const active = caseStatusFilter === stKey;
              return (
                <button
                  key={stKey}
                  type="button"
                  onClick={() => setCaseStatusFilter(stKey)}
                  aria-pressed={active}
                  className={cx(
                    "px-2.5 py-1 rounded-lg text-xs font-medium border transition-all duration-150 cursor-pointer",
                    active
                      ? "bg-[#111113] text-white border-[#111113] dark:bg-[#F5F5F7] dark:text-[#0B0B0D] dark:border-[#F5F5F7]"
                      : "bg-white text-[#57534E] border-[#E7E5E4] hover:bg-[#F5F4F0] dark:bg-[#131316] dark:text-[#8E8E93] dark:border-[#232329] dark:hover:bg-[#1A1A1F]"
                  )}
                >
                  {t(lang, `case.statusFilter.${stKey}`)}
                </button>
              );
            })}
          </div>

          {modalCases.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#78716C] dark:text-[#8E8E93]">
              {t(lang, "case.noMatchingCases")}
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[55vh] overflow-y-auto pr-0.5">
              {modalCases.map((c) => {
                const isSelected = activeCase?.id === c.id;
                const level = resolveRiskLevel(c.score, c.risk_level ?? c.level);
                const TypeIcon = CASE_TYPE_MAP[c.type]?.Icon || GitCommitHorizontal;
                const reviewStatus = reviews?.[c.id]?.status;
                const showAtm = hasAtmChannel(c.channels);

                return (
                  <Card
                    key={c.id}
                    onClick={() => {
                      handleSelectCase(c.id);
                      setAllCasesOpen(false);
                    }}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        handleSelectCase(c.id);
                        setAllCasesOpen(false);
                      }
                    }}
                    className={cx(
                      "p-3.5 border-l-[3px] cursor-pointer transition-all duration-150",
                      getRiskLeftBorder(level),
                      isSelected
                        ? "bg-[#FAF9F6] dark:bg-[#1B1B22] border-[#111113]/40 dark:border-[#E5484D]/60 ring-1 ring-inset ring-[#111113]/25 dark:ring-[#E5484D]/45"
                        : "hover:bg-[#FAF9F6] hover:border-[#D6D3D1] dark:hover:bg-[#1A1A1F]/70 dark:hover:border-[#3A3A44]"
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-1.5 min-w-0">
                        <TypeIcon
                          className="w-4 h-4 text-[#78716C] dark:text-[#8E8E93] shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span className="text-sm font-semibold text-[#111113] dark:text-[#F5F5F7] leading-snug break-words">
                          {localizeCaseTitle(c, lang)}
                        </span>
                      </div>
                      <LocalizedRiskBadge score={c.score} level={level} lang={lang} />
                    </div>

                    <div className="mt-1.5 font-mono text-xs text-[#57534E] dark:text-[#D1D1D6] truncate">
                      {formatCasePath(c.accounts)}
                    </div>

                    <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] tabular-nums">
                      <span className="rounded bg-[#F5F4F0] dark:bg-[#1A1A1F] px-1.5 py-0.5 text-[#57534E] dark:text-[#D1D1D6]">
                        {formatAmount(c.total_in)} → {formatAmount(c.total_out)}
                      </span>
                      <span className="rounded bg-[#F5F4F0] dark:bg-[#1A1A1F] px-1.5 py-0.5 text-[#57534E] dark:text-[#D1D1D6]">
                        {c.n_tx} {t(lang, "case.opsUnit")}
                      </span>
                      <span className="rounded bg-[#F5F4F0] dark:bg-[#1A1A1F] px-1.5 py-0.5 text-[#57534E] dark:text-[#D1D1D6]">
                        {formatDurationLocalized(c.duration_min, lang)}
                      </span>
                      {showAtm && (
                        <span className="rounded bg-[#F5F4F0] dark:bg-[#1A1A1F] px-1.5 py-0.5 text-[#57534E] dark:text-[#D1D1D6]">
                          {t(lang, "case.atmCashout")}
                        </span>
                      )}
                    </div>

                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      <LocalizedReviewChip status={reviewStatus} lang={lang} />
                      <div className="flex items-center gap-1.5 shrink-0">
                        {isSelected && (
                          <span className="rounded px-1.5 py-0.5 text-[10px] font-semibold bg-[#111113] text-white dark:bg-[#E5484D]/20 dark:text-[#E5484D]">
                            {t(lang, "case.activeBadge")}
                          </span>
                        )}
                        <span className="font-mono text-[11px] text-[#78716C] dark:text-[#8E8E93]">
                          {c.id}
                        </span>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}

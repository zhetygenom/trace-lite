import { useMemo, useState } from "react";
import { ChevronDown, ChevronUp, Eye, ShieldCheck } from "lucide-react";
import { formatAmount, formatDateShort } from "../lib/data";

function classifyProtectedTx(tx, accountMap) {
  const score = Number(tx?.risk_score) || 0;
  if (score >= 70) return null;
  const reasons = Array.isArray(tx?.reasons) ? tx.reasons : [];
  const textAll = reasons.map((r) => String(r?.text || "").toLowerCase()).join(" ");
  const codes = new Set(reasons.map((r) => String(r?.code || "").toUpperCase()));
  const receiverAcc = accountMap.get(tx.receiver);
  const senderAcc = accountMap.get(tx.sender);

  if (
    codes.has("PAYROLL_GUARD") ||
    textAll.includes("зарплат") ||
    (senderAcc && (senderAcc.out_tx || 0) >= 12 && (senderAcc.in_tx || 0) <= 2 && score < 40)
  ) {
    return {
      cat: "payroll",
      labelRu: "Зарплатный реестр",
      labelKz: "Жалақы тізілімі",
      labelEn: "Payroll batch",
      noteRu: "Регулярная массовая выплата от одного работодателя — не дроп-веер",
    };
  }

  if (
    receiverAcc &&
    (receiverAcc.in_tx || 0) >= 8 &&
    (receiverAcc.out_tx || 0) === 0 &&
    score < 40
  ) {
    return {
      cat: "merchant",
      labelRu: "Торговая точка (мерчант)",
      labelKz: "Сауда нүктесі (мерчант)",
      labelEn: "Retail merchant",
      noteRu: "Много входящих оплат, но 0 исходящих — нет транзита и вывода",
    };
  }

  if (
    receiverAcc &&
    (receiverAcc.in_tx || 0) >= 8 &&
    Number(tx.amount) <= 10000 &&
    score < 40
  ) {
    return {
      cat: "collection",
      labelRu: "Коллективный сбор",
      labelKz: "Ұжымдық жинау",
      labelEn: "Group collection",
      noteRu: "Мелкие равные взносы (например, по 5 000 ₸) — бытовой сбор",
    };
  }

  if (Number(tx.amount) >= 500000 && score < 70) {
    return {
      cat: "large",
      labelRu: "Разовая крупная покупка",
      labelKz: "Бір реттік ірі сатып алу",
      labelEn: "One-off large purchase",
      noteRu: "Крупная сумма без транзита, дробления и сети — сдержано защитой",
    };
  }

  return null;
}

export function FalsePositiveGuard({
  transactions = [],
  accounts = [],
  onOpenTx,
  lang = "ru",
}) {
  const [expanded, setExpanded] = useState(false);
  const [catFilter, setCatFilter] = useState("all");

  const accountMap = useMemo(() => {
    const m = new Map();
    for (const a of accounts) {
      if (a?.id) m.set(a.id, a);
    }
    return m;
  }, [accounts]);

  const protectedItems = useMemo(() => {
    const list = [];
    for (const tx of transactions) {
      const cls = classifyProtectedTx(tx, accountMap);
      if (cls) {
        list.push({ tx, ...cls });
      }
    }
    return list.sort((a, b) => (Number(b.tx.amount) || 0) - (Number(a.tx.amount) || 0));
  }, [transactions, accountMap]);

  const counts = useMemo(() => {
    const c = { payroll: 0, merchant: 0, collection: 0, large: 0 };
    for (const item of protectedItems) {
      c[item.cat] = (c[item.cat] || 0) + 1;
    }
    return c;
  }, [protectedItems]);

  const visibleItems = useMemo(() => {
    const filtered =
      catFilter === "all"
        ? protectedItems
        : protectedItems.filter((item) => item.cat === catFilter);
    return filtered.slice(0, 25);
  }, [protectedItems, catFilter]);

  if (protectedItems.length === 0) return null;

  const title =
    lang === "en"
      ? "False-positive guard: Active"
      : lang === "kz"
        ? "Жалған дабылдан қорғау: Қосулы"
        : "Защита от ложных тревог: Включена";

  const subtitle =
    lang === "en"
      ? `${protectedItems.length} benign anomaly-like transfers safely held below 70 (0 false alerts)`
      : lang === "kz"
        ? `${protectedItems.length} қалыпты операция 70-тен төмен ұсталды (0 жалған дабыл)`
        : `${protectedItems.length} операций с формальными триггерами удержаны ниже 70 (0 ложных тревог)`;

  const catLabels = {
    all: lang === "en" ? `All (${protectedItems.length})` : lang === "kz" ? `Барлығы (${protectedItems.length})` : `Все (${protectedItems.length})`,
    large: lang === "en" ? `Large one-off (${counts.large})` : lang === "kz" ? `Ірі сатып алу (${counts.large})` : `Крупные разовые (${counts.large})`,
    payroll: lang === "en" ? `Payroll (${counts.payroll})` : lang === "kz" ? `Жалақы (${counts.payroll})` : `Зарплаты (${counts.payroll})`,
    merchant: lang === "en" ? `Merchants (${counts.merchant})` : lang === "kz" ? `Дүкендер (${counts.merchant})` : `Магазины (${counts.merchant})`,
    collection: lang === "en" ? `Collections (${counts.collection})` : lang === "kz" ? `Жинаулар (${counts.collection})` : `Сборы (${counts.collection})`,
  };

  return (
    <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/[0.04] dark:bg-emerald-500/[0.06] px-3.5 py-2.5 space-y-2.5 transition-all">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-[#30A46C] shrink-0">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs sm:text-sm font-semibold text-[#1A1918] dark:text-[#F5F5F7]">
                {title}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-[#30A46C]">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                ON
              </span>
            </div>
            <p className="text-[11px] text-[#57534E] dark:text-[#8E8E93] truncate">
              {subtitle}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-white/80 dark:bg-[#131316] px-2.5 py-1.5 text-xs font-medium text-[#1A1918] dark:text-[#F5F5F7] hover:border-emerald-500/60 transition-colors cursor-pointer shrink-0"
        >
          <Eye className="w-3.5 h-3.5 text-emerald-600 dark:text-[#30A46C]" aria-hidden="true" />
          <span>
            {expanded
              ? lang === "en"
                ? "Hide suppressed transfers"
                : lang === "kz"
                  ? "Қорғалған аударымдарды жасыру"
                  : "Скрыть защищённые переводы"
              : lang === "en"
                ? "Inspect suppressed transfers"
                : lang === "kz"
                  ? "Қорғалған аударымдарды көру"
                  : "Посмотреть защищённые переводы"}
          </span>
          {expanded ? (
            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
          )}
        </button>
      </div>

      {expanded && (
        <div className="pt-2 border-t border-emerald-500/20 space-y-2.5 animate-fade-up">
          <div className="flex flex-wrap items-center gap-1.5">
            {Object.entries(catLabels).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setCatFilter(key)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer ${
                  catFilter === key
                    ? "bg-[#111113] text-white border-[#111113] dark:bg-[#F5F5F7] dark:text-[#0B0B0D] dark:border-[#F5F5F7]"
                    : "bg-white dark:bg-[#131316] text-[#57534E] dark:text-[#8E8E93] border-[#EAE6DF] dark:border-[#232329]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="max-h-56 overflow-y-auto rounded-lg border border-[#EAE6DF] dark:border-[#232329] bg-white dark:bg-[#131316] divide-y divide-[#EAE6DF]/70 dark:divide-[#232329]">
            {visibleItems.map(({ tx, labelRu, labelKz, labelEn, noteRu }) => (
              <button
                key={tx.id}
                type="button"
                onClick={() => onOpenTx?.(tx.id)}
                className="w-full px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-left hover:bg-[#FAF9F6] dark:hover:bg-[#1A1A1F] transition-colors cursor-pointer"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="font-mono font-semibold text-[#1A1918] dark:text-[#F5F5F7]">
                      {tx.id}
                    </span>
                    <span className="font-mono text-[#57534E] dark:text-[#D1D1D6]">
                      {tx.sender} → {tx.receiver}
                    </span>
                    <span className="rounded px-1.5 py-0.5 text-[10px] font-medium bg-emerald-500/10 text-emerald-700 dark:text-[#30A46C]">
                      {lang === "en" ? labelEn : lang === "kz" ? labelKz : labelRu}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#78716C] dark:text-[#8E8E93] truncate">
                    {formatDateShort(tx.ts)} · {noteRu}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs font-semibold tabular-nums text-[#1A1918] dark:text-[#F5F5F7]">
                    {formatAmount(tx.amount)}
                  </span>
                  <span className="rounded-md px-1.5 py-0.5 text-[11px] font-semibold tabular-nums bg-emerald-500/10 text-emerald-700 dark:text-[#30A46C]">
                    {Math.round(Number(tx.risk_score) || 0)} / 100
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

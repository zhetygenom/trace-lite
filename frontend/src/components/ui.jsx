import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRightLeft,
  Banknote,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Database,
  FileSpreadsheet,
  Flag,
  Info,
  Loader2,
  Moon,
  RotateCw,
  Sun,
  Upload,
  User,
  X,
} from "lucide-react";
import { riskLevelLabel, roleLabel } from "../lib/data";
import { t } from "../lib/i18n";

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

const intFormatter = new Intl.NumberFormat("ru-RU", {
  maximumFractionDigits: 0,
});

function formatInt(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return "0";
  return intFormatter.format(Math.round(num)).replace(/[\u00A0\u202F]/g, " ");
}

function cx(...parts) {
  return parts.filter(Boolean).join(" ");
}

// 1. Button
const BUTTON_VARIANTS = {
  primary:
    "bg-[#111113] text-white border border-transparent hover:bg-[#27272A] active:bg-[#3F3F46] dark:bg-[#F5F5F7] dark:text-[#0B0B0D] dark:hover:bg-white dark:active:bg-[#E5E5EA]",
  danger:
    "bg-[#E5484D] text-white border border-transparent hover:bg-[#D13B40] active:bg-[#B83237]",
  crimson:
    "bg-[#E5484D] text-white border border-transparent hover:bg-[#D13B40] active:bg-[#B83237]",
  secondary:
    "bg-white text-[#111113] border border-[#E7E5E4] hover:bg-[#F5F4F0] active:bg-[#ECEAE4] dark:bg-[#131316] dark:text-[#F5F5F7] dark:border-[#232329] dark:hover:bg-[#1A1A1F] dark:active:bg-[#232329]",
  "outline-primary":
    "bg-transparent text-[#E5484D] border border-[#E5484D]/60 hover:bg-[#E5484D]/10 active:bg-[#E5484D]/15",
  ghost:
    "bg-transparent text-[#57534E] border border-transparent hover:bg-[#F5F4F0] hover:text-[#111113] active:bg-[#ECEAE4] dark:text-[#8E8E93] dark:hover:bg-[#1A1A1F] dark:hover:text-[#F5F5F7] dark:active:bg-[#232329]",
};

const BUTTON_SIZES = {
  sm: "min-h-[44px] sm:min-h-[32px] px-2.5 text-xs gap-1.5",
  md: "min-h-[44px] sm:min-h-[36px] px-3.5 text-sm gap-2",
  lg: "min-h-[44px] px-4 text-sm gap-2",
  icon: "min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] p-2",
};

export function Button({
  variant = "secondary",
  size = "md",
  icon: Icon,
  className,
  children,
  type = "button",
  ...props
}) {
  return (
    <button
      type={type}
      className={cx(
        "inline-flex items-center justify-center font-medium rounded-lg transition-all duration-150 active:scale-[0.98]",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111113] dark:focus-visible:ring-[#F5F5F7] focus-visible:ring-offset-1 focus-visible:ring-offset-[#FAF9F6] dark:focus-visible:ring-offset-[#0B0B0D]",
        "disabled:opacity-50 disabled:pointer-events-none cursor-pointer select-none whitespace-nowrap",
        BUTTON_VARIANTS[variant] || BUTTON_VARIANTS.secondary,
        BUTTON_SIZES[size] || BUTTON_SIZES.md,
        className
      )}
      {...props}
    >
      {Icon && <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />}
      {children}
    </button>
  );
}

// 2. Card
export function Card({ className, children, ...props }) {
  return (
    <div
      className={cx(
        "bg-white dark:bg-[#131316] border border-[#E7E5E4] dark:border-[#232329] rounded-xl",
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

// 3. RiskBadge
const RISK_BADGE_STYLES = {
  low: "text-emerald-700 dark:text-[#30A46C] bg-emerald-500/10 ring-emerald-500/30",
  medium: "text-amber-700 dark:text-[#F5A623] bg-amber-500/10 ring-amber-500/30",
  high: "text-[#E5484D] bg-[#E5484D]/10 ring-[#E5484D]/30",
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

export function RiskBadge({ score, level, showLabel = true }) {
  const resolvedLevel = resolveRiskLevel(score, level);
  const hasScore = score !== undefined && score !== null && Number.isFinite(Number(score));
  const label = riskLevelLabel(resolvedLevel);

  let text = label;
  if (hasScore && showLabel) {
    text = `${Math.round(Number(score))} · ${label}`;
  } else if (hasScore) {
    text = String(Math.round(Number(score)));
  }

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

// 4. RoleChip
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

export function RoleChip({ role = "neutral" }) {
  const normalized = role in ROLE_CONFIG ? role : "neutral";
  const { className, Icon } = ROLE_CONFIG[normalized];
  const label = roleLabel(normalized);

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

// 5. ShortHistoryBadge
export function ShortHistoryBadge({ compact = false }) {
  return (
    <span
      title="Мало исходящих операций (n < 3): сравнение с общими порогами p95/p99"
      className="inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset tabular-nums text-amber-700 dark:text-[#F5A623] bg-amber-500/10 ring-amber-500/30"
    >
      {compact ? "n < 3" : "n < 3 · мало истории, сравнение с p95/p99"}
    </span>
  );
}

// 6. ReviewChip
export function ReviewChip({ status }) {
  if (status === "flagged") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap text-amber-700 dark:text-[#F5A623] bg-amber-500/10 ring-amber-500/30">
        <Flag className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Отмечено для проверки</span>
      </span>
    );
  }

  if (status === "cleared") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap text-emerald-700 dark:text-[#30A46C] bg-emerald-500/10 ring-emerald-500/30">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Проверено: норма</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap text-[#57534E] bg-[#F5F4F0] ring-[#E7E5E4] dark:bg-[#1A1A1F] dark:text-[#8E8E93] dark:ring-[#232329]">
      <span>Не просмотрено</span>
    </span>
  );
}

// 7. KpiCard
const SEGMENT_LEVEL_COLORS = {
  low: "bg-[#30A46C]",
  medium: "bg-[#F5A623]",
  high: "bg-[#E5484D]",
};

export function KpiCard({ label, value, subtitle, accent = false, barSegments = null }) {
  const segments = Array.isArray(barSegments) ? barSegments : [];
  const totalValue = segments.reduce(
    (sum, seg) => sum + Math.max(0, Number(seg?.value ?? seg?.count ?? 0) || 0),
    0
  );

  return (
    <Card className="p-4 sm:p-5 flex flex-col justify-between">
      <div>
        <div className="text-xs font-medium text-[#57534E] dark:text-[#8E8E93]">{label}</div>
        <div
          className={cx(
            "mt-1 text-2xl font-semibold tabular-nums tracking-tight",
            accent ? "text-[#E5484D]" : "text-[#111113] dark:text-[#F5F5F7]"
          )}
        >
          {value}
        </div>
      </div>

      {segments.length > 0 && totalValue > 0 && (
        <div
          className="mt-2.5 flex h-1.5 w-full overflow-hidden rounded-sm bg-[#F5F4F0] dark:bg-[#1A1A1F]"
          role="img"
          aria-label="Распределение"
        >
          {segments.map((seg, idx) => {
            const rawVal = Math.max(0, Number(seg?.value ?? seg?.count ?? 0) || 0);
            if (rawVal <= 0) return null;
            const pct = (rawVal / totalValue) * 100;
            const colorToken = seg.className || seg.color || "";
            const isTailwindClass =
              typeof colorToken === "string" && colorToken.trim().startsWith("bg-");
            const fallbackClass =
              SEGMENT_LEVEL_COLORS[seg.level] || "bg-[#57534E] dark:bg-[#8E8E93]";
            const style = { width: `${pct}%` };
            if (colorToken && !isTailwindClass) {
              style.backgroundColor = colorToken;
            }
            const titleText = seg.label ? `${seg.label}: ${formatInt(rawVal)}` : undefined;

            return (
              <div
                key={seg.key || seg.label || idx}
                style={style}
                title={titleText}
                className={cx("h-full", isTailwindClass ? colorToken : fallbackClass)}
              />
            );
          })}
        </div>
      )}

      {subtitle && (
        <div className="mt-1.5 text-xs text-[#57534E] dark:text-[#8E8E93] tabular-nums">
          {subtitle}
        </div>
      )}
    </Card>
  );
}

// 8. DataTable
export function DataTable({
  columns = [],
  rows = [],
  pageSizeOptions = [25, 50],
  defaultPageSize = 25,
  onRowClick,
  emptyText = "Нет данных",
  lang = "ru",
}) {
  const [pagination, setPagination] = useState(() => ({
    page: 1,
    rowsLength: rows.length,
  }));
  const [pageSize, setPageSize] = useState(defaultPageSize);

  const totalRows = rows.length;
  const activePage = pagination.rowsLength === totalRows ? pagination.page : 1;

  const totalPages = Math.max(1, Math.ceil(totalRows / pageSize));
  const safePage = Math.min(activePage, totalPages);
  const startIdx = totalRows === 0 ? 0 : (safePage - 1) * pageSize;
  const endIdx = Math.min(startIdx + pageSize, totalRows);
  const visibleRows = rows.slice(startIdx, endIdx);

  const goToPage = (nextPage) => {
    setPagination({
      page: Math.min(totalPages, Math.max(1, nextPage)),
      rowsLength: totalRows,
    });
  };

  const handlePageSizeChange = (nextSize) => {
    setPageSize(nextSize);
    setPagination({ page: 1, rowsLength: totalRows });
  };

  return (
    <Card className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className="min-w-[760px] w-full border-collapse text-left text-sm">
          <thead className="bg-[#F5F4F0] dark:bg-[#1A1A1F] border-b border-[#E7E5E4] dark:border-[#232329] text-xs font-semibold uppercase tracking-wide text-[#57534E] dark:text-[#8E8E93]">
            <tr>
              {columns.map((col, colIdx) => {
                const isFirst = colIdx === 0;
                const alignClass =
                  col.align === "right" || col.numeric
                    ? "text-right"
                    : col.align === "center"
                      ? "text-center"
                      : "text-left";
                return (
                  <th
                    key={col.key || colIdx}
                    scope="col"
                    className={cx(
                      "px-3 py-2.5 whitespace-nowrap font-semibold",
                      alignClass,
                      isFirst &&
                        "sticky left-0 z-20 bg-[#F5F4F0] dark:bg-[#1A1A1F] shadow-[1px_0_0_0_#E7E5E4] dark:shadow-[1px_0_0_0_#232329]",
                      col.headerClassName,
                      col.className
                    )}
                  >
                    {col.label ?? col.header ?? col.key}
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody className="divide-y divide-[#E7E5E4]/70 dark:divide-[#232329] bg-white dark:bg-[#131316] text-[#111113] dark:text-[#F5F5F7]">
            {visibleRows.length === 0 ? (
              <tr>
                <td
                  colSpan={Math.max(1, columns.length)}
                  className="px-4 py-10 text-center text-sm text-[#57534E] dark:text-[#8E8E93]"
                >
                  {emptyText}
                </td>
              </tr>
            ) : (
              visibleRows.map((row, rowIdx) => {
                const rowKey = row?.id ?? row?.key ?? startIdx + rowIdx;
                return (
                  <tr
                    key={rowKey}
                    onClick={onRowClick ? () => onRowClick(row, startIdx + rowIdx) : undefined}
                    className={cx(
                      "group h-11 hover:bg-[#F5F4F0]/70 dark:hover:bg-[#1A1A1F]/70 transition-colors duration-150",
                      onRowClick && "cursor-pointer"
                    )}
                  >
                    {columns.map((col, colIdx) => {
                      const isFirst = colIdx === 0;
                      const alignClass =
                        col.align === "right" || col.numeric
                          ? "text-right tabular-nums"
                          : col.align === "center"
                            ? "text-center"
                            : "text-left";
                      const content = col.render
                        ? col.render(row, startIdx + rowIdx)
                        : row?.[col.key];

                      return (
                        <td
                          key={col.key || colIdx}
                          className={cx(
                            "px-3 py-2 align-middle",
                            alignClass,
                            col.mono && "font-mono text-[13px]",
                            isFirst &&
                              "sticky left-0 z-10 bg-white dark:bg-[#131316] group-hover:bg-[#F5F4F0] dark:group-hover:bg-[#1A1A1F] transition-colors duration-150 shadow-[1px_0_0_0_#E7E5E4] dark:shadow-[1px_0_0_0_#232329]",
                            col.cellClassName,
                            col.className
                          )}
                        >
                          {content}
                        </td>
                      );
                    })}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E7E5E4] dark:border-[#232329] px-4 py-2.5 text-xs text-[#57534E] dark:text-[#8E8E93] bg-white dark:bg-[#131316]">
        <div className="tabular-nums">
          {totalRows === 0
            ? t(lang, "table.zero")
            : t(lang, "table.range", {
                start: formatInt(startIdx + 1),
                end: formatInt(endIdx),
                total: formatInt(totalRows),
              })}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {pageSizeOptions.length > 1 && (
            <div className="inline-flex items-center gap-1.5">
              <span className="text-[#57534E] dark:text-[#8E8E93]">{t(lang, "table.rows")}</span>
              <div className="inline-flex rounded-lg border border-[#E7E5E4] dark:border-[#232329] overflow-hidden">
                {pageSizeOptions.map((opt) => {
                  const active = opt === pageSize;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => handlePageSizeChange(opt)}
                      className={cx(
                        "min-h-[44px] sm:min-h-[32px] px-2.5 text-xs font-medium tabular-nums transition-colors duration-150 cursor-pointer",
                        active
                          ? "bg-[#111113] text-white dark:bg-[#F5F5F7] dark:text-[#0B0B0D]"
                          : "bg-white text-[#57534E] hover:bg-[#F5F4F0] dark:bg-[#131316] dark:text-[#8E8E93] dark:hover:bg-[#1A1A1F]"
                      )}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="inline-flex items-center gap-1">
            <Button
              variant="secondary"
              size="icon"
              onClick={() => goToPage(safePage - 1)}
              disabled={safePage <= 1}
              aria-label="Предыдущая страница"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </Button>
            <span className="px-2 tabular-nums text-[#111113] dark:text-[#F5F5F7]">
              {formatInt(safePage)} / {formatInt(totalPages)}
            </span>
            <Button
              variant="secondary"
              size="icon"
              onClick={() => goToPage(safePage + 1)}
              disabled={safePage >= totalPages}
              aria-label="Следующая страница"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}

// 9. Dropzone
export function Dropzone({ onFileSelect, onLoadDemo, disabled = false, loading = false, lang = "ru" }) {
  const inputRef = useRef(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const isInteractive = !disabled && !loading;

  const handleFiles = (files) => {
    if (!isInteractive || !files || files.length === 0) return;
    onFileSelect?.(files[0]);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    if (!isInteractive) return;
    setIsDragOver(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    if (e.currentTarget.contains(e.relatedTarget)) return;
    setIsDragOver(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragOver(false);
    if (!isInteractive) return;
    handleFiles(e.dataTransfer?.files);
  };

  const handleInputChange = (e) => {
    handleFiles(e.target.files);
    e.target.value = "";
  };

  return (
    <div
      onDragEnter={handleDragOver}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={cx(
        "border-2 border-dashed rounded-xl p-5 sm:p-7 text-center bg-white dark:bg-[#131316] transition-colors duration-150",
        isDragOver && isInteractive
          ? "border-[#E5484D] bg-[#E5484D]/5 dark:border-[#E5484D] dark:bg-[#E5484D]/10"
          : "border-[#E7E5E4] dark:border-[#232329]",
        disabled && "opacity-60"
      )}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".csv,text/csv"
        onChange={handleInputChange}
        disabled={!isInteractive}
        className="hidden"
        aria-label={t(lang, "upload.pick")}
      />

      <Upload
        className="w-8 h-8 mx-auto text-[#57534E] dark:text-[#8E8E93]"
        aria-hidden="true"
      />

      <h3 className="mt-3 font-editorial text-lg font-semibold text-[#111113] dark:text-[#F5F5F7]">
        {loading ? t(lang, "dropzone.loading") : t(lang, "dropzone.title")}
      </h3>

      <p className="mt-1.5 text-xs text-[#57534E] dark:text-[#8E8E93]">
        {t(lang, "dropzone.requiredCols")}
      </p>

      <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5 max-w-2xl mx-auto">
        {REQUIRED_CSV_COLUMNS.map((col) => (
          <span
            key={col}
            className="font-mono text-[13px] px-2 py-0.5 rounded bg-[#F5F4F0] text-[#111113] border border-[#E7E5E4] dark:bg-[#1A1A1F] dark:text-[#F5F5F7] dark:border-[#232329]"
          >
            {col}
          </span>
        ))}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
        <Button
          variant="primary"
          icon={Upload}
          disabled={!isInteractive}
          onClick={() => inputRef.current?.click()}
        >
          {loading ? t(lang, "dropzone.uploading") : t(lang, "dropzone.chooseFile")}
        </Button>

        {onLoadDemo && (
          <Button
            variant="secondary"
            icon={Database}
            disabled={loading}
            onClick={onLoadDemo}
          >
            {t(lang, "dropzone.openDemo")}
          </Button>
        )}
      </div>

      <p className="mt-3 text-xs text-[#57534E] dark:text-[#8E8E93]">
        {t(lang, "dropzone.limits")}
      </p>
    </div>
  );
}

// 10. Alert
const ALERT_VARIANTS = {
  error: {
    container:
      "bg-[#E5484D]/10 border-[#E5484D]/30 text-[#111113] dark:text-[#F5F5F7]",
    iconClass: "text-[#E5484D]",
    Icon: AlertTriangle,
    role: "alert",
  },
  warning: {
    container:
      "bg-amber-500/10 border-amber-500/30 text-[#111113] dark:text-[#F5F5F7]",
    iconClass: "text-amber-700 dark:text-[#F5A623]",
    Icon: AlertCircle,
    role: "alert",
  },
  success: {
    container:
      "bg-emerald-500/10 border-emerald-500/30 text-[#111113] dark:text-[#F5F5F7]",
    iconClass: "text-emerald-700 dark:text-[#30A46C]",
    Icon: CheckCircle2,
    role: "status",
  },
  info: {
    container:
      "bg-[#F5F4F0] border-[#E7E5E4] text-[#111113] dark:bg-[#1A1A1F] dark:border-[#232329] dark:text-[#F5F5F7]",
    iconClass: "text-[#57534E] dark:text-[#8E8E93]",
    Icon: Info,
    role: "status",
  },
};

export function Alert({ variant = "info", title, children, onClose }) {
  const config = ALERT_VARIANTS[variant] || ALERT_VARIANTS.info;
  const { Icon } = config;

  return (
    <div
      role={config.role}
      className={cx("rounded-xl border p-4 text-sm flex items-start gap-3", config.container)}
    >
      <Icon className={cx("w-4 h-4 shrink-0 mt-0.5", config.iconClass)} aria-hidden="true" />
      <div className="flex-1 min-w-0">
        {title && <div className="font-semibold">{title}</div>}
        {children && <div className={cx(title && "mt-1")}>{children}</div>}
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрыть уведомление"
          className="min-h-[44px] min-w-[44px] sm:min-h-[28px] sm:min-w-[28px] -m-2 sm:-m-1 inline-flex items-center justify-center rounded-md opacity-70 hover:opacity-100 transition-colors duration-150 cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

// 11. Modal
export function Modal({ open, onClose, title, children, maxWidth = "max-w-2xl" }) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        onClose?.();
      }
    };

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const modalNode = (
    <div
      onClick={() => onClose?.()}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B0B0D]/60 dark:bg-[#0B0B0D]/80 backdrop-blur-[3px] animate-backdrop-in"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        onClick={(e) => e.stopPropagation()}
        className={cx(
          "relative w-full bg-white dark:bg-[#131316] border border-[#E7E5E4] dark:border-[#232329] rounded-xl shadow-2xl flex flex-col max-h-[86vh] animate-modal-in",
          maxWidth
        )}
      >
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-[#E7E5E4] dark:border-[#232329] shrink-0">
          <h2
            id={titleId}
            className="font-editorial text-lg font-semibold text-[#111113] dark:text-[#F5F5F7] truncate"
          >
            {title}
          </h2>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onClose?.()}
            aria-label="Закрыть"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </Button>
        </div>

        <div className="p-5 overflow-y-auto text-sm text-[#57534E] dark:text-[#D1D1D6]">
          {children}
        </div>
      </div>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(modalNode, document.body) : modalNode;
}

// 11b. ThemeToggle (анимированный переключатель светлой/тёмной темы)
export function ThemeToggle({ theme = "dark", onToggle, className }) {
  const isDark = theme === "dark";
  return (
    <button
      type="button"
      onClick={onToggle}
      role="switch"
      aria-checked={isDark}
      aria-label={isDark ? "Переключить на светлую тему" : "Переключить на тёмную тему"}
      title={isDark ? "Светлая тема" : "Тёмная тема"}
      className={cx(
        "group relative inline-flex h-9 w-[64px] shrink-0 items-center rounded-full border p-1 transition-all duration-200 cursor-pointer active:scale-[0.96]",
        "bg-[#F5F4F0] border-[#E7E5E4] hover:border-[#D6D3D1] dark:bg-[#1A1A1F] dark:border-[#232329] dark:hover:border-[#3A3A44]",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111113] dark:focus-visible:ring-[#F5F5F7]",
        className
      )}
    >
      <span
        aria-hidden="true"
        className={cx(
          "pointer-events-none flex h-7 w-7 items-center justify-center rounded-full shadow-xs transition-transform duration-300 ease-out",
          isDark
            ? "translate-x-[26px] bg-[#0B0B0D] text-[#F5A623] ring-1 ring-[#232329]"
            : "translate-x-0 bg-white text-[#111113] ring-1 ring-[#E7E5E4]"
        )}
      >
        {isDark ? (
          <Moon className="w-3.5 h-3.5 transition-transform duration-300 group-hover:-rotate-12" />
        ) : (
          <Sun className="w-3.5 h-3.5 transition-transform duration-300 group-hover:rotate-45" />
        )}
      </span>
      <span className="sr-only">
        {isDark ? "Тёмная тема" : "Светлая тема"}
      </span>
    </button>
  );
}

// 12. SkeletonBlock
export function SkeletonBlock({ className }) {
  return (
    <div
      aria-hidden="true"
      className={cx("bg-[#F5F4F0] dark:bg-[#1A1A1F] animate-pulse rounded-xl", className)}
    />
  );
}

// 13. AnimatedCircularProgress
export function AnimatedCircularProgress({
  value = 0,
  max = 100,
  size = 128,
  strokeWidth = 8,
  primaryColor = "#E5484D",
  secondaryColor = "rgba(142,142,147,0.18)",
  label,
  sublabel,
}) {
  const safeMax = Number(max) > 0 ? Number(max) : 100;
  const clamped = Math.min(safeMax, Math.max(0, Number(value) || 0));
  const ratio = clamped / safeMax;
  const pct = Math.round(ratio * 100);

  const center = size / 2;
  const radius = Math.max(1, (size - strokeWidth) / 2);
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - ratio);

  return (
    <div
      className="inline-flex flex-col items-center text-center"
      role="progressbar"
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={safeMax}
      aria-label={label || `${pct}%`}
    >
      <div
        className="relative inline-flex items-center justify-center"
        style={{ width: size, height: size }}
      >
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="block"
          aria-hidden="true"
        >
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke={secondaryColor}
            strokeWidth={strokeWidth}
          />
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke={primaryColor}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            transform={`rotate(-90 ${center} ${center})`}
            style={{ transition: "stroke-dashoffset 400ms ease" }}
          />
        </svg>

        <span
          className="absolute inset-0 flex items-center justify-center font-semibold tabular-nums tracking-tight text-[#111113] dark:text-[#F5F5F7]"
          style={{ fontSize: Math.max(16, Math.round(size * 0.22)) }}
        >
          {pct}%
        </span>
      </div>

      {label && (
        <div className="mt-2.5 text-sm font-medium text-[#111113] dark:text-[#F5F5F7]">
          {label}
        </div>
      )}
      {sublabel && (
        <div className="mt-0.5 text-xs text-[#57534E] dark:text-[#8E8E93] tabular-nums">
          {sublabel}
        </div>
      )}
    </div>
  );
}

// 14. RiskRuler
const RULER_TICKS = 40;

export function RiskRuler({ score = 0, threshold = 70, lang = "ru" }) {
  const clampedScore = Math.min(100, Math.max(0, Math.round(Number(score) || 0)));
  const clampedThreshold = Math.min(100, Math.max(0, Math.round(Number(threshold) || 70)));

  const level = resolveRiskLevel(clampedScore);
  const activeHex =
    level === "high" ? "#E5484D" : level === "medium" ? "#F5A623" : "#30A46C";
  const activeTextClass =
    level === "high"
      ? "text-[#E5484D]"
      : level === "medium"
        ? "text-amber-700 dark:text-[#F5A623]"
        : "text-emerald-700 dark:text-[#30A46C]";

  const scoreTickIdx = Math.min(
    RULER_TICKS - 1,
    Math.max(0, Math.round((clampedScore / 100) * (RULER_TICKS - 1)))
  );
  const thresholdTickIdx = Math.min(
    RULER_TICKS - 1,
    Math.max(0, Math.round((clampedThreshold / 100) * (RULER_TICKS - 1)))
  );

  const scoreLabelLeft = Math.min(88, Math.max(12, clampedScore));
  const thresholdLabelLeft = Math.min(88, Math.max(12, clampedThreshold));

  return (
    <div
      key={clampedScore}
      className="w-full select-none"
      role="meter"
      aria-valuenow={clampedScore}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={`Шкала риска: ${clampedScore} из 100, порог ${clampedThreshold}`}
    >
      {/* Top label: Score */}
      <div className="relative h-5 mb-1">
        <span
          className={cx(
            "absolute top-0 text-xs font-semibold tabular-nums whitespace-nowrap animate-ruler-label",
            activeTextClass
          )}
          style={{ left: `${scoreLabelLeft}%` }}
        >
          {t(lang, "ruler.risk", { score: clampedScore })}
        </span>
      </div>

      {/* 40 vertical ticks — волна роста слева направо */}
      <div className="flex items-end justify-between gap-[2px] h-9">
        {Array.from({ length: RULER_TICKS }, (_, idx) => {
          const tickPct = (idx / (RULER_TICKS - 1)) * 100;
          const isFilled = clampedScore > 0 && tickPct <= clampedScore;
          const isScoreMarker = idx === scoreTickIdx;
          const isThresholdMarker = idx === thresholdTickIdx;

          let heightClass = "h-4";
          if (isScoreMarker) {
            heightClass = "h-9";
          } else if (isThresholdMarker) {
            heightClass = "h-7";
          } else if (idx % 10 === 0 || idx === RULER_TICKS - 1) {
            heightClass = "h-5";
          }

          let backgroundColor;
          if (isScoreMarker) {
            backgroundColor = activeHex;
          } else if (isThresholdMarker) {
            backgroundColor = "#F5A623";
          } else if (isFilled) {
            backgroundColor = activeHex;
          }

          return (
            <span
              key={idx}
              className={cx(
                "flex-1 rounded-full animate-ruler-bar",
                heightClass,
                !backgroundColor && "bg-[#EAE6DF] dark:bg-[#232329]",
                isScoreMarker && "ring-2 ring-[#FBF9F5] dark:ring-[#131316]"
              )}
              style={{
                ...(backgroundColor ? { backgroundColor } : {}),
                animationDelay: `${idx * 14}ms`,
              }}
            />
          );
        })}
      </div>

      {/* Bottom scale & threshold label */}
      <div className="relative h-5 mt-1.5 flex items-center justify-between text-[11px] tabular-nums text-[#57534E] dark:text-[#8E8E93]">
        <span>0</span>
        <span
          className="absolute top-0 -translate-x-1/2 font-medium text-amber-700 dark:text-[#F5A623] whitespace-nowrap"
          style={{ left: `${thresholdLabelLeft}%` }}
        >
          {t(lang, "ruler.threshold", { threshold: clampedThreshold })}
        </span>
        <span>100</span>
      </div>
    </div>
  );
}

// 15. KazakhstanTravelMap
const KZ_CITIES = [
  { key: "uralsk", name: "Уральск", aliases: ["уральск", "uralsk", "oral"], x: 64, y: 84 },
  { key: "atyrau", name: "Атырау", aliases: ["атырау", "atyrau"], x: 68, y: 132 },
  { key: "aktobe", name: "Актобе", aliases: ["актобе", "aktobe", "aqtobe"], x: 118, y: 98 },
  {
    key: "astana",
    name: "Астана",
    aliases: ["астана", "astana", "нур-султан", "nur-sultan"],
    x: 253,
    y: 74,
  },
  {
    key: "karaganda",
    name: "Караганда",
    aliases: ["караганда", "karaganda", "karagandy", "қарағанды"],
    x: 269,
    y: 96,
  },
  { key: "shymkent", name: "Шымкент", aliases: ["шымкент", "shymkent"], x: 229, y: 194 },
  { key: "almaty", name: "Алматы", aliases: ["алматы", "almaty"], x: 306, y: 184 },
];

const KZ_OUTLINE_PATH =
  "M 404.5 110.5 L 398.7 100.5 L 386.2 103.8 L 370.5 84.0 L 349.8 85.6 L 342.4 78.2 L 334.9 83.2 L 315.9 47.6 L 303.5 37.7 L 305.2 28.5 L 275.4 41.8 L 274.5 35.2 L 259.6 29.4 L 252.2 32.7 L 247.2 14.5 L 228.2 12.0 L 217.4 21.1 L 153.7 36.8 L 152.1 64.1 L 144.6 69.9 L 158.7 78.2 L 155.4 86.5 L 134.7 88.1 L 123.1 80.7 L 99.9 88.1 L 80.1 74.9 L 56.1 71.6 L 34.6 89.0 L 34.6 97.2 L 23.0 93.1 L 15.5 121.2 L 23.0 132.8 L 32.1 133.6 L 34.6 146.9 L 43.7 152.7 L 56.1 143.6 L 76.8 146.9 L 73.5 163.4 L 48.6 168.4 L 60.2 193.2 L 73.5 199.0 L 71.8 211.4 L 89.2 204.8 L 99.9 218.0 L 105.7 218.0 L 105.7 170.0 L 132.2 162.6 L 162.8 189.1 L 192.6 186.6 L 201.7 198.2 L 200.9 208.9 L 206.7 211.4 L 206.7 217.2 L 225.7 223.0 L 253.0 199.0 L 272.9 204.0 L 277.9 194.0 L 292.7 199.0 L 323.4 198.2 L 338.3 205.6 L 343.2 194.0 L 339.9 169.2 L 358.9 167.6 L 363.1 141.1 L 380.5 144.4 L 387.9 141.1 L 389.6 123.7 Z";

function findKzCity(cityName) {
  if (!cityName || typeof cityName !== "string") return null;
  const norm = cityName.trim().toLowerCase();
  if (!norm) return null;
  return (
    KZ_CITIES.find(
      (c) =>
        c.name.toLowerCase() === norm ||
        c.aliases.some((alias) => alias === norm || norm.includes(alias))
    ) || null
  );
}

export function KazakhstanTravelMap({
  fromCity,
  toCity,
  distanceKm,
  durationMin,
  amount,
  txId,
  isSuspicious = true,
  lang = "ru",
}) {
  const fromMatch = findKzCity(fromCity);
  const toMatch = findKzCity(toCity);

  const fallbackLeft = { key: "__from", name: fromCity || "Пункт A", x: 92, y: 112 };
  const fallbackRight = { key: "__to", name: toCity || "Пункт B", x: 316, y: 100 };

  const startPt = fromMatch || fallbackLeft;
  const endPt =
    toMatch && toMatch.key !== startPt.key
      ? toMatch
      : toMatch && !fromMatch
        ? toMatch
        : fallbackRight;

  const fromLabel = fromCity || startPt.name;
  const toLabel = toCity || endPt.name;

  const midX = (startPt.x + endPt.x) / 2;
  const midY = (startPt.y + endPt.y) / 2;
  const dx = endPt.x - startPt.x;
  const dy = endPt.y - startPt.y;
  const span = Math.hypot(dx, dy) || 1;
  const arcLift = Math.min(54, Math.max(24, span * 0.28));
  const ctrlX = midX;
  const ctrlY = Math.max(14, midY - arcLift);

  const arcPath = `M ${startPt.x} ${startPt.y} Q ${ctrlX} ${ctrlY} ${endPt.x} ${endPt.y}`;

  const hasDistance = distanceKm !== undefined && distanceKm !== null && Number.isFinite(Number(distanceKm));
  const hasDuration = durationMin !== undefined && durationMin !== null && Number.isFinite(Number(durationMin));

  let travelSummary = "";
  if (hasDistance && hasDuration) {
    travelSummary = t(lang, "map.kmInMin", { km: formatInt(distanceKm), min: formatInt(durationMin) });
  } else if (hasDistance) {
    travelSummary = t(lang, "map.kmOnly", { km: formatInt(distanceKm) });
  } else if (hasDuration) {
    travelSummary = t(lang, "map.minOnly", { min: formatInt(durationMin) });
  }

  let formattedAmount = null;
  if (amount !== undefined && amount !== null && amount !== "") {
    formattedAmount =
      typeof amount === "number" || Number.isFinite(Number(amount))
        ? `${formatInt(amount)} ₸`
        : String(amount);
  }

  const accentHex = isSuspicious ? "#E5484D" : "#30A46C";
  const arrowClass = isSuspicious ? "text-[#E5484D]" : "text-emerald-700 dark:text-[#30A46C]";
  const badgeClass = isSuspicious
    ? "text-[#E5484D] bg-[#E5484D]/10 ring-[#E5484D]/30"
    : "text-emerald-700 dark:text-[#30A46C] bg-emerald-500/10 ring-emerald-500/30";
  const badgeText = travelSummary || (!isSuspicious ? t(lang, "map.normalBadge") : "");

  return (
    <Card className="p-4 flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-sm font-semibold text-[#111113] dark:text-[#F5F5F7]">
          <span>{fromLabel}</span>
          <span className={arrowClass} aria-hidden="true">
            →
          </span>
          <span>{toLabel}</span>
        </div>

        {txId && (
          <span className="font-mono text-xs text-[#57534E] dark:text-[#8E8E93] tabular-nums">
            {txId}
          </span>
        )}
      </div>

      <div className="relative rounded-lg bg-[#FAF9F6] dark:bg-[#0B0B0D] border border-[#E7E5E4] dark:border-[#232329] overflow-hidden">
        <svg
          viewBox="0 0 420 235"
          className="w-full h-auto block"
          role="img"
          aria-label={`Маршрут ${fromLabel} — ${toLabel}${travelSummary ? `, ${travelSummary}` : ""}`}
        >
          {/* Kazakhstan simplified silhouette */}
          <path
            d={KZ_OUTLINE_PATH}
            className="fill-[#F5F4F0] stroke-[#E7E5E4] dark:fill-[#131316] dark:stroke-[#232329]"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />

          {/* Subtle background city dots */}
          {KZ_CITIES.map((city) => {
            const isStart = fromMatch && city.key === fromMatch.key;
            const isEnd = toMatch && city.key === toMatch.key;
            if (isStart || isEnd) return null;

            return (
              <g key={city.key}>
                <circle
                  cx={city.x}
                  cy={city.y}
                  r="2.5"
                  className="fill-[#A8A29E] dark:fill-[#484852]"
                />
                <text
                  x={city.x}
                  y={city.y + 11}
                  textAnchor="middle"
                  className="fill-[#57534E] dark:fill-[#8E8E93] text-[8.5px]"
                >
                  {city.name}
                </text>
              </g>
            );
          })}

          {/* Route curved arc */}
          <path
            d={arcPath}
            fill="none"
            stroke={accentHex}
            strokeOpacity="0.22"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <path
            d={arcPath}
            fill="none"
            stroke={accentHex}
            strokeWidth="2"
            strokeLinecap="round"
            strokeDasharray="4 3"
          />

          {/* Highlighted start & end points */}
          {[
            { pt: startPt, label: fromLabel, isEnd: false },
            { pt: endPt, label: toLabel, isEnd: true },
          ].map(({ pt, label, isEnd }) => (
            <g key={`${pt.key}-${isEnd ? "end" : "start"}`}>
              <circle
                cx={pt.x}
                cy={pt.y}
                r="8"
                fill={accentHex}
                fillOpacity="0.18"
              />
              <circle
                cx={pt.x}
                cy={pt.y}
                r="4"
                fill={accentHex}
                className="stroke-white dark:stroke-[#0B0B0D]"
                strokeWidth="1.5"
              />
              <text
                x={pt.x}
                y={pt.y + 15}
                textAnchor="middle"
                className="fill-[#111113] dark:fill-[#F5F5F7] text-[10px] font-semibold"
              >
                {label}
              </text>
            </g>
          ))}
        </svg>
      </div>

      {(badgeText || formattedAmount) && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
          {badgeText ? (
            <span
              className={cx(
                "inline-flex items-center rounded-md px-2 py-0.5 font-medium ring-1 ring-inset",
                badgeClass
              )}
            >
              {badgeText}
            </span>
          ) : (
            <span />
          )}

          {formattedAmount && (
            <span className="font-semibold text-[#111113] dark:text-[#F5F5F7]">
              {formattedAmount}
            </span>
          )}
        </div>
      )}
    </Card>
  );
}

// 16. Spinner
export function Spinner({ className = "w-4 h-4" }) {
  return (
    <Loader2
      className={cx("animate-spin shrink-0", className)}
      aria-hidden="true"
    />
  );
}

// 17. AccordionItem (плавное раскрытие секций в боковой панели)
export function AccordionItem({
  title,
  badge,
  defaultOpen = true,
  className,
  children,
}) {
  const [open, setOpen] = useState(defaultOpen);
  const contentId = useId();

  return (
    <div
      className={cx(
        "border-t border-[#EAE6DF] dark:border-[#232329]",
        className
      )}
    >
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-controls={contentId}
        className="w-full flex items-center justify-between gap-2 px-4 sm:px-5 py-3.5 text-left transition-colors duration-150 hover:bg-[#F5F4F0]/60 dark:hover:bg-[#1A1A1F]/60 cursor-pointer"
      >
        <span className="font-editorial text-sm font-semibold text-[#1A1918] dark:text-[#F5F5F7] truncate">
          {title}
        </span>
        <span className="flex items-center gap-2 shrink-0">
          {badge}
          <ChevronDown
            className={cx(
              "w-4 h-4 text-[#635F59] dark:text-[#8E8E93] transition-transform duration-200",
              open && "rotate-180"
            )}
            aria-hidden="true"
          />
        </span>
      </button>

      <div
        id={contentId}
        data-open={open ? "true" : "false"}
        className="accordion-content"
      >
        <div className="accordion-inner">
          <div className="px-4 sm:px-5 pb-4 sm:pb-5 pt-0.5">{children}</div>
        </div>
      </div>
    </div>
  );
}

// 18. AttachmentCard (жизненный цикл загрузки CSV со shimmer-эффектом)
export function AttachmentCard({
  fileName,
  subtitle,
  state = "ready",
  onRetry,
  onRemove,
  className,
}) {
  const isError = state === "error";
  const isActive = state === "uploading" || state === "processing";
  const isDone = state === "done";

  const statusText =
    subtitle ||
    (state === "uploading"
      ? "Загрузка файла…"
      : state === "processing"
        ? "Анализируем транзакции…"
        : state === "error"
          ? "Ошибка анализа. Попробуйте снова."
          : state === "done"
            ? "Готово к просмотру"
            : "Готов к проверке");

  return (
    <div
      className={cx(
        "flex items-center gap-3 rounded-xl border px-3.5 py-3 transition-all duration-200 animate-fade-up",
        isError
          ? "border-[#E5484D]/45 bg-[#E5484D]/[0.06] dark:bg-[#241316]"
          : isDone
            ? "border-emerald-500/35 bg-emerald-500/[0.05] dark:bg-[#121D17]"
            : "border-[#EAE6DF] bg-white dark:border-[#232329] dark:bg-[#1A1A1F]/80",
        className
      )}
    >
      <div
        className={cx(
          "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border",
          isError
            ? "border-[#E5484D]/35 bg-[#E5484D]/10 text-[#E5484D]"
            : isDone
              ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-[#30A46C]"
              : "border-[#EAE6DF] bg-[#F5F4F0] text-[#1A1918] dark:border-[#232329] dark:bg-[#131316] dark:text-[#F5F5F7]"
        )}
      >
        {isActive ? (
          <Spinner className="w-4 h-4" />
        ) : isError ? (
          <AlertCircle className="w-4 h-4" aria-hidden="true" />
        ) : isDone ? (
          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
        ) : state === "ready" ? (
          <Clock className="w-4 h-4" aria-hidden="true" />
        ) : (
          <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
        )}
      </div>

      <div className="min-w-0 flex-1">
        <div
          className={cx(
            "truncate text-sm font-semibold",
            isError
              ? "text-[#E5484D]"
              : isActive
                ? "animate-shimmer"
                : "text-[#1A1918] dark:text-[#F5F5F7]"
          )}
        >
          {fileName}
        </div>
        <div
          className={cx(
            "truncate text-xs tabular-nums",
            isError
              ? "text-[#E5484D]/90"
              : "text-[#635F59] dark:text-[#8E8E93]"
          )}
        >
          {statusText}
        </div>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        {isError && onRetry && (
          <button
            type="button"
            onClick={onRetry}
            aria-label="Повторить"
            title="Повторить"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#635F59] hover:text-[#1A1918] hover:bg-[#F5F4F0] dark:text-[#8E8E93] dark:hover:text-[#F5F5F7] dark:hover:bg-[#232329] transition-colors cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
        {onRemove && (
          <button
            type="button"
            onClick={onRemove}
            aria-label="Убрать файл"
            title="Убрать файл"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#635F59] hover:text-[#1A1918] hover:bg-[#F5F4F0] dark:text-[#8E8E93] dark:hover:text-[#F5F5F7] dark:hover:bg-[#232329] transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}

// 19. KineticTraceLoader (геометрическая сборка узлов + горизонтальный прогресс-бар)
export function KineticTraceLoader({ value = 0, label, sublabel }) {
  const clamped = Math.min(100, Math.max(0, Math.round(Number(value) || 0)));

  return (
    <div
      className="w-full flex flex-col items-center text-center"
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label || `${clamped}%`}
    >
      <svg
        viewBox="0 0 220 76"
        className="w-[220px] h-[76px] mb-5"
        aria-hidden="true"
      >
        <line x1="34" y1="38" x2="78" y2="24" className="stroke-[#EAE6DF] dark:stroke-[#232329]" strokeWidth="2" />
        <line x1="34" y1="38" x2="78" y2="52" className="stroke-[#EAE6DF] dark:stroke-[#232329]" strokeWidth="2" />
        <line x1="78" y1="24" x2="128" y2="38" stroke="#E5484D" strokeOpacity="0.45" strokeWidth="2" />
        <line x1="78" y1="52" x2="128" y2="38" className="stroke-[#EAE6DF] dark:stroke-[#232329]" strokeWidth="2" />
        <line x1="128" y1="38" x2="184" y2="38" stroke="#E5484D" strokeOpacity="0.6" strokeWidth="2.5" />

        <circle cx="34" cy="38" r="10" className="fill-[#1A1918] dark:fill-[#F5F5F7] animate-kinetic-node" style={{ animationDelay: "0ms" }} />
        <rect x="68" y="14" width="20" height="20" rx="5" className="fill-[#1A1918] dark:fill-[#F5F5F7] animate-kinetic-bar" style={{ animationDelay: "160ms" }} />
        <circle cx="78" cy="52" r="9" fill="#F5A623" className="animate-kinetic-node" style={{ animationDelay: "280ms" }} />
        <rect x="116" y="26" width="24" height="24" rx="12" fill="#E5484D" className="animate-kinetic-node" style={{ animationDelay: "400ms" }} />
        <rect x="174" y="28" width="20" height="20" rx="4" className="fill-[#1A1918] dark:fill-[#F5F5F7] animate-kinetic-bar" style={{ animationDelay: "520ms" }} />
      </svg>

      <div className="w-full h-1.5 rounded-full bg-[#EAE6DF] dark:bg-[#232329] overflow-hidden">
        <div
          className="h-full rounded-full bg-[#1A1918] dark:bg-[#F5F5F7] transition-[width] duration-150 ease-out"
          style={{ width: `${clamped}%` }}
        />
      </div>

      <div className="mt-3 flex items-center justify-between w-full text-xs tabular-nums">
        <span className="font-medium text-[#1A1918] dark:text-[#F5F5F7] truncate pr-2">
          {label}
        </span>
        <span className="font-semibold text-[#635F59] dark:text-[#8E8E93] shrink-0">
          {clamped}%
        </span>
      </div>

      {sublabel && (
        <p className="mt-1.5 text-xs text-[#635F59] dark:text-[#8E8E93] w-full text-left">
          {sublabel}
        </p>
      )}
    </div>
  );
}

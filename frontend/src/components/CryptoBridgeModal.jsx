import { useRef, useState } from "react";
import { ArrowRight, Coins, Database, Link2, ShieldAlert, Upload } from "lucide-react";
import { formatAmount } from "../lib/data";
import { Button, Modal, Spinner } from "./ui";

const DEMO_CRYPTO_ROWS = [
  { tx_hash: "0x9a1f8c2b01", timestamp: "2026-11-11 21:08:20", wallet_from: "TVj7RNVHy6thbM7BWdSe9G6gXwKhjhdNZS", wallet_to: "TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE", amount_usdt: 542, network: "TRC20", exchange_tag: "P2P-OTC-KZ" },
  { tx_hash: "0x4e7b1d9a02", timestamp: "2026-11-14 11:22:10", wallet_from: "TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t", wallet_to: "TLyqzVGLV1srkB7dToTAEqgDSfPtXRJZYH", amount_usdt: 125.5, network: "TRC20", exchange_tag: "Exchange-Retail" },
  { tx_hash: "0x8c3d5e1f03", timestamp: "2026-11-16 09:40:00", wallet_from: "TMuA6YqfCeX8EhbfYEg5y7S4DqzSJireY9", wallet_to: "TYASr5UV6HEcXatwdFQfmLVUqQQQMUxHLS", amount_usdt: 88, network: "TRC20", exchange_tag: "Wallet-Personal" },
  { tx_hash: "0x7b2a9f4c04", timestamp: "2026-11-18 20:54:05", wallet_from: "TXYZopYRdj2D9XRtbG411XZZ3kM5VkAeBf", wallet_to: "TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE", amount_usdt: 1130, network: "TRC20", exchange_tag: "P2P-OTC-KZ" },
  { tx_hash: "0x3f6e2c8d05", timestamp: "2026-11-20 16:15:30", wallet_from: "TLa2f6VPqDgRE67v1736s7bJ8Ray5wYjU7", wallet_to: "TNXoiAJ3dct8Fjg4M9fkLFh9S2v9TXc32G", amount_usdt: 310, network: "TRC20", exchange_tag: "Exchange-Retail" },
  { tx_hash: "0x5d1c4a7e06", timestamp: "2026-11-23 20:49:10", wallet_from: "TKzxdSv2FZKQrEqkKVgp5DcwEXBEKMg2Ax", wallet_to: "TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE", amount_usdt: 612, network: "TRC20", exchange_tag: "P2P-OTC-KZ" },
  { tx_hash: "0x2a9e7b3c07", timestamp: "2026-11-25 14:19:12", wallet_from: "TJDENsfBJs4RFETt1X1W8wMDc8M5XnJhCe", wallet_to: "TQn9Y2khEsLJW1ChVWFMSMeRDow5KcbLSE", amount_usdt: 1676, network: "TRC20", exchange_tag: "P2P-OTC-KZ" },
  { tx_hash: "0x6c4f8a1b08", timestamp: "2026-11-26 12:05:44", wallet_from: "TWd4WrZ9wn84f5x1hZhL4DHvk738ns5jwb", wallet_to: "TBn9Y2khEsLJW1ChVWFMSMeRDow5Kcb999", amount_usdt: 45, network: "TRC20", exchange_tag: "Wallet-Personal" },
  { tx_hash: "0x1e8d3b5f09", timestamp: "2026-11-28 18:30:15", wallet_from: "TPYmHEhy5n8TCEfYGqW2rPxsghSfzghPDn", wallet_to: "TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t", amount_usdt: 215, network: "TRC20", exchange_tag: "Exchange-Retail" },
  { tx_hash: "0x9f0a6d2e10", timestamp: "2026-11-29 10:12:00", wallet_from: "TSSMHYeV2uE9qYH95DqyoCuNCzEL1NvU3S", wallet_to: "TLyqzVGLV1srkB7dToTAEqgDSfPtXRJZYH", amount_usdt: 74.2, network: "TRC20", exchange_tag: "Wallet-Personal" },
];

const KZT_PER_USDT = 495;

function correlateOffline(bundle, rows, fileName = "crypto_transfers.csv") {
  const cases = Array.isArray(bundle?.cases) ? bundle.cases : [];
  const txs = Array.isArray(bundle?.transactions) ? bundle.transactions : [];
  const targets = cases
    .map((c) => {
      const cTxs = txs.filter((t) => t.case_id === c.id);
      if (!cTxs.length) return null;
      const lastTx = cTxs.reduce((a, b) => (String(a.ts) > String(b.ts) ? a : b));
      return {
        case_id: c.id,
        case_title: c.title,
        account: c.sink_accounts?.[0] || lastTx.receiver,
        tx_id: lastTx.id,
        ts: lastTx.ts,
        amount_kzt: Number(c.total_out || lastTx.amount) || 0,
      };
    })
    .filter(Boolean);

  const links = [];
  const walletHits = new Map();

  for (const crow of rows) {
    const cTs = Date.parse(String(crow.timestamp || "").replace(" ", "T"));
    const cUsdt = Number(crow.amount_usdt);
    if (!Number.isFinite(cTs) || !Number.isFinite(cUsdt) || cUsdt <= 0) continue;
    let best = null;
    for (const tgt of targets) {
      const bTs = Date.parse(String(tgt.ts || "").replace(" ", "T"));
      if (!Number.isFinite(bTs)) continue;
      const deltaMin = (cTs - bTs) / 60000;
      if (deltaMin < 0 || deltaMin > 90) continue;
      const expectedUsdt = tgt.amount_kzt / KZT_PER_USDT;
      const diffPct = Math.abs(cUsdt - expectedUsdt) / Math.max(expectedUsdt, 1);
      if (diffPct > 0.12) continue;
      const conf = Math.round(Math.max(65, Math.min(99, 99 - deltaMin * 0.25 - diffPct * 140)) * 10) / 10;
      if (!best || conf > best.confidence) {
        best = {
          case_id: tgt.case_id,
          case_title: tgt.case_title,
          bank_account: tgt.account,
          bank_tx_id: tgt.tx_id,
          bank_amount_kzt: tgt.amount_kzt,
          bank_ts: tgt.ts,
          tx_hash: crow.tx_hash || "",
          wallet_from: crow.wallet_from || "OTC-P2P",
          wallet_to: crow.wallet_to || "",
          amount_usdt: cUsdt,
          network: crow.network || "TRC20",
          exchange_tag: crow.exchange_tag || "P2P",
          crypto_ts: crow.timestamp,
          delta_min: Math.round(deltaMin * 10) / 10,
          implied_rate: Math.round((tgt.amount_kzt / Math.max(cUsdt, 0.01)) * 10) / 10,
          confidence: conf,
        };
      }
    }
    if (best) {
      links.push(best);
      if (best.wallet_to) {
        const list = walletHits.get(best.wallet_to) || [];
        list.push(best.case_id);
        walletHits.set(best.wallet_to, list);
      }
    }
  }

  const shared_wallets = Array.from(walletHits.entries())
    .map(([wallet, cids]) => ({ wallet, cases: [...new Set(cids)].sort(), count: cids.length }))
    .filter((w) => w.cases.length >= 2);

  links.sort((a, b) => b.confidence - a.confidence);
  return {
    file_name: fileName,
    total_crypto_tx: rows.length,
    matched_links: links.length,
    kzt_per_usdt_ref: KZT_PER_USDT,
    shared_wallets,
    links,
  };
}

function parseCryptoCsvText(text) {
  const lines = String(text || "").replace(/\r\n/g, "\n").split("\n").filter((l) => l.trim());
  if (lines.length < 2) return [];
  const delim = (lines[0].match(/;/g) || []).length > (lines[0].match(/,/g) || []).length ? ";" : ",";
  const headers = lines[0].split(delim).map((h) => h.trim().toLowerCase());
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const vals = lines[i].split(delim).map((v) => v.trim());
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = vals[idx] || "";
    });
    const wallet_to = obj.wallet_to || obj.wallet || obj.to_wallet || "";
    const amount_usdt = Number(obj.amount_usdt || obj.amount);
    const timestamp = obj.timestamp || obj.time || "";
    if (!wallet_to || !timestamp || !Number.isFinite(amount_usdt)) continue;
    rows.push({
      tx_hash: obj.tx_hash || `0x${String(i).padStart(4, "0")}`,
      timestamp,
      wallet_from: obj.wallet_from || obj.from_wallet || "OTC-P2P",
      wallet_to,
      amount_usdt,
      network: obj.network || "TRC20",
      exchange_tag: obj.exchange_tag || "P2P",
    });
  }
  return rows;
}

export function CryptoBridgeModal({
  open,
  onClose,
  bundle,
  onSelectCase,
  onOpenAccount,
  lang = "ru",
}) {
  const inputRef = useRef(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  const runDemo = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/crypto/demo?dataset_id=${encodeURIComponent(bundle?.dataset_id || "demo")}`
      );
      if (res.ok) {
        setResult(await res.json());
      } else {
        setResult(correlateOffline(bundle, DEMO_CRYPTO_ROWS, "crypto_transfers.csv"));
      }
    } catch {
      setResult(correlateOffline(bundle, DEMO_CRYPTO_ROWS, "crypto_transfers.csv"));
    } finally {
      setLoading(false);
    }
  };

  const handleUpload = async (file) => {
    if (!file) return;
    setLoading(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch(
        `/api/crypto/analyze?dataset_id=${encodeURIComponent(bundle?.dataset_id || "demo")}`,
        { method: "POST", body: form }
      );
      if (res.ok) {
        setResult(await res.json());
      } else {
        const text = await file.text();
        const rows = parseCryptoCsvText(text);
        if (!rows.length) {
          setError(
            lang === "en"
              ? "CSV must include timestamp, wallet_to (or wallet), and amount_usdt (or amount)."
              : "В CSV нужны колонки timestamp, wallet_to (или wallet) и amount_usdt (или amount)."
          );
        } else {
          setResult(correlateOffline(bundle, rows, file.name));
        }
      }
    } catch {
      const text = await file.text();
      const rows = parseCryptoCsvText(text);
      if (!rows.length) {
        setError("Проверьте формат CSV с крипто-переводами.");
      } else {
        setResult(correlateOffline(bundle, rows, file.name));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        lang === "en"
          ? "Blockchain Module · Bank ↔ Crypto Bridge (USDT)"
          : lang === "kz"
            ? "Блокчейн-модуль · Банк ↔ Крипто көпірі (USDT)"
            : "Блокчейн-модуль · Связь банковских счетов и крипто-кошельков"
      }
      maxWidth="max-w-3xl"
    >
      <div className="space-y-4">
        <input
          ref={inputRef}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) handleUpload(f);
          }}
        />

        <p className="text-xs leading-relaxed text-[#57534E] dark:text-[#8E8E93]">
          {lang === "en"
            ? "Upload a second CSV with synthetic crypto transfers (wallet, amount_usdt, timestamp) to correlate bank sink cash-outs with TRC20/USDT exit wallets within a 90-minute window."
            : lang === "kz"
              ? "Банктік шығару шоттарын 90 минуттық терезеде TRC20/USDT әмияндарымен байланыстыру үшін екінші крипто-CSV файлын жүктеңіз (тек оқу деректері)."
              : "Загрузите второй CSV с учебными крипто-переводами (кошелёк, сумма в USDT, время), чтобы найти корреляции между банковскими точками вывода и крипто-кошельками в окне до 90 минут."}
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="crimson"
            size="md"
            icon={loading ? undefined : Database}
            disabled={loading}
            onClick={runDemo}
          >
            {loading && <Spinner className="w-4 h-4" />}
            {lang === "en"
              ? "Run demo crypto_transfers.csv"
              : lang === "kz"
                ? "Демо crypto_transfers.csv іске қосу"
                : "Открыть учебный crypto_transfers.csv"}
          </Button>
          <Button
            variant="secondary"
            size="md"
            icon={Upload}
            disabled={loading}
            onClick={() => inputRef.current?.click()}
          >
            {lang === "en"
              ? "Upload 2nd crypto CSV"
              : lang === "kz"
                ? "Крипто CSV жүктеу"
                : "Загрузить свой крипто-CSV"}
          </Button>
        </div>

        {error && (
          <div className="rounded-lg border border-[#E5484D]/40 bg-[#E5484D]/10 px-3 py-2 text-xs text-[#E5484D]">
            {error}
          </div>
        )}

        {result && (
          <div className="space-y-4 animate-fade-up">
            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="rounded-lg border border-[#EAE6DF] dark:border-[#232329] p-3">
                <div className="text-[11px] text-[#78716C] dark:text-[#8E8E93]">
                  {lang === "en" ? "Crypto tx analyzed" : "Крипто-операций"}
                </div>
                <div className="mt-1 text-xl font-semibold tabular-nums text-[#1A1918] dark:text-[#F5F5F7]">
                  {result.total_crypto_tx}
                </div>
              </div>
              <div className="rounded-lg border border-[#EAE6DF] dark:border-[#232329] p-3">
                <div className="text-[11px] text-[#78716C] dark:text-[#8E8E93]">
                  {lang === "en" ? "Bank ↔ Wallet links" : "Найдено связок"}
                </div>
                <div className="mt-1 text-xl font-semibold tabular-nums text-[#E5484D]">
                  {result.matched_links}
                </div>
              </div>
              <div className="rounded-lg border border-[#EAE6DF] dark:border-[#232329] p-3">
                <div className="text-[11px] text-[#78716C] dark:text-[#8E8E93]">
                  {lang === "en" ? "Shared exit wallets" : "Общих кошельков"}
                </div>
                <div className="mt-1 text-xl font-semibold tabular-nums text-amber-600 dark:text-[#F5A623]">
                  {result.shared_wallets?.length || 0}
                </div>
              </div>
            </div>

            {result.shared_wallets?.length > 0 && (
              <div className="rounded-xl border border-[#E5484D]/40 bg-[#E5484D]/[0.06] p-3.5 space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#E5484D]">
                  <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    {lang === "en"
                      ? "Cross-case exit cluster detected (shared USDT wallet)"
                      : "Обнаружен общий конечный крипто-кошелёк для нескольких банковских дел"}
                  </span>
                </div>
                {result.shared_wallets.map((sw) => (
                  <div key={sw.wallet} className="text-xs text-[#1A1918] dark:text-[#F5F5F7] flex flex-wrap items-center gap-2">
                    <span className="font-mono font-semibold">{sw.wallet}</span>
                    <span className="text-[#78716C] dark:text-[#8E8E93]">←</span>
                    <span className="font-medium text-[#E5484D]">
                      {sw.cases.join(", ")}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {result.links?.length > 0 ? (
              <div className="space-y-2 max-h-72 overflow-y-auto pr-0.5">
                {result.links.map((link) => (
                  <div
                    key={`${link.case_id}-${link.tx_hash}`}
                    className="rounded-xl border border-[#EAE6DF] dark:border-[#232329] bg-[#FAF9F6] dark:bg-[#0B0B0D] p-3 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="inline-flex items-center gap-1 rounded-md bg-[#E5484D]/10 text-[#E5484D] px-2 py-0.5 font-semibold">
                          <Link2 className="w-3 h-3" aria-hidden="true" />
                          {link.case_id}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            onOpenAccount?.(link.bank_account);
                            onClose();
                          }}
                          className="font-mono font-semibold text-[#1A1918] dark:text-[#F5F5F7] hover:text-[#E5484D] underline cursor-pointer"
                        >
                          {link.bank_account}
                        </button>
                        <span className="text-[#78716C]">→</span>
                        <span className="font-mono text-[11px] text-[#57534E] dark:text-[#D1D1D6] break-all">
                          {link.wallet_to}
                        </span>
                      </div>

                      <span className="rounded-md bg-amber-500/10 text-amber-700 dark:text-[#F5A623] px-2 py-0.5 text-[11px] font-semibold tabular-nums">
                        {link.confidence}% match
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#57534E] dark:text-[#8E8E93]">
                      <div className="flex flex-wrap items-center gap-2 tabular-nums">
                        <span className="inline-flex items-center gap-1 font-semibold text-[#1A1918] dark:text-[#F5F5F7]">
                          <Coins className="w-3.5 h-3.5 text-[#E5484D]" aria-hidden="true" />
                          {formatAmount(link.bank_amount_kzt)} → {link.amount_usdt} USDT ({link.network})
                        </span>
                        <span>· +{link.delta_min} мин</span>
                        <span>· ~{link.implied_rate} ₸/USDT</span>
                        {link.exchange_tag && <span>· {link.exchange_tag}</span>}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          onSelectCase?.(link.case_id);
                          onClose();
                        }}
                        className="inline-flex items-center gap-1 font-medium text-[#E5484D] hover:underline cursor-pointer"
                      >
                        <span>{lang === "en" ? "Open case" : "Открыть дело"}</span>
                        <ArrowRight className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#78716C] dark:text-[#8E8E93]">
                Совпадений в окне 0–90 мин с текущими делами не найдено.
              </p>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}

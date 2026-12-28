import { useState } from "react";
import { Activity } from "lucide-react";
import { Button, Modal } from "./ui";
import { t, riskLabel } from "../lib/i18n";

const fields = [
  ["transaction_id", "tx.col.id"],
  ["timestamp", "modal.txTime", "datetime-local"],
  ["sender_account", "modal.txSender"],
  ["receiver_account", "modal.txReceiver"],
  ["amount", "modal.txAmount", "number"],
  ["sender_age_days", "modal.txSenderAge", "number"],
  ["channel", "tx.col.channel"],
  ["city", "tx.col.city"],
];

function example(transactions) {
  const latest = transactions.reduce((a, b) => a.ts > b.ts ? a : b);
  return {
    transaction_id: "CHECK-01", timestamp: latest.ts.replace(" ", "T"),
    sender_account: latest.sender, receiver_account: latest.receiver,
    amount: latest.amount, sender_age_days: latest.sender_age_days,
    channel: latest.channel, city: latest.city,
  };
}

export function TransferCheck({ bundle, lang }) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [values, setValues] = useState(() => example(bundle.transactions));

  async function submit(event) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setResult(null);
    try {
      const response = await fetch("/api/v1/events/transaction?dataset_id=" + encodeURIComponent(bundle.dataset_id), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
        signal: AbortSignal.timeout(15000),
      });
      if (response.ok) setResult(await response.json());
      else if (response.status === 409) setError("live.duplicate");
      else if (response.status === 404) setError("live.expired");
      else setError("live.error");
    } catch {
      setError("live.error");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <Button icon={Activity} size="sm" onClick={() => setOpen(true)}>
        {t(lang, "live.title")}
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} title={t(lang, "live.title")}>
        {bundle.mode === "offline" ? <p>{t(lang, "live.offline")}</p> : (
          <form onSubmit={submit} className="space-y-4 text-sm">
            <p className="text-[var(--text-muted)]">{t(lang, "live.hint")}</p>
            <fieldset disabled={pending} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {fields.map(([name, label, type = "text"]) => (
                <label key={name} className="text-xs font-medium min-w-0">
                  {t(lang, label)}
                  <input required name={name} type={type} value={values[name]}
                    min={name === "amount" ? 0.01 : name === "sender_age_days" ? 0 : undefined}
                    step={name === "amount" ? 0.01 : type === "datetime-local" ? 1 : undefined}
                    className="block mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-sm focus:outline-2 focus:outline-[#E5484D]"
                    onChange={(e) => {
                      setValues({ ...values, [name]: e.target.value });
                      setResult(null);
                      setError(null);
                    }}
                  />
                </label>
              ))}
            </fieldset>
            <Button variant="primary" type="submit" disabled={pending}>
              {t(lang, pending ? "upload.analyzing" : "live.run")}
            </Button>
            <div aria-live="polite">
              {error && <p role="alert" className="text-red-600 dark:text-red-400">{t(lang, error)}</p>}
              {result && (
                <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong className="tabular-nums">{result.risk_score}/100 · {riskLabel(lang, result.risk_level)}</strong>
                    <span>{t(lang, "live." + result.suggested_action)}</span>
                  </div>
                  <ul className="list-disc pl-5 space-y-1">
                    {result.reasons.map((reason, index) => <li key={index}>{reason}</li>)}
                  </ul>
                  <p className="text-xs text-[var(--text-muted)]">{t(lang, "live.context", { n: result.context_size })}</p>
                </div>
              )}
            </div>
          </form>
        )}
      </Modal>
    </>
  );
}

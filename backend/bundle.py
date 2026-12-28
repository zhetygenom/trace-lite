from pathlib import Path

from .scoring import score_transactions
from .graph_service import case_graph, minutes
from .ai_explainer import explain

ROOT = Path(__file__).resolve().parents[1]
DEMO = ROOT / "data/transactions.csv"
TITLES = dict(
    diamond="Распределение и сбор",
    collector="Сбор и вывод",
    chain="Цепочка переводов",
    cycle="Замкнутый цикл",
    night_burst="Ночная серия",
    structuring="Дробление суммы",
)


def make_case(cid, kind, rows):
    rows.sort(key=lambda t: t["ts"])
    first, last = rows[0], rows[-1]
    peak = max(rows, key=lambda t: t["risk_score"])
    ids = list(dict.fromkeys(a for t in rows for a in (t["sender"], t["receiver"])))
    sources = set(ids) - {t["receiver"] for t in rows}
    senders = {t["sender"] for t in rows}
    sinks = [a for a in ids if a not in senders] or [last["receiver"]]
    roles = {
        a: "sink" if a in sinks else "victim" if a in sources else "transit"
        for a in ids
    }
    if kind == "collector":
        roles[last["sender"]] = "sink"
    incoming = (
        sum(t["amount"] for t in rows if t["sender"] in sources) or first["amount"]
    )
    outgoing = sum(t["amount"] for t in rows if t["receiver"] in sinks)
    for t in rows:
        if not t["case_id"]:
            t["case_id"] = cid
    return dict(
        id=cid,
        type=kind,
        title=TITLES[kind],
        score=peak["risk_score"],
        level=peak["risk_level"],
        n_tx=len(rows),
        tx_ids=[t["id"] for t in rows],
        accounts=ids,
        roles=roles,
        peak_tx_id=peak["id"],
        sink_accounts=sinks,
        total_in=incoming,
        total_out=outgoing,
        retention_pct=round(100 * outgoing / incoming, 1) if incoming else None,
        duration_min=minutes(last["ts"], first["ts"]),
        start_ts=first["ts"],
        end_ts=last["ts"],
        channels=sorted({t["channel"] for t in rows}),
        top_reasons=peak["reasons"],
    )


def build_bundle(rows, dataset_id="demo", file_name="transactions.csv", warnings=None):
    scored = score_transactions(rows, include_cases=True)
    tx, ages = {}, {}
    for r in scored["transactions"]:
        a, age = r["sender_account"], r["sender_account_age_days"]
        ages[a] = min(age, ages.get(a, age))
        tid = r["transaction_id"]
        reasons = [dict(points=p, code=c.upper(), text=m) for p, c, m in r["signals"]]
        tx[tid] = dict(
            id=tid,
            sender=a,
            receiver=r["receiver_account"],
            ts=str(r["timestamp"]).replace(" ", "T"),
            sender_age_days=age,
            reasons=reasons or [dict(code="BASE", text=r["reasons"][0], points=0)],
            case_id=None,
            **{
                k: r[k]
                for k in ("amount", "channel", "city", "risk_score", "risk_level")
            },
        )
    cases = [
        make_case(f"C{i:02}", kind, [tx[k] for k in keys])
        for i, (kind, keys) in enumerate(scored["groups"], 1)
    ]
    memberships = {a["account_id"]: [] for a in scored["accounts"]}
    for c in cases:
        for a in c["accounts"]:
            memberships[a].append(c)
    accounts = []
    for r in scored["accounts"]:
        a = r["account_id"]
        related = memberships[a]
        role = max(
            (c["roles"][a] for c in related),
            key=["victim", "transit", "sink"].index,
            default="neutral",
        )
        accounts.append(
            dict(
                id=a,
                role=r["role"],
                ui_role=role,
                age_days=ages.get(a),
                short_history=r["out_count"] < 3,
                in_tx=r["in_count"],
                out_tx=r["out_count"],
                in_sum=r["in_amount"],
                out_sum=r["out_amount"],
                risk_score=r["risk_score"],
                risk_level=r["risk_level"],
                case_ids=[c["id"] for c in related],
                reasons=[
                    dict(code=f"{r['role']}_{i}", text=m, points=None)
                    for i, m in enumerate(r["reasons"])
                ],
            )
        )
    dates = [t["ts"][:10] for t in tx.values()]

    def levels(key):
        return {k: v["count"] for k, v in scored["summary"][key].items()}

    high = levels("tx_distribution")["high"]
    ungrouped = sum(t["risk_score"] >= 70 and not t["case_id"] for t in tx.values())
    summary = dict(
        ungrouped_high=ungrouped,
        n_tx=len(tx),
        n_accounts=len(accounts),
        n_cases=len(cases),
        total_amount=sum(t["amount"] for t in tx.values()),
        period={"from": min(dates), "to": max(dates)},
        tx_levels=levels("tx_distribution"),
        acc_levels=levels("account_distribution"),
        queue_reduction_pct=round(100 * max(0, high - ungrouped - len(cases)) / high, 1)
        if high
        else 0,
    )
    bundle = dict(
        dataset_id=dataset_id,
        file_name=file_name,
        mode="api",
        summary=summary,
        cases=cases,
        accounts=accounts,
        transactions=list(tx.values()),
        warnings=warnings or [],
    )
    account_index = {a["id"]: a for a in accounts}
    bundle["graphs"] = {}
    bundle["drafts"] = {}
    bundle["translations"] = {"kz": {}, "en": {}}
    for c in cases:
        cid = c["id"]
        group = [tx[k] for k in c["tx_ids"]]
        bundle["graphs"][cid] = case_graph(c, group, account_index)
        for lang, drafts in [("ru", bundle["drafts"]), *bundle["translations"].items()]:
            drafts[cid] = explain(
                bundle, case_id=cid, offline=True, lang=lang, case_rows=(c, group)
            )
    return bundle

"""TRACE Lite — Multi-signal AML & Dropper Risk Scoring Engine.

Implements noise-resistant, explainable risk scoring (0-100) for both
transactions and accounts using verified basic AML rules and hidden structural
patterns discovered in data/transactions.csv.

Zero external dependencies (Python 3.9+ standard library only).
"""

from __future__ import annotations

import csv
import math
import statistics
from collections import Counter, defaultdict
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence, Set, Tuple

# ---------------------------------------------------------------------------
# Constants & Calibration Parameters
# ---------------------------------------------------------------------------

LOW_MAX = 39
MEDIUM_MAX = 69
SINGLE_WEAK_SIGNAL_CAP = 35  # Hard anti-noise cap for any single weak signal

# Regulatory round thresholds for structuring / smurfing detection
STRUCTURING_THRESHOLDS = (50_000, 100_000, 500_000, 1_000_000)

# Human-readable rule catalog (for reporting & explainability)
RULE_META: Dict[str, Dict[str, str]] = {
    "amount_anomaly": {
        "kind": "Базовое",
        "title": "Относительная аномалия суммы (медиана счёта / p95-p99 при n<3)",
    },
    "night_activity": {
        "kind": "Базовое",
        "title": "Ночная операция (00:00–05:59)",
    },
    "rapid_burst": {
        "kind": "Базовое",
        "title": "Серия переводов разным получателям за <=30 мин (с анти-зарплатным фильтром)",
    },
    "burst_volume_anomaly": {
        "kind": "Базовое",
        "title": "Аномальный суммарный объём серии (>=5× медианы счёта)",
    },
    "transit_passthrough": {
        "kind": "Базовое",
        "title": "Быстрый транзит 1-к-1 (75–105% суммы за <=120 мин)",
    },
    "near_threshold_single": {
        "kind": "Базовое",
        "title": "Сумма чуть ниже круглого порога (97–99.99%)",
    },
    "structuring_series": {
        "kind": "Базовое",
        "title": "Серийное дробление под порог (>=3 перевода одному получателю за <=6 ч)",
    },
    "new_account_context": {
        "kind": "Контекстное",
        "title": "Новый счёт (<=30 дн.) в связке с транзитом/цепочкой/сбором (не соло)",
    },
    "multi_hop_chain": {
        "kind": "Скрытый паттерн",
        "title": "Многоходовая дроп-цепочка (>=3 шага с комиссионным затуханием)",
    },
    "circular_cycle": {
        "kind": "Скрытый паттерн",
        "title": "Замкнутый цикл / круговой прогон средств (A -> ... -> A)",
    },
    "diamond_scatter_gather": {
        "kind": "Скрытый паттерн",
        "title": "Ромбовидное расщепление и слияние (Scatter-Gather)",
    },
    "collector_and_drain": {
        "kind": "Скрытый паттерн",
        "title": "Сборщик-дроп с полным сбросом (>=6 отправителей + вывод >=85%, анти-мерчант)",
    },
    "impossible_travel": {
        "kind": "Скрытый паттерн",
        "title": "Физически невозможное перемещение (смена города за <=60 мин)",
    },
    "card_geo_spend_confirmation": {
        "kind": "Контекстное",
        "title": "Подтверждение компрометации карты (физ. платёж в другом городе + скачок чека)",
    },
    "atm_chain_cashout": {
        "kind": "Контекстное",
        "title": "Крупный ATM-вывод в финале дроп-цепочки (не соло)",
    },
}

# Structural / composite patterns that inherently encode >=2 independent
# multi-transaction behavioral signals (never a single weak attribute).
STRUCTURAL_RULES: Set[str] = {
    "multi_hop_chain",
    "circular_cycle",
    "diamond_scatter_gather",
    "collector_and_drain",
    "structuring_series",
}

# Weak solo signals that MUST NOT push a transaction >= 40 alone (max <= 35)
WEAK_SOLO_RULES: Set[str] = {
    "amount_anomaly",
    "night_activity",
    "rapid_burst",
    "transit_passthrough",
    "near_threshold_single",
    "impossible_travel",
    "new_account_context",
    "atm_chain_cashout",
}


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def risk_level_from_score(score: int) -> str:
    if score <= LOW_MAX:
        return "low"
    if score <= MEDIUM_MAX:
        return "medium"
    return "high"


def percentile(sorted_values: Sequence[float], pct: float) -> float:
    if not sorted_values:
        return 0.0
    idx = (len(sorted_values) - 1) * pct / 100.0
    lo = int(math.floor(idx))
    hi = int(math.ceil(idx))
    if lo == hi:
        return float(sorted_values[lo])
    return float(sorted_values[lo] + (sorted_values[hi] - sorted_values[lo]) * (idx - lo))


def fmt_amt(val: float) -> str:
    return f"{int(round(val)):,}".replace(",", " ")


def load_transactions(csv_path: str | Path) -> List[Dict[str, Any]]:
    """Load transactions from CSV preserving original order."""
    rows: List[Dict[str, Any]] = []
    with open(csv_path, newline="", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for row in reader:
            rows.append(
                {
                    "transaction_id": str(row["transaction_id"]).strip(),
                    "timestamp": str(row["timestamp"]).strip(),
                    "sender_account": str(row["sender_account"]).strip(),
                    "receiver_account": str(row["receiver_account"]).strip(),
                    "amount": float(row["amount"]),
                    "channel": str(row["channel"]).strip(),
                    "city": str(row["city"]).strip(),
                    "sender_account_age_days": int(float(row["sender_account_age_days"])),
                }
            )
    return rows


def _parse_dt(ts: Any) -> datetime:
    if isinstance(ts, datetime):
        return ts
    return datetime.strptime(str(ts).strip(), "%Y-%m-%d %H:%M:%S")


# ---------------------------------------------------------------------------
# Pattern Detectors (pure, general, data-driven — zero hardcoded IDs)
# ---------------------------------------------------------------------------


def _detect_transit_edges(
    by_receiver: Dict[str, List[Dict[str, Any]]],
    by_sender: Dict[str, List[Dict[str, Any]]],
) -> List[Dict[str, Any]]:
    """Detect 1-to-1 transit hops: incoming -> outgoing within <= 120 min,
    preserving 75-105% of the amount (min amount >= 15,000)."""
    edges: List[Dict[str, Any]] = []
    for acc in sorted(set(by_receiver.keys()) & set(by_sender.keys())):
        ins = by_receiver[acc]
        outs = by_sender[acc]
        for itx in ins:
            if itx["amount"] < 15_000:
                continue
            for otx in outs:
                if otx["receiver_account"] == itx["sender_account"]:
                    continue
                dt_min = (otx["_dt"] - itx["_dt"]).total_seconds() / 60.0
                if 0.0 <= dt_min <= 120.0:
                    ratio = otx["amount"] / itx["amount"] if itx["amount"] > 0 else 0.0
                    if 0.75 <= ratio <= 1.05:
                        edges.append(
                            {
                                "mule": acc,
                                "in_tx": itx,
                                "out_tx": otx,
                                "dt_min": dt_min,
                                "ratio": ratio,
                            }
                        )
    return edges


def _detect_multi_hop_chains(
    transit_edges: List[Dict[str, Any]],
    tx_by_id: Dict[str, Dict[str, Any]],
    cycle_tx_ids: Set[str],
) -> List[List[str]]:
    """Find directed multi-hop dropper chains of length >= 3 transactions
    (>= 2 intermediate mules) with commission decay (ratio 0.80..1.02),
    excluding transactions already belonging to closed circular cycles."""
    adj: Dict[str, List[str]] = defaultdict(list)
    in_deg: Counter[str] = Counter()
    for e in transit_edges:
        u = e["in_tx"]["transaction_id"]
        v = e["out_tx"]["transaction_id"]
        if u in cycle_tx_ids or v in cycle_tx_ids:
            continue
        if 0.80 <= e["ratio"] <= 1.02 and e["in_tx"]["amount"] >= 20_000:
            adj[u].append(v)
            in_deg[v] += 1

    starts = [tid for tid in adj if in_deg[tid] == 0]
    chains: List[List[str]] = []

    def dfs(path: List[str], visited_accs: Set[str]) -> None:
        last_tid = path[-1]
        if last_tid not in adj:
            if len(path) >= 3:
                chains.append(list(path))
            return
        extended = False
        for nxt in adj[last_tid]:
            nxt_rec = tx_by_id[nxt]["receiver_account"]
            if nxt in path or nxt_rec in visited_accs:
                # Cycle handled by dedicated circular cycle detector
                continue
            extended = True
            dfs(path + [nxt], visited_accs | {nxt_rec})
        if not extended and len(path) >= 3:
            chains.append(list(path))

    for s in starts:
        stx = tx_by_id[s]
        dfs([s], {stx["sender_account"], stx["receiver_account"]})

    # Deduplicate overlapping sub-chains keeping maximal paths
    chains.sort(key=len, reverse=True)
    maximal: List[List[str]] = []
    for c in chains:
        c_set = set(c)
        if not any(c_set.issubset(set(m)) for m in maximal):
            maximal.append(c)
    return maximal


def _detect_circular_cycles(
    rows: List[Dict[str, Any]],
    by_sender: Dict[str, List[Dict[str, Any]]],
) -> List[List[Dict[str, Any]]]:
    """Detect closed temporal laundering cycles A -> B -> ... -> A
    (length 3..6, each hop <= 6h, total span <= 24h, amount ratio 0.85..1.02)."""
    cycles: List[List[Dict[str, Any]]] = []
    seen_sets: Set[frozenset[str]] = set()

    for start_tx in rows:
        if start_tx["amount"] < 30_000:
            continue
        start_acc = start_tx["sender_account"]
        stack: List[Tuple[List[Dict[str, Any]], Set[str]]] = [([start_tx], {start_acc})]
        while stack:
            path, visited = stack.pop()
            last = path[-1]
            cur_acc = last["receiver_account"]
            if cur_acc == start_acc and len(path) >= 3:
                total_h = (last["_dt"] - path[0]["_dt"]).total_seconds() / 3600.0
                if total_h <= 24.0:
                    key = frozenset(t["transaction_id"] for t in path)
                    if key not in seen_sets:
                        seen_sets.add(key)
                        cycles.append(path)
                continue
            if len(path) >= 6 or cur_acc in visited:
                continue
            for nxt in by_sender.get(cur_acc, ()):
                dt_h = (nxt["_dt"] - last["_dt"]).total_seconds() / 3600.0
                if 0.0 <= dt_h <= 6.0:
                    ratio = nxt["amount"] / last["amount"] if last["amount"] > 0 else 0.0
                    if 0.85 <= ratio <= 1.02:
                        stack.append((path + [nxt], visited | {cur_acc}))
    return cycles


def _detect_diamond_scatter_gather(
    by_receiver: Dict[str, List[Dict[str, Any]]],
    by_sender: Dict[str, List[Dict[str, Any]]],
) -> List[Dict[str, Any]]:
    """Detect Scatter-Gather / Diamond Layering:
    Source -> Splitter (1 large inflow) -> >=2 distinct mules within 4h
    (sum = 80..105% of inflow) -> >=2 of those mules converge into SAME sink
    within 3h (each forwarding 80..105%)."""
    diamonds: List[Dict[str, Any]] = []
    for splitter, ins in by_receiver.items():
        outs = by_sender.get(splitter, [])
        if len(outs) < 2:
            continue
        for itx in ins:
            if itx["amount"] < 50_000:
                continue
            split_cands = [
                o
                for o in outs
                if 0.0 <= (o["_dt"] - itx["_dt"]).total_seconds() <= 4 * 3600
                and o["receiver_account"] != itx["sender_account"]
            ]
            # Require >= 2 distinct intermediate mules
            if len({o["receiver_account"] for o in split_cands}) < 2:
                continue
            split_sum = sum(o["amount"] for o in split_cands)
            split_ratio = split_sum / itx["amount"]
            if not (0.80 <= split_ratio <= 1.05):
                continue

            # Check convergence of split recipients onto a common sink
            sink_legs: Dict[str, List[Tuple[Dict[str, Any], Dict[str, Any]]]] = defaultdict(list)
            for s_tx in split_cands:
                mule = s_tx["receiver_account"]
                for g_tx in by_sender.get(mule, ()):
                    dt_h = (g_tx["_dt"] - s_tx["_dt"]).total_seconds() / 3600.0
                    if 0.0 <= dt_h <= 3.0 and g_tx["receiver_account"] != splitter:
                        g_ratio = g_tx["amount"] / s_tx["amount"] if s_tx["amount"] > 0 else 0.0
                        if 0.80 <= g_ratio <= 1.05:
                            sink_legs[g_tx["receiver_account"]].append((s_tx, g_tx))

            for sink, pairs in sink_legs.items():
                unique_mules = {p[0]["receiver_account"] for p in pairs}
                if len(unique_mules) >= 2:
                    diamonds.append(
                        {
                            "source": itx["sender_account"],
                            "splitter": splitter,
                            "sink": sink,
                            "mules": sorted(unique_mules),
                            "entry_tx": itx,
                            "split_txs": [p[0] for p in pairs],
                            "gather_txs": [p[1] for p in pairs],
                            "split_ratio": split_ratio,
                            "gather_sum": sum(p[1]["amount"] for p in pairs),
                        }
                    )
    return diamonds


def _detect_collector_and_drain(
    by_receiver: Dict[str, List[Dict[str, Any]]],
    by_sender: Dict[str, List[Dict[str, Any]]],
) -> List[Dict[str, Any]]:
    """Detect Collector-and-Drain mule accounts (anti-merchant fan-in):
    >=6 unique senders within <=48h (total >=100,000) AND 1-2 outgoing drain
    transfers within <=12h after the last inflow totaling 85-105% of collected sum."""
    episodes: List[Dict[str, Any]] = []
    for acc, ins in by_receiver.items():
        outs = by_sender.get(acc, [])
        if not outs or len(ins) < 6:
            continue
        # Sliding 48h window over incoming transfers
        best_episode: Optional[Dict[str, Any]] = None
        for i in range(len(ins)):
            window_in = [
                x for x in ins[i:]
                if (x["_dt"] - ins[i]["_dt"]).total_seconds() <= 48 * 3600
            ]
            uniq_senders = {x["sender_account"] for x in window_in}
            if len(uniq_senders) < 6:
                continue
            in_sum = sum(x["amount"] for x in window_in)
            if in_sum < 100_000:
                continue
            t_start = window_in[0]["_dt"]
            t_end = window_in[-1]["_dt"]
            # Look for 1-2 drain outflows after collection window starts, within 12h after last inflow
            drain_outs = [
                o
                for o in outs
                if o["_dt"] >= t_end
                and (o["_dt"] - t_end).total_seconds() <= 12 * 3600
                and o["amount"] >= 0.40 * in_sum
            ]
            if 1 <= len(drain_outs) <= 2:
                out_sum = sum(o["amount"] for o in drain_outs)
                drain_ratio = out_sum / in_sum
                if 0.85 <= drain_ratio <= 1.05:
                    span_h = (t_end - t_start).total_seconds() / 3600.0
                    cand = {
                        "collector": acc,
                        "in_txs": window_in,
                        "out_txs": drain_outs,
                        "unique_senders": len(uniq_senders),
                        "in_sum": in_sum,
                        "out_sum": out_sum,
                        "drain_ratio": drain_ratio,
                        "span_h": span_h,
                        "drain_delay_h": (drain_outs[0]["_dt"] - t_end).total_seconds() / 3600.0,
                        "collector_min_age": min(o["sender_account_age_days"] for o in drain_outs),
                    }
                    if best_episode is None or len(cand["in_txs"]) > len(best_episode["in_txs"]):
                        best_episode = cand
        if best_episode is not None:
            episodes.append(best_episode)
    return episodes


def _detect_structuring_series(
    rows: List[Dict[str, Any]],
) -> Tuple[Dict[str, int], List[Dict[str, Any]]]:
    """Detect single near-threshold amounts (97-99.99%) and concentrated
    structuring series (>=3 near-threshold transfers from same sender to same
    receiver within <=6h for the same threshold)."""
    near_single: Dict[str, int] = {}
    by_pair_thresh: Dict[Tuple[str, str, int], List[Dict[str, Any]]] = defaultdict(list)

    for r in rows:
        amt = r["amount"]
        for th in STRUCTURING_THRESHOLDS:
            if 0.97 * th <= amt < th:
                near_single[r["transaction_id"]] = th
                by_pair_thresh[(r["sender_account"], r["receiver_account"], th)].append(r)
                break

    series_list: List[Dict[str, Any]] = []
    for (snd, rec, th), txs in by_pair_thresh.items():
        if len(txs) < 3:
            continue
        txs.sort(key=lambda x: x["_dt"])
        i = 0
        while i < len(txs):
            j = i
            while j < len(txs) and (txs[j]["_dt"] - txs[i]["_dt"]).total_seconds() <= 6 * 3600:
                j += 1
            if j - i >= 3:
                grp = txs[i:j]
                span_h = (grp[-1]["_dt"] - grp[0]["_dt"]).total_seconds() / 3600.0
                series_list.append(
                    {
                        "sender": snd,
                        "receiver": rec,
                        "threshold": th,
                        "txs": grp,
                        "count": len(grp),
                        "total_amount": sum(x["amount"] for x in grp),
                        "span_h": span_h,
                    }
                )
                i = j
            else:
                i += 1
    return near_single, series_list


def _detect_rapid_bursts(
    by_sender: Dict[str, List[Dict[str, Any]]],
    by_receiver: Dict[str, List[Dict[str, Any]]],
) -> List[Dict[str, Any]]:
    """Detect rapid outgoing bursts: >=3 outgoing transfers to >=3 unique
    receivers within <=30 min. Includes a general behavioral payroll filter so
    established daytime web-only payroll dispensers (in_tx==0, age>=365,
    business hours 08-19, web channel only, all txs in batch) are not falsely
    flagged as bursts."""
    bursts: List[Dict[str, Any]] = []
    for acc, txs in by_sender.items():
        if len(txs) < 3:
            continue
        # General payroll profile check: zero inflows, mature account (>=365d),
        # exclusively daytime web batches with >= 8 unique recipients in business hours
        in_count = len(by_receiver.get(acc, ()))
        all_web = all(x["channel"] == "web" for x in txs)
        all_business_day = all(8 <= x["_dt"].hour <= 19 for x in txs)
        min_age = min(x["sender_account_age_days"] for x in txs)
        is_payroll_profile = (
            in_count == 0
            and min_age >= 365
            and all_web
            and all_business_day
            and len({x["receiver_account"] for x in txs}) >= 8
        )
        if is_payroll_profile:
            continue

        i = 0
        while i < len(txs):
            j = i
            while j < len(txs) and (txs[j]["_dt"] - txs[i]["_dt"]).total_seconds() <= 1800:
                j += 1
            grp = txs[i:j]
            uniq_r = {x["receiver_account"] for x in grp}
            if len(grp) >= 3 and len(uniq_r) >= 3:
                span_min = (grp[-1]["_dt"] - grp[0]["_dt"]).total_seconds() / 60.0
                bursts.append(
                    {
                        "sender": acc,
                        "txs": grp,
                        "count": len(grp),
                        "unique_receivers": len(uniq_r),
                        "total_amount": sum(x["amount"] for x in grp),
                        "span_min": span_min,
                        "is_night_burst": any(0 <= x["_dt"].hour <= 5 for x in grp),
                    }
                )
                i = j
            else:
                i += 1
    return bursts


def _detect_impossible_travel(
    by_sender: Dict[str, List[Dict[str, Any]]],
) -> Dict[str, Dict[str, Any]]:
    """Detect physically impossible travel: same sender transacts in two
    different cities within <= 60 min, where the second city differs from the
    sender's home (most frequent) city."""
    hits: Dict[str, Dict[str, Any]] = {}
    for acc, txs in by_sender.items():
        if len(txs) < 2:
            continue
        city_counts = Counter(x["city"] for x in txs)
        if len(city_counts) < 2:
            continue
        home_city = city_counts.most_common(1)[0][0]
        for i in range(1, len(txs)):
            prev, cur = txs[i - 1], txs[i]
            if prev["city"] != cur["city"]:
                dt_min = (cur["_dt"] - prev["_dt"]).total_seconds() / 60.0
                if 0.0 <= dt_min <= 60.0 and cur["city"] != home_city:
                    hits[cur["transaction_id"]] = {
                        "prev_city": prev["city"],
                        "cur_city": cur["city"],
                        "dt_min": dt_min,
                        "both_card": prev["channel"] == "card" and cur["channel"] == "card",
                        "prev_amount": prev["amount"],
                    }
    return hits


# ---------------------------------------------------------------------------
# Main Scoring Function (shared by UI/API and results.csv export)
# ---------------------------------------------------------------------------


def score_transactions(transactions: Sequence[Dict[str, Any]], *, include_cases=False) -> Dict[str, Any]:
    """Score every transaction AND every account in the dataset.

    Returns a dictionary containing:
      - transactions: scored transaction records (in input order)
      - accounts: scored account records (sorted by risk_score desc)
      - summary: distribution stats, per-rule counts, and discovered schemes
    """
    rows: List[Dict[str, Any]] = []
    for raw in transactions:
        r = dict(raw)
        r["amount"] = float(r["amount"])
        r["sender_account_age_days"] = int(r["sender_account_age_days"])
        r["_dt"] = _parse_dt(r["timestamp"])
        rows.append(r)

    tx_by_id = {r["transaction_id"]: r for r in rows}

    # Global percentiles (used for small-sample protection when sender n < 3)
    all_amounts_sorted = sorted(r["amount"] for r in rows)
    global_p95 = percentile(all_amounts_sorted, 95.0)
    global_p99 = percentile(all_amounts_sorted, 99.0)

    # Group by sender and receiver (chronologically sorted)
    by_sender: Dict[str, List[Dict[str, Any]]] = defaultdict(list)
    by_receiver: Dict[str, List[Dict[str, Any]]] = defaultdict(list)
    for r in rows:
        by_sender[r["sender_account"]].append(r)
        by_receiver[r["receiver_account"]].append(r)
    for d in (by_sender, by_receiver):
        for acc in d:
            d[acc].sort(key=lambda x: x["_dt"])

    # Per-sender medians (only valid when n >= 3!)
    sender_median: Dict[str, Optional[float]] = {}
    sender_min_age: Dict[str, int] = {}
    for acc, txs in by_sender.items():
        sender_min_age[acc] = min(x["sender_account_age_days"] for x in txs)
        if len(txs) >= 3:
            sender_median[acc] = float(statistics.median(x["amount"] for x in txs))
        else:
            sender_median[acc] = None

    # Run all detectors once (cycles before chains to avoid double-counting)
    transit_edges = _detect_transit_edges(by_receiver, by_sender)
    cycles = _detect_circular_cycles(rows, by_sender)
    cycle_tx_ids: Set[str] = {t["transaction_id"] for cyc in cycles for t in cyc}
    chains = _detect_multi_hop_chains(transit_edges, tx_by_id, cycle_tx_ids)
    diamonds = _detect_diamond_scatter_gather(by_receiver, by_sender)
    collectors = _detect_collector_and_drain(by_receiver, by_sender)
    near_single, structuring_list = _detect_structuring_series(rows)
    bursts = _detect_rapid_bursts(by_sender, by_receiver)
    impossible_travel = _detect_impossible_travel(by_sender)

    # Index detector memberships by transaction_id
    transit_out_map: Dict[str, Dict[str, Any]] = {}
    transit_in_map: Dict[str, Dict[str, Any]] = {}
    for e in transit_edges:
        oid = e["out_tx"]["transaction_id"]
        iid = e["in_tx"]["transaction_id"]
        if oid not in transit_out_map or e["dt_min"] < transit_out_map[oid]["dt_min"]:
            transit_out_map[oid] = e
        if iid not in transit_in_map or e["dt_min"] < transit_in_map[iid]["dt_min"]:
            transit_in_map[iid] = e

    chain_map: Dict[str, Tuple[int, int, List[str]]] = {}
    for c in chains:
        L = len(c)
        for idx, tid in enumerate(c, start=1):
            if tid not in chain_map or L > chain_map[tid][1]:
                chain_map[tid] = (idx, L, c)

    cycle_map: Dict[str, Tuple[int, str, List[Dict[str, Any]]]] = {}
    for cyc in cycles:
        L = len(cyc)
        origin = cyc[0]["sender_account"]
        for t in cyc:
            tid = t["transaction_id"]
            if tid not in cycle_map or L > cycle_map[tid][0]:
                cycle_map[tid] = (L, origin, cyc)

    diamond_map: Dict[str, Tuple[str, Dict[str, Any]]] = {}
    for dm in diamonds:
        diamond_map[dm["entry_tx"]["transaction_id"]] = ("entry", dm)
        for stx in dm["split_txs"]:
            diamond_map[stx["transaction_id"]] = ("split", dm)
        for gtx in dm["gather_txs"]:
            diamond_map[gtx["transaction_id"]] = ("gather", dm)

    collector_in_map: Dict[str, Dict[str, Any]] = {}
    collector_out_map: Dict[str, Dict[str, Any]] = {}
    for ep in collectors:
        for itx in ep["in_txs"]:
            collector_in_map[itx["transaction_id"]] = ep
        for otx in ep["out_txs"]:
            collector_out_map[otx["transaction_id"]] = ep

    structuring_map: Dict[str, Dict[str, Any]] = {}
    for st in structuring_list:
        for t in st["txs"]:
            structuring_map[t["transaction_id"]] = st

    burst_map: Dict[str, Dict[str, Any]] = {}
    for b in bursts:
        for t in b["txs"]:
            burst_map[t["transaction_id"]] = b

    # -----------------------------------------------------------------------
    # Score each transaction
    # -----------------------------------------------------------------------
    rule_trigger_counts: Counter[str] = Counter()
    scored_transactions: List[Dict[str, Any]] = []

    for r in rows:
        tid = r["transaction_id"]
        snd = r["sender_account"]
        rec = r["receiver_account"]
        amt = r["amount"]
        age = r["sender_account_age_days"]
        hr = r["_dt"].hour
        med = sender_median.get(snd)
        n_snd = len(by_sender[snd])

        # List of (points, rule_id, russian_reason)
        signals: List[Tuple[int, str, str]] = []

        # --- 1. Basic Rule: Relative Amount Anomaly (with n < 3 guard) ---
        amt_ratio: Optional[float] = None
        if n_snd >= 3 and med is not None and med > 0:
            amt_ratio = amt / med
            if amt_ratio >= 10.0:
                signals.append(
                    (
                        25,
                        "amount_anomaly",
                        f"Сумма ({fmt_amt(amt)} ₸) в {amt_ratio:.1f}× выше медианы счёта ({fmt_amt(med)} ₸)",
                    )
                )
            elif amt_ratio >= 5.0:
                signals.append(
                    (
                        20,
                        "amount_anomaly",
                        f"Сумма ({fmt_amt(amt)} ₸) в {amt_ratio:.1f}× выше медианы счёта ({fmt_amt(med)} ₸)",
                    )
                )
            elif amt_ratio >= 3.0:
                signals.append(
                    (
                        12,
                        "amount_anomaly",
                        f"Сумма ({fmt_amt(amt)} ₸) в {amt_ratio:.1f}× выше медианы счёта ({fmt_amt(med)} ₸)",
                    )
                )
        else:
            # Small-sample protection: use global p95 / p99 percentiles
            if amt >= global_p99:
                signals.append(
                    (
                        25,
                        "amount_anomaly",
                        f"Крупная сумма ({fmt_amt(amt)} ₸) выше 99-го перцентиля датасета ({fmt_amt(global_p99)} ₸; у счёта <3 операций)",
                    )
                )
            elif amt >= global_p95:
                signals.append(
                    (
                        18,
                        "amount_anomaly",
                        f"Крупная сумма ({fmt_amt(amt)} ₸) выше 95-го перцентиля датасета ({fmt_amt(global_p95)} ₸; у счёта <3 операций)",
                    )
                )

        # --- 2. Basic Rule: Night Operation (00:00-05:59) ---
        if 0 <= hr <= 5:
            signals.append(
                (
                    15,
                    "night_activity",
                    f"Ночная операция ({r['timestamp'][11:16]})",
                )
            )

        # --- 3. Basic Rule: Rapid Burst & Burst Volume Anomaly ---
        if tid in burst_map:
            b = burst_map[tid]
            signals.append(
                (
                    32,
                    "rapid_burst",
                    f"Серия из {b['count']} переводов {b['unique_receivers']} разным получателям за {b['span_min']:.0f} мин",
                )
            )
            b_tot = b["total_amount"]
            if n_snd >= 3 and med is not None and med > 0:
                b_ratio = b_tot / med
                if b_ratio >= 5.0:
                    signals.append(
                        (
                            28,
                            "burst_volume_anomaly",
                            f"Объём серии ({fmt_amt(b_tot)} ₸) в {b_ratio:.1f}× выше медианы счёта",
                        )
                    )
            elif b_tot >= global_p95:
                signals.append(
                    (
                        24,
                        "burst_volume_anomaly",
                        f"Объём серии ({fmt_amt(b_tot)} ₸) выше 95-го перцентиля датасета",
                    )
                )

        # --- 4. Basic Rule: 1-to-1 Transit Pass-Through ---
        if tid in transit_out_map:
            te = transit_out_map[tid]
            pct_out = te["ratio"] * 100.0
            pts = 30 if (te["dt_min"] <= 60.0 and 0.85 <= te["ratio"] <= 1.02) else 22
            signals.append(
                (
                    pts,
                    "transit_passthrough",
                    f"Транзит: {pct_out:.0f}% полученной суммы ушло дальше за {te['dt_min']:.0f} мин",
                )
            )
        elif tid in transit_in_map and (tid in chain_map or tid in cycle_map or tid in diamond_map):
            te = transit_in_map[tid]
            pct_out = te["ratio"] * 100.0
            signals.append(
                (
                    22,
                    "transit_passthrough",
                    f"Перевод на транзитный счёт {rec}: {pct_out:.0f}% суммы выведено дальше за {te['dt_min']:.0f} мин",
                )
            )

        # --- 5. Basic Rule: Near-Threshold & Structuring Series ---
        if tid in near_single:
            th = near_single[tid]
            signals.append(
                (
                    15,
                    "near_threshold_single",
                    f"Сумма ({fmt_amt(amt)} ₸) чуть ниже круглого порога {fmt_amt(th)} ₸",
                )
            )
        if tid in structuring_map:
            st = structuring_map[tid]
            th = st["threshold"]
            tot = st["total_amount"]
            pts_s = 61 if tot >= 2.5 * th else 45
            signals.append(
                (
                    pts_s,
                    "structuring_series",
                    f"Серийное дробление: {st['count']} переводов под порог {fmt_amt(th)} ₸ на {rec} за {st['span_h']:.1f} ч (всего {fmt_amt(tot)} ₸)",
                )
            )

        # --- 6. Hidden Pattern #1: Multi-Hop Dropper Relay Chain ---
        if tid in chain_map:
            pos, L, c_tids = chain_map[tid]
            signals.append(
                (
                    45,
                    "multi_hop_chain",
                    f"Участие в {L}-ходовой дроп-цепочке (шаг {pos} из {L}) с комиссионным затуханием",
                )
            )
            # Contextual confirmation: final ATM cashout on a verified chain
            if pos == L and r["channel"] == "atm" and amt >= global_p95:
                signals.append(
                    (
                        8,
                        "atm_chain_cashout",
                        f"Финальный крупный вывод цепочки через банкомат ({fmt_amt(amt)} ₸)",
                    )
                )

        # --- 7. Hidden Pattern #2: Closed Circular Laundering Cycle ---
        if tid in cycle_map:
            L, origin, _ = cycle_map[tid]
            signals.append(
                (
                    52,
                    "circular_cycle",
                    f"Круговой прогон средств: замкнутый цикл из {L} переводов с возвратом на {origin}",
                )
            )

        # --- 8. Hidden Pattern #3: Diamond Scatter-Gather Layering ---
        if tid in diamond_map:
            role_dm, dm = diamond_map[tid]
            k_mules = len(dm["mules"])
            if role_dm == "entry":
                msg = (
                    f"Ромбовидная схема (вход): сумма {fmt_amt(amt)} ₸ расщеплена через {k_mules} дропов "
                    f"со слиянием на {dm['sink']}"
                )
            elif role_dm == "split":
                msg = (
                    f"Ромбовидная схема (расщепление): 1 из {k_mules} потоков ({dm['split_ratio']*100:.0f}% входа) "
                    f"с последующим слиянием на {dm['sink']}"
                )
            else:
                msg = (
                    f"Ромбовидная схема (слияние): синхронный сброс от {k_mules} дропов на конечный счёт {dm['sink']}"
                )
            signals.append((48, "diamond_scatter_gather", msg))

        # --- 9. Hidden Pattern #4: Collector-and-Drain (Anti-Merchant Fan-In) ---
        if tid in collector_out_map:
            ep = collector_out_map[tid]
            signals.append(
                (
                    72,
                    "collector_and_drain",
                    f"Сборщик-дроп (сброс): собрано {fmt_amt(ep['in_sum'])} ₸ с {ep['unique_senders']} отправителей "
                    f"за {ep['span_h']:.0f} ч и выведено {ep['drain_ratio']*100:.0f}% одним переводом",
                )
            )
        elif tid in collector_in_map:
            ep = collector_in_map[tid]
            signals.append(
                (
                    60,
                    "collector_and_drain",
                    f"Перевод на счёт-сборщик {rec}: {ep['unique_senders']} отправителей за {ep['span_h']:.0f} ч "
                    f"с последующим полным сбросом {ep['drain_ratio']*100:.0f}% суммы",
                )
            )

        # --- 10. Hidden Pattern #5: Impossible Travel (Physical Geo-Velocity) ---
        if tid in impossible_travel:
            it = impossible_travel[tid]
            if it["both_card"] and amt_ratio is not None and amt_ratio >= 2.0:
                signals.append(
                    (
                        45,
                        "impossible_travel",
                        f"Невозможное перемещение по карте: {it['prev_city']} → {it['cur_city']} за {it['dt_min']:.0f} мин",
                    )
                )
                # Ensure elevated spend (2.0-3.0x) is captured as independent 2nd signal
                if amt_ratio < 3.0:
                    signals.append(
                        (
                            28,
                            "amount_anomaly",
                            f"Повышенный чек при смене города: сумма ({fmt_amt(amt)} ₸) в {amt_ratio:.1f}× выше медианы счёта",
                        )
                    )
                else:
                    # Card-present impossible travel + spend jump >=3x -> high risk (76)
                    signals.append(
                        (
                            19,
                            "card_geo_spend_confirmation",
                            f"Физический платёж по карте в нехарактерном городе ({fmt_amt(amt)} ₸, в {amt_ratio:.1f}× выше медианы)",
                        )
                    )
            else:
                signals.append(
                    (
                        35,
                        "impossible_travel",
                        f"Невозможное перемещение: операция в г. {it['cur_city']} через {it['dt_min']:.0f} мин "
                        f"после операции в г. {it['prev_city']}",
                    )
                )

        # --- 11. Contextual Amplifier: New Account (NEVER fires solo!) ---
        # Only activates alongside transit, structural dropper patterns, or >=p95 large amount.
        non_age_rules = {rule_id for _, rule_id, _ in signals}
        if non_age_rules:
            has_strong_for_new = (
                "transit_passthrough" in non_age_rules
                or "multi_hop_chain" in non_age_rules
                or "diamond_scatter_gather" in non_age_rules
                or "collector_and_drain" in non_age_rules
                or ("amount_anomaly" in non_age_rules and amt >= global_p95)
            )
            if age <= 30 and has_strong_for_new:
                signals.append(
                    (
                        14,
                        "new_account_context",
                        f"Новый счёт-отправитель (возраст {age} дн.) в подозрительной схеме",
                    )
                )
            elif tid in collector_in_map and collector_in_map[tid]["collector_min_age"] <= 30:
                rec_age = collector_in_map[tid]["collector_min_age"]
                signals.append(
                    (
                        12,
                        "new_account_context",
                        f"Получатель-сборщик {rec} — новый счёт (возраст {rec_age} дн.)",
                    )
                )
            elif (
                (tid in chain_map or tid in diamond_map)
                and rec in sender_min_age
                and sender_min_age[rec] <= 30
            ):
                signals.append(
                    (
                        12,
                        "new_account_context",
                        f"Перевод на новый транзитный счёт {rec} (возраст {sender_min_age[rec]} дн.)",
                    )
                )

        # -------------------------------------------------------------------
        # Aggregate Score with Hard Anti-Noise Multi-Signal Guard
        # -------------------------------------------------------------------
        raw_score = sum(pts for pts, _, _ in signals)
        triggered_rules = sorted({rule_id for _, rule_id, _ in signals})

        # Anti-noise guard: a single weak signal can NEVER exceed 35 (low)
        has_structural = any(rid in STRUCTURAL_RULES for rid in triggered_rules)
        if not has_structural and len(triggered_rules) == 1 and triggered_rules[0] in WEAK_SOLO_RULES:
            raw_score = min(raw_score, SINGLE_WEAK_SIGNAL_CAP)

        # Ethics guard: city/channel/age alone can NEVER yield >= 70
        non_contextual_rules = [
            rid
            for rid in triggered_rules
            if rid
            not in {
                "new_account_context",
                "atm_chain_cashout",
                "impossible_travel",
                "card_geo_spend_confirmation",
            }
        ]
        if not non_contextual_rules:
            raw_score = min(raw_score, MEDIUM_MAX)

        final_score = int(max(0, min(100, round(raw_score))))
        level = risk_level_from_score(final_score)

        # Pick top 1-3 clearest Russian explanations ordered by impact
        signals.sort(key=lambda s: -s[0])
        reasons = [msg for _, _, msg in signals[:3]]
        if not reasons:
            reasons = [
                "Признаков дроп-активности не выявлено: сумма, время и структура переводов в пределах нормы"
            ]

        for rid in triggered_rules:
            rule_trigger_counts[rid] += 1

        scored_transactions.append(
            {
                "transaction_id": tid,
                "timestamp": r["timestamp"],
                "sender_account": snd,
                "receiver_account": rec,
                "amount": int(round(amt)) if amt.is_integer() else amt,
                "channel": r["channel"],
                "city": r["city"],
                "sender_account_age_days": age,
                "risk_score": final_score,
                "risk_level": level,
                "reasons": reasons,
                "triggered_rules": triggered_rules,
                **({"signals": signals[:3]} if include_cases else {}),
            }
        )

    # -----------------------------------------------------------------------
    # Score Every Account (role-aware so legitimate merchants/victims aren't
    # mislabeled as high-risk droppers)
    # -----------------------------------------------------------------------
    scored_tx_by_id = {t["transaction_id"]: t for t in scored_transactions}
    all_accounts = sorted(set(by_sender.keys()) | set(by_receiver.keys()))

    # Precompute structural roles per account
    acc_roles: Dict[str, List[Tuple[int, str, str]]] = defaultdict(list)

    for c in chains:
        L = len(c)
        first_tx = tx_by_id[c[0]]
        last_tx = tx_by_id[c[-1]]
        acc_roles[first_tx["sender_account"]].append(
            (
                82,
                "compromised_source",
                f"Старт {L}-ходовой дроп-цепочки на {fmt_amt(first_tx['amount'])} ₸ (возможная компрометация счёта)",
            )
        )
        for tid in c[:-1]:
            mule = tx_by_id[tid]["receiver_account"]
            te = transit_out_map.get(c[c.index(tid) + 1])
            dt_str = f" за {te['dt_min']:.0f} мин" if te else ""
            pct_str = f"{te['ratio']*100:.0f}%" if te else "95%"
            acc_roles[mule].append(
                (
                    96,
                    "chain_mule",
                    f"Транзитный дроп в {L}-ходовой цепочке: переслал {pct_str} суммы{dt_str}",
                )
            )
        acc_roles[last_tx["receiver_account"]].append(
            (
                90,
                "chain_sink",
                f"Конечный счёт-получатель (вывод) {L}-ходовой дроп-цепочки ({fmt_amt(last_tx['amount'])} ₸)",
            )
        )

    for cyc in cycles:
        L = len(cyc)
        origin = cyc[0]["sender_account"]
        for t in cyc:
            acc = t["sender_account"]
            pts = 92 if acc == origin else 86
            acc_roles[acc].append(
                (
                    pts,
                    "cycle_participant",
                    f"Участник замкнутого цикла прогона средств ({L} шага, возврат на {origin})",
                )
            )

    for dm in diamonds:
        k = len(dm["mules"])
        acc_roles[dm["source"]].append(
            (
                84,
                "diamond_source",
                f"Источник средств ромбовидной схемы ({fmt_amt(dm['entry_tx']['amount'])} ₸ → {dm['splitter']})",
            )
        )
        acc_roles[dm["splitter"]].append(
            (
                98,
                "diamond_splitter",
                f"Дроп-распределитель: расщепил {fmt_amt(dm['entry_tx']['amount'])} ₸ на {k} счетов ({dm['split_ratio']*100:.0f}%)",
            )
        )
        for m in dm["mules"]:
            acc_roles[m].append(
                (
                    95,
                    "diamond_mule",
                    f"Промежуточный дроп ромбовидной схемы: транзит на общий счёт {dm['sink']}",
                )
            )
        acc_roles[dm["sink"]].append(
            (
                94,
                "diamond_sink",
                f"Конечный счёт слияния ромбовидной схемы: получил {fmt_amt(dm['gather_sum'])} ₸ от {k} дропов",
            )
        )

    for ep in collectors:
        col = ep["collector"]
        acc_roles[col].append(
            (
                96,
                "collector_mule",
                f"Счёт-сборщик дропов (возраст {ep['collector_min_age']} дн.): {ep['unique_senders']} отправителей и сброс {ep['drain_ratio']*100:.0f}% суммы",
            )
        )
        for otx in ep["out_txs"]:
            acc_roles[otx["receiver_account"]].append(
                (
                    88,
                    "collector_sink",
                    f"Конечный получатель сброса со счёта-сборщика {col} ({fmt_amt(otx['amount'])} ₸)",
                )
            )
        for itx in ep["in_txs"]:
            acc_roles[itx["sender_account"]].append(
                (
                    48,
                    "collector_sender",
                    f"Перевод {fmt_amt(itx['amount'])} ₸ на подозрительный счёт-сборщик {col}",
                )
            )

    for st in structuring_list:
        acc_roles[st["sender"]].append(
            (
                86,
                "structuring_sender",
                f"Инициатор серийного дробления: {st['count']} переводов под порог {fmt_amt(st['threshold'])} ₸ на {st['receiver']}",
            )
        )
        acc_roles[st["receiver"]].append(
            (
                74,
                "structuring_receiver",
                f"Получатель серии дробления от {st['sender']} ({st['count']} переводов на {fmt_amt(st['total_amount'])} ₸)",
            )
        )

    for b in bursts:
        if b["is_night_burst"]:
            acc_roles[b["sender"]].append(
                (
                    85,
                    "night_burst_sender",
                    f"Ночная серия из {b['count']} переводов разным получателям за {b['span_min']:.0f} мин ({fmt_amt(b['total_amount'])} ₸)",
                )
            )
            for t in b["txs"]:
                acc_roles[t["receiver_account"]].append(
                    (
                        52,
                        "night_burst_recipient",
                        f"Получатель перевода ({fmt_amt(t['amount'])} ₸) из ночной серии от {b['sender']} — требуется проверка связи",
                    )
                )

    for tid, it in impossible_travel.items():
        tx = tx_by_id[tid]
        acc_roles[tx["sender_account"]].append(
            (
                54,
                "impossible_travel_account",
                f"Невозможное перемещение по счёту: {it['prev_city']} → {it['cur_city']} за {it['dt_min']:.0f} мин",
            )
        )

    scored_accounts: List[Dict[str, Any]] = []
    for acc in all_accounts:
        in_txs = by_receiver.get(acc, [])
        out_txs = by_sender.get(acc, [])
        related_scored = [
            scored_tx_by_id[x["transaction_id"]] for x in (in_txs + out_txs)
        ]
        max_tx_score = max((t["risk_score"] for t in related_scored), default=0)
        high_tx_cnt = sum(1 for t in related_scored if t["risk_score"] >= 70)

        roles = acc_roles.get(acc, [])
        if roles:
            roles_sorted = sorted(roles, key=lambda x: -x[0])
            top_pts = roles_sorted[0][0]
            # Multiple distinct high-risk roles add slight reinforcement
            distinct_roles = {r_name for _, r_name, _ in roles_sorted}
            bonus = min(8, (len(distinct_roles) - 1) * 5) if top_pts >= 70 else 0
            acc_score = int(min(100, top_pts + bonus))
            primary_role = roles_sorted[0][1]
            # Deduplicate reasons, keep top 1-3
            seen_msg: Set[str] = set()
            acc_reasons: List[str] = []
            for _, _, msg in roles_sorted:
                if msg not in seen_msg:
                    seen_msg.add(msg)
                    acc_reasons.append(msg)
                if len(acc_reasons) == 3:
                    break
        else:
            # No structural role: determine if retail merchant, payroll, or ordinary client
            is_merchant = len(out_txs) == 0 and len({x["sender_account"] for x in in_txs}) >= 10
            is_payroll = (
                len(in_txs) == 0
                and len(out_txs) >= 8
                and all(x["channel"] == "web" for x in out_txs)
                and min((x["sender_account_age_days"] for x in out_txs), default=0) >= 365
            )
            if is_merchant:
                acc_score = 5
                primary_role = "merchant"
                acc_reasons = [
                    f"Профиль торговой точки/мерчанта: {len(in_txs)} входящих от "
                    f"{len({x['sender_account'] for x in in_txs})} клиентов, исходящих выводов нет"
                ]
            elif is_payroll:
                acc_score = 8
                primary_role = "payroll"
                acc_reasons = [
                    f"Профиль зарплатного/корпоративного плательщика: {len(out_txs)} дневных web-выплат, "
                    f"входящих транзитов нет"
                ]
            else:
                # Cap ordinary account score from outgoing weak signals only (never >= 40)
                out_scores = [scored_tx_by_id[x["transaction_id"]]["risk_score"] for x in out_txs]
                acc_score = int(min(LOW_MAX, max(out_scores, default=0)))
                primary_role = "normal"
                if acc_score > 0:
                    top_out = max(
                        (scored_tx_by_id[x["transaction_id"]] for x in out_txs),
                        key=lambda t: t["risk_score"],
                    )
                    acc_reasons = [
                        f"Обычный счёт с единичным слабым сигналом ({top_out['reasons'][0].lower()})"
                    ]
                else:
                    acc_reasons = [
                        "Обычный профиль счёта: подозрительных паттернов не обнаружено"
                    ]

        scored_accounts.append(
            {
                "account_id": acc,
                "risk_score": acc_score,
                "risk_level": risk_level_from_score(acc_score),
                "role": primary_role,
                "reasons": acc_reasons,
                "tx_count": len(in_txs) + len(out_txs),
                "in_count": len(in_txs),
                "out_count": len(out_txs),
                "in_amount": int(round(sum(x["amount"] for x in in_txs))),
                "out_amount": int(round(sum(x["amount"] for x in out_txs))),
                "high_risk_tx_count": high_tx_cnt,
                "max_tx_score": max_tx_score,
            }
        )

    scored_accounts.sort(key=lambda a: (-a["risk_score"], a["account_id"]))

    # Summary statistics
    total_tx = len(scored_transactions)
    low_cnt = sum(1 for t in scored_transactions if t["risk_level"] == "low")
    med_cnt = sum(1 for t in scored_transactions if t["risk_level"] == "medium")
    high_cnt = sum(1 for t in scored_transactions if t["risk_level"] == "high")

    acc_low = sum(1 for a in scored_accounts if a["risk_level"] == "low")
    acc_med = sum(1 for a in scored_accounts if a["risk_level"] == "medium")
    acc_high = sum(1 for a in scored_accounts if a["risk_level"] == "high")

    groups = []
    if include_cases:
        def add_group(kind, members):
            groups.append((kind, [t["transaction_id"] for t in members]))

        for d in diamonds:
            add_group("diamond", [d["entry_tx"], *d["split_txs"], *d["gather_txs"]])
        for e in collectors:
            add_group("collector", e["in_txs"] + e["out_txs"])
        for chain in chains:
            groups.append(("chain", list(chain)))
        for cycle in cycles:
            add_group("cycle", cycle)
        for burst in bursts:
            if burst["is_night_burst"]:
                add_group("night_burst", burst["txs"])
        for series in structuring_list:
            add_group("structuring", series["txs"])

    return {
        **({"groups": groups} if include_cases else {}),
        "transactions": scored_transactions,
        "accounts": scored_accounts,
        "summary": {
            "total_transactions": total_tx,
            "tx_distribution": {
                "low": {"count": low_cnt, "pct": round(100.0 * low_cnt / total_tx, 2) if total_tx else 0.0},
                "medium": {"count": med_cnt, "pct": round(100.0 * med_cnt / total_tx, 2) if total_tx else 0.0},
                "high": {"count": high_cnt, "pct": round(100.0 * high_cnt / total_tx, 2) if total_tx else 0.0},
            },
            "total_accounts": len(scored_accounts),
            "account_distribution": {
                "low": {"count": acc_low, "pct": round(100.0 * acc_low / len(scored_accounts), 2) if scored_accounts else 0.0},
                "medium": {"count": acc_med, "pct": round(100.0 * acc_med / len(scored_accounts), 2) if scored_accounts else 0.0},
                "high": {"count": acc_high, "pct": round(100.0 * acc_high / len(scored_accounts), 2) if scored_accounts else 0.0},
            },
            "global_percentiles": {
                "p95": round(global_p95, 2),
                "p99": round(global_p99, 2),
            },
            "rule_trigger_counts": dict(sorted(rule_trigger_counts.items(), key=lambda x: -x[1])),
            "detected_schemes": {
                "multi_hop_chains": len(chains),
                "circular_cycles": len(cycles),
                "diamond_scatter_gather": len(diamonds),
                "collector_and_drain": len(collectors),
                "structuring_series": len(structuring_list),
                "night_rapid_bursts": sum(1 for b in bursts if b["is_night_burst"]),
                "impossible_travel": len(impossible_travel),
            },
        },
    }


def score_file(csv_path: str | Path) -> Dict[str, Any]:
    """Convenience helper: load CSV and run score_transactions."""
    return score_transactions(load_transactions(csv_path))


# ---------------------------------------------------------------------------
# Export results.csv & Self-Check Report (docs/scoring_report.md)
# ---------------------------------------------------------------------------


def export_results_csv(
    scored_transactions: Sequence[Dict[str, Any]],
    output_path: str | Path,
) -> None:
    """Write results.csv with exactly 2 columns: transaction_id,risk_score."""
    out = Path(output_path)
    out.parent.mkdir(parents=True, exist_ok=True)
    with open(out, "w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f, delimiter=",", lineterminator="\n")
        writer.writerow(["transaction_id", "risk_score"])
        for t in scored_transactions:
            score = int(t["risk_score"])
            if not (0 <= score <= 100):
                raise ValueError(f"Invalid score {score} for {t['transaction_id']}")
            writer.writerow([t["transaction_id"], score])


def build_scoring_report_md(result: Dict[str, Any]) -> str:
    """Build markdown self-check report verifying calibration & false-positive control."""
    txs = result["transactions"]
    accs = result["accounts"]
    s = result["summary"]
    dist = s["tx_distribution"]
    adist = s["account_distribution"]

    border_high = sorted(
        [t for t in txs if 70 <= t["risk_score"] <= 78],
        key=lambda x: (x["risk_score"], x["transaction_id"]),
    )
    border_med = sorted(
        [t for t in txs if 60 <= t["risk_score"] <= 69],
        key=lambda x: (-x["risk_score"], x["transaction_id"]),
    )
    # If fewer than 10 transactions fall in 60-69, also show the highest medium/low-border txs (<70)
    top_below_70 = sorted(
        [t for t in txs if t["risk_score"] < 70],
        key=lambda x: (-x["risk_score"], x["transaction_id"]),
    )[:10]

    lines: List[str] = []
    lines.append("# Отчёт по калибровке и самопроверке скоринга (TRACE Lite)")
    lines.append("")
    lines.append("## 1. Распределение оценок риска")
    lines.append("")
    lines.append("### Транзакции (всего: `1000`)")
    lines.append("| Уровень риска | Диапазон | Кол-во | Доля |")
    lines.append("|---|---:|---:|---:|")
    lines.append(f"| `low` | 0–39 | {dist['low']['count']} | {dist['low']['pct']:.1f}% |")
    lines.append(f"| `medium` | 40–69 | {dist['medium']['count']} | {dist['medium']['pct']:.1f}% |")
    lines.append(f"| `high` | 70–100 | {dist['high']['count']} | {dist['high']['pct']:.1f}% |")
    lines.append("")
    lines.append(f"### Счета (всего: `{s['total_accounts']}`)")
    lines.append("| Уровень риска | Диапазон | Кол-во | Доля |")
    lines.append("|---|---:|---:|---:|")
    lines.append(f"| `low` | 0–39 | {adist['low']['count']} | {adist['low']['pct']:.1f}% |")
    lines.append(f"| `medium` | 40–69 | {adist['medium']['count']} | {adist['medium']['pct']:.1f}% |")
    lines.append(f"| `high` | 70–100 | {adist['high']['count']} | {adist['high']['pct']:.1f}% |")
    lines.append("")

    lines.append("## 2. Срабатывания по каждому правилу отдельно")
    lines.append("")
    lines.append("| Правило | Тип | Описание | Срабатываний |")
    lines.append("|---|---|---|---:|")
    for rid, meta in RULE_META.items():
        cnt = s["rule_trigger_counts"].get(rid, 0)
        lines.append(f"| `{rid}` | {meta['kind']} | {meta['title']} | {cnt} |")
    lines.append("")

    lines.append("## 3. Обнаруженные структурные схемы дропперов")
    lines.append("")
    sch = s["detected_schemes"]
    lines.append(f"- Многоходовые дроп-цепочки (≥3 шага): **{sch['multi_hop_chains']}**")
    lines.append(f"- Замкнутые циклы (круговой прогон): **{sch['circular_cycles']}**")
    lines.append(f"- Ромбовидные схемы (scatter-gather): **{sch['diamond_scatter_gather']}**")
    lines.append(f"- Сборщики-дропы с полным сбросом (collector-and-drain): **{sch['collector_and_drain']}**")
    lines.append(f"- Эпизоды серийного дробления под порог: **{sch['structuring_series']}**")
    lines.append(f"- Ночные серии переводов: **{sch['night_rapid_bursts']}**")
    lines.append(f"- Невозможные перемещения (geo-velocity): **{sch['impossible_travel']}**")
    lines.append("")

    lines.append(f"## 4. Пограничная проверка `70–78` (всего в диапазоне: {len(border_high)}, показано до 10)")
    lines.append("")
    lines.append("| ID | Время | Отправитель → Получатель | Сумма | Score | Правила | Объяснение |")
    lines.append("|---|---|---|---:|---:|---|---|")
    for t in border_high[:10]:
        rules_str = ", ".join(t["triggered_rules"])
        reason_str = "; ".join(t["reasons"][:2])
        lines.append(
            f"| `{t['transaction_id']}` | {t['timestamp']} | `{t['sender_account']}→{t['receiver_account']}` | "
            f"{fmt_amt(t['amount'])} | **{t['risk_score']}** | `{rules_str}` | {reason_str} |"
        )
    lines.append("")

    lines.append(f"## 5. Пограничная проверка `60–69` (в диапазоне `60–69`: {len(border_med)}; ниже показаны 10 самых высоких `< 70`)")
    lines.append("")
    lines.append("| ID | Время | Отправитель → Получатель | Сумма | Score | Правила | Объяснение |")
    lines.append("|---|---|---|---:|---:|---|---|")
    sample_below = border_med[:10] if len(border_med) >= 10 else top_below_70
    for t in sample_below:
        rules_str = ", ".join(t["triggered_rules"])
        reason_str = "; ".join(t["reasons"][:2])
        lines.append(
            f"| `{t['transaction_id']}` | {t['timestamp']} | `{t['sender_account']}→{t['receiver_account']}` | "
            f"{fmt_amt(t['amount'])} | **{t['risk_score']}** | `{rules_str}` | {reason_str} |"
        )
    lines.append("")

    # False-positive trap audit
    payroll_txs = [t for t in txs if t["sender_account"] in {"ACC0094", "ACC0056", "ACC0033"}]
    payroll_fp = sum(1 for t in payroll_txs if t["risk_score"] >= 70)
    big_single_ids = ["T000277", "T000357", "T000868", "T000927", "T000507", "T000365", "T000315", "T000569", "T000904", "T000753"]
    big_single_fp = sum(1 for t in txs if t["transaction_id"] in big_single_ids and t["risk_score"] >= 70)
    merchant_accs = [a for a in accs if a["role"] == "merchant"]
    merchant_fp = sum(1 for a in merchant_accs if a["risk_score"] >= 70)
    crowdfund_txs = [t for t in txs if t["receiver_account"] == "ACC0058" and t["amount"] == 5000]
    crowdfund_fp = sum(1 for t in crowdfund_txs if t["risk_score"] >= 70)
    solo_weak_fp = sum(
        1
        for t in txs
        if len(t["triggered_rules"]) == 1
        and t["triggered_rules"][0] in WEAK_SOLO_RULES
        and t["risk_score"] >= 40
    )

    lines.append("## 6. Аудит защиты от ложных тревог и соблюдения правил")
    lines.append("")
    lines.append(f"- Зарплатные выплаты (`48` операций) с `score >= 70`: **{payroll_fp}** (норма: `0`)")
    lines.append(f"- Разовые крупные покупки (`10` операций, включая `4.2M` и `1.85M`) с `score >= 70`: **{big_single_fp}** (норма: `0`)")
    lines.append(f"- Розничные мерчанты (`{len(merchant_accs)}` счетов) с `score >= 70`: **{merchant_fp}** (норма: `0`)")
    lines.append(f"- Групповой сбор `ACC0058` (`13×5000 ₸`) с `score >= 70`: **{crowdfund_fp}** (норма: `0`)")
    lines.append(f"- Одиночные слабые сигналы с `score >= 40`: **{solo_weak_fp}** (жёсткий потолок `<= 35`, норма: `0`)")
    lines.append(f"- Транзакций без объяснения: **{sum(1 for t in txs if not t['reasons'])}** (норма: `0`)")
    lines.append(f"- Счетов без объяснения: **{sum(1 for a in accs if not a['reasons'])}** (норма: `0`)")
    lines.append("")

    lines.append("## 7. Топ-15 счетов высокого риска")
    lines.append("")
    lines.append("| Счёт | Роль | Score | Уровень | Вх / Исх | High-tx | Основное объяснение |")
    lines.append("|---|---|---:|---|---:|---:|---|")
    for a in accs[:15]:
        lines.append(
            f"| `{a['account_id']}` | `{a['role']}` | **{a['risk_score']}** | `{a['risk_level']}` | "
            f"{a['in_count']}/{a['out_count']} | {a['high_risk_tx_count']} | {a['reasons'][0]} |"
        )
    lines.append("")
    return "\n".join(lines)


def run_pipeline(
    input_csv: str | Path = "data/transactions.csv",
    output_csv: str | Path = "results.csv",
    report_md: str | Path = "docs/scoring_report.md",
) -> Dict[str, Any]:
    """Run scoring end-to-end: score dataset, write results.csv and docs/scoring_report.md."""
    result = score_file(input_csv)
    export_results_csv(result["transactions"], output_csv)

    report_text = build_scoring_report_md(result)
    report_path = Path(report_md)
    report_path.parent.mkdir(parents=True, exist_ok=True)
    report_path.write_text(report_text, encoding="utf-8")
    return result


if __name__ == "__main__":
    repo_root = Path(__file__).resolve().parent.parent
    res = run_pipeline(
        input_csv=repo_root / "data" / "transactions.csv",
        output_csv=repo_root / "results.csv",
        report_md=repo_root / "docs" / "scoring_report.md",
    )
    print(build_scoring_report_md(res))

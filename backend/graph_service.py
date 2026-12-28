"""Directed case timelines and two-ring account neighbourhoods."""

from collections import defaultdict
from datetime import datetime
from math import cos, sin, tau


def minutes(end, start):
    return round(
        (datetime.fromisoformat(end) - datetime.fromisoformat(start)).total_seconds()
        / 60,
        1,
    )


def ring(ids, radius, offset=0):
    coords = {}
    for i, key in enumerate(ids):
        angle = tau * ((i + offset) / len(ids) - 0.25)
        coords[key] = (0.5 + radius * cos(angle), 0.5 + radius * sin(angle))
    return coords


def positions(ids, layout, rows):
    if layout == "cycle":
        return ring(ids, 0.4)
    if layout == "collector":
        hub = rows[-1]["sender"]
        targets = list(dict.fromkeys(t["receiver"] for t in rows if t["sender"] == hub))
        sources = [a for a in ids if a != hub and a not in targets]
        # Split the fan across two sides so 11 sources fit without overlap.
        coords = {hub: (0.43, 0.5)}
        for j, a in enumerate(targets):
            coords[a] = (
                0.91,
                0.5 if len(targets) == 1 else 0.3 + 0.4 * j / (len(targets) - 1),
            )
        for group, y in ((sources[::2], 0.09), (sources[1::2], 0.91)):
            for j, a in enumerate(group):
                coords[a] = (0.09 + 0.82 * j / max(1, len(group) - 1), y)
        return coords
    levels = {}
    for t in rows:
        a, b = t["sender"], t["receiver"]
        levels[b] = max(levels.get(b, 0), levels.get(a, 0) + 1)
    layers = defaultdict(list)
    for a in ids:
        layers[levels.get(a, 0)].append(a)
    coords = {}
    for i, key in enumerate(sorted(layers)):
        group = layers[key]
        for j, a in enumerate(group):
            x = 0.09 + 0.82 * i / max(1, len(layers) - 1)
            y = 0.5 if len(group) == 1 else 0.09 + 0.82 * j / (len(group) - 1)
            coords[a] = (x, y)
    return coords


def nodes(accounts, coords, roles):
    return [
        dict(
            id=a,
            x=x,
            y=y,
            role=roles.get(a, accounts[a]["ui_role"]),
            **{
                k: accounts[a][k]
                for k in ("age_days", "short_history", "risk_score", "risk_level")
            },
        )
        for a, (x, y) in coords.items()
    ]


def group_edges(rows):
    groups = defaultdict(list)
    for t in sorted(rows, key=lambda r: r["ts"]):
        groups[t["sender"], t["receiver"]].append(t)
    edges = []
    for i, ((a, b), group) in enumerate(groups.items(), 1):
        peak = max(reversed(group), key=lambda t: t["risk_score"])
        edges.append(
            dict(
                id=f"G{i}",
                source=a,
                target=b,
                tx_ids=[t["id"] for t in group],
                count=len(group),
                amount=round(sum(t["amount"] for t in group), 2),
                ts=group[0]["ts"],
                step=None,
                delta_min=None,
                pass_pct=None,
                duration_min=minutes(group[-1]["ts"], group[0]["ts"]),
                **{k: peak[k] for k in ("channel", "risk_level", "risk_score")},
            )
        )
    return edges


def case_graph(case, rows, accounts):
    layout = case["type"]
    coords = positions(case["accounts"], layout, rows)
    edges, steps = [], []
    received = defaultdict(float)
    latest = {}
    for i, t in enumerate(rows, 1):
        a, b = t["sender"], t["receiver"]
        eid = f"E{i}"
        edges.append(
            dict(
                id=eid,
                source=a,
                target=b,
                tx_ids=[t["id"]],
                count=1,
                step=i,
                delta_min=minutes(t["ts"], latest[a]) if a in latest else None,
                pass_pct=round(100 * t["amount"] / received[a], 1)
                if received[a]
                else None,
                **{
                    k: t[k]
                    for k in ("amount", "ts", "channel", "risk_score", "risk_level")
                },
            )
        )
        steps.append(
            dict(
                step=i,
                edge_id=eid,
                caption=f"{a} → {b} · {t['amount']:,} ₸ · {t['ts'][11:16]} · {t['channel']}",
            )
        )
        latest[b] = t["ts"]
        received[b] += t["amount"]
    result = dict(
        kind="case",
        case_id=case["id"],
        focus=case["sink_accounts"][0],
        layout=layout,
        depth=1,
        nodes=nodes(accounts, coords, case["roles"]),
        edges=edges,
        steps=steps,
        hidden_nodes=0,
    )
    if layout == "structuring":
        result["step_edges"] = edges
        result["edges"] = group_edges(rows)
    return result


def build_case_graph(bundle, case_id):
    if case_id in bundle.get("graphs", {}):
        return bundle["graphs"][case_id]
    cases = {c["id"]: c for c in bundle["cases"]}
    case = cases[case_id]
    tx = {t["id"]: t for t in bundle["transactions"]}
    return case_graph(
        case, [tx[k] for k in case["tx_ids"]], {a["id"]: a for a in bundle["accounts"]}
    )


def build_account_graph(bundle, account_id, depth=1):
    if depth not in (1, 2):
        raise ValueError("Invalid depth")
    accounts = {a["id"]: a for a in bundle["accounts"]}
    if account_id not in accounts:
        raise KeyError(account_id)
    adj = defaultdict(lambda: defaultdict(float))
    for t in bundle["transactions"]:
        a, b = t["sender"], t["receiver"]
        if a != b:
            adj[a][b] += t["amount"]
            adj[b][a] += t["amount"]

    def top(volume):
        return sorted(
            volume, key=lambda a: (-accounts[a]["risk_score"], -volume[a], a)
        )[:20]

    direct = adj[account_id]
    first = top(direct)
    second = []
    hidden = len(direct) - len(first)
    if depth == 2:
        # A visible second-degree account must have a visible path to the focus.
        all_second = {
            b for a in direct for b in adj[a] if b != account_id and b not in direct
        }
        volume = defaultdict(float)
        for a in first:
            for b, amount in adj[a].items():
                if b in all_second:
                    volume[b] += amount
        second = top(volume)
        hidden += len(all_second) - len(second)
    coords = {
        account_id: (0.5, 0.5),
        **ring(first, 0.23 if second else 0.36),
        **ring(second, 0.41, 0.5),
    }
    rows = [
        t
        for t in bundle["transactions"]
        if t["sender"] in coords and t["receiver"] in coords
    ]
    return dict(
        kind="account",
        case_id=None,
        focus=account_id,
        layout="ego",
        depth=depth,
        nodes=nodes(accounts, coords, {}),
        edges=group_edges(rows),
        steps=[],
        hidden_nodes=hidden,
    )

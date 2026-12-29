import json
import os
import re

TEXT = {
    "ru": (
        "Черновик L1. Оценка риска {score} из 100.",
        "Количество операций — {n}, общая сумма — {amount} ₸.",
        "В операциях участвуют {count} счетов.",
        "В файле нет данных KYC, устройств, IP, назначения платежей и истории за пределами файла.",
        "Сверить назначение переводов с профилем клиента.",
        "Проверить последовательность переводов и связи между счетами.",
    ),
    "kz": (
        "L1 талдаушысына арналған жоба. Тәуекел бағасы 100 балдың {score} балы.",
        "Операциялар саны — {n}, жалпы сомасы — {amount} ₸.",
        "Операцияларға {count} шот қатысты.",
        "KYC, құрылғылар, IP, төлем мақсаты және файлдан тыс тарих туралы деректер жоқ.",
        "Аударым мақсатын клиент профилімен салыстыру.",
        "Аударымдардың ретін және шоттар арасындағы байланыстарды тексеру.",
    ),
    "en": (
        "L1 draft. Risk score of {score} out of 100.",
        "{n} transactions totalling {amount} ₸.",
        "{count} accounts involved.",
        "KYC, device data, IP addresses, payment purposes and history outside this file are unavailable.",
        "Compare payment purposes with the customer profile.",
        "Review transfer timing and links between accounts.",
    ),
}


# Only fixed scheme names and numbers may enter the prompt. Never include
# filenames, IDs, channels, city names or free-form reasons from the input.
SCENARIOS = {
    "diamond": (
        "Распределение и повторный сбор",
        "Бөлу және қайта жинау",
        "Split and reconvergence",
    ),
    "collector": (
        "Сбор средств и последующий перевод",
        "Қаражат жинау және аудару",
        "Collection and onward transfer",
    ),
    "chain": ("Цепочка переводов", "Аударымдар тізбегі", "Transfer chain"),
    "cycle": (
        "Возврат средств на исходный счёт",
        "Бастапқы шотқа қайтару",
        "Return to the starting account",
    ),
    "night_burst": (
        "Ночная серия переводов",
        "Түнгі аударымдар",
        "Overnight transfers",
    ),
    "structuring": (
        "Серия близких по сумме переводов",
        "Сомалары ұқсас аударымдар",
        "Repeated transfers of similar amounts",
    ),
}
FLOW = (
    "На входе {incoming} ₸. В конце маршрута {outgoing} ₸ ({pct}% от входа).",
    "Бастапқы сома {incoming} ₸. Соңғы сома {outgoing} ₸ ({pct}%).",
    "Entry amount {incoming} ₸. Final amount {outgoing} ₸ ({pct}% of entry).",
)
TIMING = (
    "Операций — {n}, счетов — {count}. Интервал от первой до последней операции — {duration} мин.",
    "{n} аударымға {count} шот қатысты. Бірінші және соңғы аударым арасы {duration} мин.",
    "{n} transfers across {count} accounts over {duration} min.",
)
ACCOUNT = (
    "Поступило {incoming} ₸, отправлено {outgoing} ₸. Операций с высоким риском — {high}.",
    "{incoming} ₸ түсті, {outgoing} ₸ жіберілді. Тәуекелі жоғары операция саны — {high}.",
    "Received {incoming} ₸ and sent {outgoing} ₸. High-risk transactions in this file — {high}.",
)


def generate(features, lang, key, gemini):
    import httpx

    prompt = (
        "Write a neutral L1 draft in "
        + dict(ru="Russian", kz="Kazakh", en="English")[lang]
        + ". Use only these aggregates. No allegations, identification or enforcement. "
        "Return JSON with summary (string), facts and next_steps (nonempty arrays of strings). "
        + json.dumps(features)
    )
    if gemini:
        model = os.getenv("AI_MODEL", "gemini-3.5-flash-lite")
        response = httpx.post(
            f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
            headers={"x-goog-api-key": key},
            timeout=6,
            json={
                "contents": [{"parts": [{"text": prompt}]}],
                "generationConfig": {"responseMimeType": "application/json"},
            },
        )
        response.raise_for_status()
        raw = response.json()["candidates"][0]["content"]["parts"][0]["text"]
    else:
        response = httpx.post(
            "https://api.openai.com/v1/chat/completions",
            headers={"Authorization": "Bearer " + key},
            timeout=6,
            json={
                "model": os.getenv("OPENAI_MODEL", "gpt-4o-mini"),
                "messages": [{"role": "user", "content": prompt}],
                "response_format": {"type": "json_object"},
            },
        )
        response.raise_for_status()
        raw = response.json()["choices"][0]["message"]["content"]
    data = json.loads(raw)
    if not isinstance(data, dict):
        raise ValueError
    result = {k: data[k] for k in ("summary", "facts", "next_steps")}
    for field in ("facts", "next_steps"):
        if not isinstance(result[field], list) or not result[field]:
            raise ValueError
    parts = [result["summary"], *result["facts"], *result["next_steps"]]
    if any(not isinstance(t, str) or not t.strip() for t in parts):
        raise ValueError
    body = " ".join(parts)
    if len(body) > 3000 or re.search(r"\b(?:ACC|TX|T)\d{3,}\b|https?://", body, re.I):
        raise ValueError
    if re.search(
        "мошенн|винов|преступ|блокир|fraudster|guilty|criminal|block|алаяқ|кінәлі|қылмыскер|бұғат",
        body,
        re.I,
    ):
        raise ValueError
    if not re.search(
        {"ru": "[а-я]", "kz": "[әғқңөұүһі]", "en": "[a-z]"}[lang], body, re.I
    ):
        raise ValueError
    if lang == "en" and re.search("[а-я]", body, re.I):
        raise ValueError
    return result


def explain(
    bundle, case_id=None, account=None, lang="ru", offline=False, case_rows=None
):
    idx = ("ru", "kz", "en").index(lang)
    if case_id:
        if case_rows is None:
            case = next(c for c in bundle["cases"] if c["id"] == case_id)
            ids = set(case["tx_ids"])
            rows = [t for t in bundle["transactions"] if t["id"] in ids]
        else:
            case, rows = case_rows
        score = case["score"]
        scope = case["type"]
        if scope not in SCENARIOS:
            raise ValueError("Unknown scenario")
    else:
        score = next(a["risk_score"] for a in bundle["accounts"] if a["id"] == account)
        rows = [
            t for t in bundle["transactions"] if account in (t["sender"], t["receiver"])
        ]
        scope = "A1"
    count = len({a for t in rows for a in (t["sender"], t["receiver"])})
    values = dict(
        n=len(rows),
        score=score,
        count=count,
        scope=scope,
        high=sum(t["risk_score"] >= 70 for t in rows),
    )
    if case_id:
        values["duration"] = case["duration_min"]
        if scope in ("structuring", "night_burst"):
            values["amount"] = case["total_out"]
        else:
            values.update(
                incoming=case["total_in"],
                outgoing=case["total_out"],
                pct=case["retention_pct"],
            )
    else:
        values.update(
            incoming=sum(t["amount"] for t in rows if t["receiver"] == account),
            outgoing=sum(t["amount"] for t in rows if t["sender"] == account),
        )
    features = [dict(key=k, value=str(v)) for k, v in values.items()]
    display = {
        k: (
            f"{v:,.2f}".rstrip("0").rstrip(".").replace(",", " ")
            if isinstance(v, (int, float))
            else v
        )
        for k, v in values.items()
    }
    summary, volume, participants, unknown, *steps = TEXT[lang]
    if case_id:
        summary = SCENARIOS[scope][idx] + ". " + summary
        facts = [TIMING[idx], volume if "amount" in values else FLOW[idx]]
    else:
        facts = [participants, ACCOUNT[idx]]
    draft = dict(
        summary=summary.format(**display),
        facts=[s.format(**display) for s in facts],
        next_steps=steps,
    )
    source = "template"
    gemini = os.getenv("GEMINI_API_KEY")
    key = gemini or os.getenv("OPENAI_API_KEY") or os.getenv("AI_API_KEY")
    if not offline and key and key != "your_api_key_here":
        import httpx

        try:
            draft = generate(
                features, lang, key, bool(gemini or not os.getenv("OPENAI_API_KEY"))
            )
            source = "llm"
        except (
            httpx.HTTPError,
            httpx.InvalidURL,
            ValueError,
            KeyError,
            IndexError,
            TypeError,
            RecursionError,
        ):
            pass
    draft["unknowns"] = [unknown]
    tx_refs = [t["id"] for t in sorted(rows, key=lambda r: -r.get("risk_score", 0))[:5]]
    if tx_refs:
        ref_label = {
            "ru": f"Операции для проверки: {', '.join(tx_refs)}.",
            "kz": f"Тексеруге арналған операциялар: {', '.join(tx_refs)}.",
            "en": f"Transactions to review: {', '.join(tx_refs)}.",
        }[lang]
        if ref_label not in draft["facts"]:
            draft["facts"].append(ref_label)
    return dict(source=source, draft=draft, sent_features=features)


def ask_case(bundle, case_id, question, lang="ru"):
    idx = ("ru", "kz", "en").index(lang)
    case = next(c for c in bundle["cases"] if c["id"] == case_id)
    ids = set(case.get("tx_ids") or [])
    rows = [t for t in bundle["transactions"] if t["id"] in ids]
    if not rows:
        accs = set(case.get("accounts") or [])
        rows = [
            t
            for t in bundle["transactions"]
            if t.get("case_id") == case_id
            or (t["sender"] in accs and t["receiver"] in accs)
        ]

    ordered_accs = list(case.get("accounts") or [])
    alias = {acc: f"A{i + 1}" for i, acc in enumerate(ordered_accs)}
    roles = case.get("roles") or {}
    role_summary = [
        f"{alias[acc]} ({roles.get(acc, 'neutral')})" for acc in ordered_accs
    ]
    steps_summary = []
    tx_alias = {}
    for idx_t, t in enumerate(sorted(rows, key=lambda r: r.get("ts", ""))[:12], 1):
        tx_key = f"TX{idx_t}"
        tx_alias[tx_key] = t["id"]
        s = alias.get(t["sender"], "A?")
        r = alias.get(t["receiver"], "A?")
        steps_summary.append(
            f"[{tx_key}] {s} -> {r}: {t['amount']} KZT via {t.get('channel', '?')} ({t.get('ts', '')})"
        )

    reverse_acc = {v: k for k, v in alias.items()}
    reverse_map = {**reverse_acc, **tx_alias}

    def _dealias(text_out: str) -> str:
        return re.sub(
            r"\b(?:A|TX)\d+\b",
            lambda m: reverse_map.get(m.group(0), m.group(0)),
            text_out,
        )

    context = dict(
        scheme=SCENARIOS.get(case.get("type"), (case.get("type", "unknown"),) * 3)[idx],
        risk_score=case.get("score", 0),
        n_tx=case.get("n_tx", len(rows)),
        duration_min=case.get("duration_min", 0),
        total_in=case.get("total_in", 0),
        total_out=case.get("total_out", 0),
        retention_pct=case.get("retention_pct", 0),
        channels=list(case.get("channels") or []),
        participants=role_summary,
        steps=steps_summary,
        unknowns=TEXT[lang][3],
    )

    clean_q = str(question or "").strip()[:500]
    gemini = os.getenv("GEMINI_API_KEY")
    key = gemini or os.getenv("OPENAI_API_KEY") or os.getenv("AI_API_KEY")

    if key and key != "your_api_key_here":
        import httpx

        lang_name = dict(ru="Russian", kz="Kazakh", en="English")[lang]
        prompt = (
            f"You are an L1 bank anti-fraud analyst assistant. Answer the analyst's question in {lang_name} "
            "concisely (2-4 sentences) using ONLY the anonymized case context below. "
            "Rules: never accuse anyone of crime/fraud, never recommend automatic blocking, never invent KYC/IP/device data. "
            "If the question asks about data not in the file (KYC, payment purpose, real names, external origin), state clearly that this data is unavailable in the CSV. "
            "If the question is off-topic or meaningless gibberish, politely say you can only answer questions about this case's transactions, roles, timing, and risk signals.\n\n"
            f"Case context: {json.dumps(context, ensure_ascii=False)}\n"
            f"Analyst question: {clean_q}"
        )
        try:
            if gemini or not os.getenv("OPENAI_API_KEY"):
                model = os.getenv("AI_MODEL", "gemini-3.5-flash-lite")
                response = httpx.post(
                    f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
                    headers={"x-goog-api-key": key},
                    timeout=10,
                    json={"contents": [{"parts": [{"text": prompt}]}]},
                )
                response.raise_for_status()
                answer = response.json()["candidates"][0]["content"]["parts"][0]["text"].strip()
            else:
                response = httpx.post(
                    "https://api.openai.com/v1/chat/completions",
                    headers={"Authorization": "Bearer " + key},
                    timeout=10,
                    json={
                        "model": os.getenv("OPENAI_MODEL", "gpt-4o-mini"),
                        "messages": [{"role": "user", "content": prompt}],
                    },
                )
                response.raise_for_status()
                answer = response.json()["choices"][0]["message"]["content"].strip()

            if answer and not re.search(
                "мошенн|винов|преступ|блокир|fraudster|guilty|criminal|алаяқ|кінәлі|қылмыскер|бұғат",
                answer,
                re.I,
            ):
                return dict(source="llm", answer=_dealias(answer))
        except (
            httpx.HTTPError,
            httpx.InvalidURL,
            ValueError,
            KeyError,
            IndexError,
            TypeError,
        ):
            pass

    q_low = clean_q.lower()
    if re.search(r"откуда|источник|начал|origin|source|where|қайдан|бастау", q_low):
        payers = [acc for acc in ordered_accs if roles.get(acc) == "victim"] or ordered_accs[:1]
        sinks = [acc for acc in ordered_accs if roles.get(acc) == "sink"]
        if lang == "en":
            ans = f"Within this CSV, the flow starts from {', '.join(payers)} ({case.get('total_in', 0):,.0f} ₸) and reaches {', '.join(sinks) or 'the final node'} ({case.get('total_out', 0):,.0f} ₸). The external source of funds before this file and KYC/payment purpose are not present in the export."
        elif lang == "kz":
            ans = f"Осы CSV ішінде ағын {', '.join(payers)} шотынан ({case.get('total_in', 0):,.0f} ₸) басталып, {', '.join(sinks) or 'соңғы шотқа'} ({case.get('total_out', 0):,.0f} ₸) жетеді. Файлдан тыс қаражат көзі мен төлем мақсаты деректерде жоқ."
        else:
            ans = f"В рамках этого CSV поток начинается со счёта {', '.join(payers)} ({case.get('total_in', 0):,.0f} ₸) и доходит до {', '.join(sinks) or 'конечного узла'} ({case.get('total_out', 0):,.0f} ₸). Происхождение средств до этого периода, KYC и назначение платежей в файле отсутствуют."
        return dict(source="template", answer=ans.replace(",", " "))

    if lang == "en":
        ans = "Live LLM is not connected yet (GEMINI_API_KEY is empty in .env). Add a free Google AI Studio key to answer arbitrary questions, or ask about roles, origin, amounts, ATM, or false-positive checks."
    elif lang == "kz":
        ans = "Тікелей LLM әлі қосылмаған (.env файлында GEMINI_API_KEY бос). Кез келген сұраққа жауап алу үшін Google AI Studio кілтін қосыңыз."
    else:
        ans = "Живой ИИ сейчас не подключён (в .env не задан GEMINI_API_KEY). Чтобы помощник свободно отвечал на любые вопросы по делу, добавьте бесплатный ключ Google AI Studio в .env и перезапустите бэкенд."
    return dict(source="template", answer=ans)

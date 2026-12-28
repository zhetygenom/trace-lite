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
        model = os.getenv("AI_MODEL", "gemini-2.5-flash")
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
    return dict(source=source, draft=draft, sent_features=features)

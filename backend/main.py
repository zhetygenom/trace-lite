import csv
import io
from datetime import datetime
from typing import Literal, Optional
from hashlib import sha256

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, UploadFile, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
from pydantic import BaseModel, Field, ConfigDict, ValidationError, field_validator

from .bundle import ROOT, DEMO, build_bundle
from .ai_explainer import explain, ask_case
from .graph_service import build_account_graph
from .scoring import score_transactions, load_transactions

load_dotenv(ROOT / ".env")
load_dotenv(ROOT / "backend/.env")
app = FastAPI(title="TRACE Lite")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)
demo_rows = load_transactions(DEMO)
datasets = {"demo": (demo_rows, build_bundle(demo_rows))}
LIMIT = 10 * 1024 * 1024


@app.exception_handler(HTTPException)
async def http_error(request: Request, exc: HTTPException):
    code = {404: "NOT_FOUND", 409: "DUPLICATE_ID"}.get(exc.status_code, "BAD_REQUEST")
    if (
        exc.status_code == 404
        and request.query_params.get("dataset_id", "demo") not in datasets
    ):
        code = "DATASET_NOT_FOUND"
    return JSONResponse(
        {
            "error": dict(
                code=code, message=exc.detail, missing=[], found=[], row_errors=[]
            )
        },
        status_code=exc.status_code,
    )


class Transaction(BaseModel):
    model_config = ConfigDict(
        str_strip_whitespace=True, str_min_length=1, populate_by_name=True
    )
    transaction_id: str
    timestamp: str
    sender_account: str
    receiver_account: str
    amount: float = Field(gt=0, le=1e18)
    channel: str
    city: str
    sender_account_age_days: int = Field(alias="sender_age_days", ge=0, le=10**7)

    @field_validator(
        "transaction_id", "sender_account", "receiver_account", "channel", "city"
    )
    @classmethod
    def plain_text(cls, value):
        if any(ord(char) < 32 for char in value):
            raise ValueError("Недопустимые управляющие символы")
        return value

    @field_validator("timestamp")
    @classmethod
    def parse_time(cls, value):
        if len(value) == 16:
            value += ":00"
        return datetime.strptime(
            value.replace("T", " "), "%Y-%m-%d %H:%M:%S"
        ).isoformat(" ")


class RequestDraft(BaseModel):
    dataset_id: str = "demo"
    case_id: Optional[str] = None
    account: Optional[str] = None
    lang: Literal["ru", "kz", "en"] = "ru"


class RequestAsk(BaseModel):
    dataset_id: str = "demo"
    case_id: str
    question: str = Field(min_length=1, max_length=500)
    lang: Literal["ru", "kz", "en"] = "ru"


def dataset(key):
    if key not in datasets:
        raise HTTPException(404, "Датасет не найден. Загрузите CSV повторно.")
    return datasets[key]


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.get("/api/demo")
def demo():
    return dataset("demo")[1]


@app.get("/api/cases")
def cases(dataset_id: str = "demo"):
    return dict(dataset_id=dataset_id, cases=dataset(dataset_id)[1]["cases"])


@app.post("/api/upload")
def upload(file: UploadFile):
    found, warnings, rows, seen = [], [], [], set()
    required = list(Transaction.model_fields)

    def error(code, message, status=400):
        return JSONResponse(
            {
                "error": dict(
                    code=code,
                    message=message,
                    found=found,
                    missing=[k for k in required if k not in found],
                    row_errors=warnings,
                )
            },
            status_code=status,
        )

    data = file.file.read(LIMIT + 1)
    if len(data) > LIMIT:
        return error("FILE_TOO_LARGE", "Лимит файла — 10 МБ", 413)
    if not data.strip():
        return error("EMPTY_FILE", "Файл пуст")
    try:
        text = data.decode("utf-8-sig").lstrip()
        header = text.partition("\n")[0]
        reader = csv.reader(
            io.StringIO(text, newline=""),
            delimiter=";" if header.count(";") > header.count(",") else ",",
            strict=True,
        )
        found = [v.strip().lower() for v in next(reader, [])]
        if not set(required).issubset(found) or len(set(found)) != len(found):
            return error(
                "MISSING_COLUMNS",
                "Проверьте наличие и уникальность обязательных колонок",
            )
        for values in reader:
            line = reader.line_num
            if len(values) != len(found):
                warnings.append(
                    dict(row=line, column="", message="Неверное число полей")
                )
                continue
            raw = dict(zip(found, values))
            try:
                row = Transaction.model_validate(
                    {k: raw[k] for k in required}
                ).model_dump()
            except ValidationError as exc:
                for issue in exc.errors():
                    warnings.append(
                        dict(
                            row=line,
                            column=issue["loc"][0],
                            message="Некорректное значение",
                        )
                    )
                continue
            tid = row["transaction_id"]
            if tid in seen:
                warnings.append(
                    dict(
                        row=line,
                        column="transaction_id",
                        message="Повтор идентификатора",
                    )
                )
                continue
            seen.add(tid)
            rows.append(row)
    except (UnicodeError, csv.Error):
        return error("INVALID_CSV", "Проверьте формат CSV и кодировку UTF-8")
    if not rows:
        return error("NO_VALID_ROWS", "Нет корректных операций")
    key = sha256(data).hexdigest()[:24]
    try:
        bundle = build_bundle(rows, key, file.filename, warnings)
    except (ValueError, OverflowError, RecursionError):
        return error("ANALYSIS_FAILED", "Проверьте суммы, даты и длину цепочек в файле")
    bundle["summary"]["skipped_rows"] = len({w["row"] for w in warnings})
    datasets[key] = rows, bundle
    return bundle


def target(key, case_id, account):
    bundle = dataset(key)[1]
    if bool(case_id) == bool(account):
        raise HTTPException(400, "Укажите один case_id или account")
    if case_id and case_id not in bundle["graphs"]:
        raise HTTPException(404, "Кейс не найден")
    if account and not any(a["id"] == account for a in bundle["accounts"]):
        raise HTTPException(404, "Счёт не найден")
    return bundle


@app.get("/api/graph")
def graph(
    dataset_id: str = "demo",
    case_id: str = None,
    account: str = None,
    depth: int = Query(1, ge=1, le=2),
):
    bundle = target(dataset_id, case_id, account)
    return (
        bundle["graphs"][case_id]
        if case_id
        else build_account_graph(bundle, account, depth)
    )


@app.post("/api/explain")
def draft(body: RequestDraft):
    bundle = target(body.dataset_id, body.case_id, body.account)
    return explain(bundle, body.case_id, body.account, body.lang)


@app.post("/api/ask")
def ask(body: RequestAsk):
    bundle = target(body.dataset_id, body.case_id, None)
    return ask_case(bundle, body.case_id, body.question, body.lang)


@app.get("/api/results.csv")
def results(dataset_id: str = "demo"):
    out = io.StringIO(newline="")
    writer = csv.writer(out)
    writer.writerow(["transaction_id", "risk_score"])
    writer.writerows(
        (t["id"], t["risk_score"]) for t in dataset(dataset_id)[1]["transactions"]
    )
    return Response(
        out.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=results.csv"},
    )


@app.post("/api/v1/events/transaction")
def event(body: Transaction, dataset_id: str = "demo"):
    rows, _ = dataset(dataset_id)
    if any(t["transaction_id"] == body.transaction_id for t in rows):
        raise HTTPException(409, "Идентификатор уже существует")
    # A live decision cannot depend on transfers that have not happened yet.
    current = body.model_dump()
    context = [t for t in rows if t["timestamp"] <= current["timestamp"]]
    result = score_transactions([*context, current])["transactions"][-1]
    return dict(
        context_size=len(context),
        risk_score=result["risk_score"],
        risk_level=result["risk_level"],
        reasons=result["reasons"],
        suggested_action="review" if result["risk_score"] >= 70 else "monitor",
    )

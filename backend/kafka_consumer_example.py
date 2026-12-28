"""
TRACE Lite — Pilot-Ready Kafka / Event Stream Consumer Example.

Demonstrates how a bank's real-time transaction topic (e.g. `bank.transactions.v1`)
connects directly to TRACE Lite's scoring endpoint `POST /api/v1/events/transaction`
without modifying the core scoring engine.

Usage (pilot environment):
    pip install confluent-kafka httpx
    KAFKA_BROKERS=localhost:9092 TRACE_API=http://127.0.0.1:8000 python3 backend/kafka_consumer_example.py
"""

import json
import os
import sys
import httpx

KAFKA_BROKERS = os.getenv("KAFKA_BROKERS", "localhost:9092")
KAFKA_TOPIC = os.getenv("KAFKA_TOPIC", "bank.transactions.v1")
TRACE_API = os.getenv("TRACE_API", "http://127.0.0.1:8000")


def score_event(event: dict) -> dict:
    resp = httpx.post(
        f"{TRACE_API}/api/v1/events/transaction",
        json=event,
        timeout=5.0,
    )
    resp.raise_for_status()
    return resp.json()


def run_consumer():
    try:
        from confluent_kafka import Consumer
    except ImportError:
        print(
            "confluent-kafka is not installed. In pilot mode install it via: pip install confluent-kafka",
            file=sys.stderr,
        )
        return

    consumer = Consumer(
        {
            "bootstrap.servers": KAFKA_BROKERS,
            "group.id": "trace-lite-l1-scorer",
            "auto.offset.reset": "latest",
        }
    )
    consumer.subscribe([KAFKA_TOPIC])
    print(f"[TRACE Lite] Listening to Kafka topic '{KAFKA_TOPIC}' -> {TRACE_API}")

    try:
        while True:
            msg = consumer.poll(1.0)
            if msg is None or msg.error():
                continue
            payload = json.loads(msg.value().decode("utf-8"))
            verdict = score_event(payload)
            if verdict.get("suggested_action") == "review":
                print(
                    f"[L1 REVIEW] {payload.get('transaction_id')} | "
                    f"score={verdict['risk_score']} | reasons={verdict['reasons'][:2]}"
                )
    finally:
        consumer.close()


if __name__ == "__main__":
    run_consumer()

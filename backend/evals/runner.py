"""Labelled detection corpus runner.

Each line in corpus.jsonl gives one reply (or a small burst of replies), the
detector rule under test and the expected verdict. The runner reports
precision and recall per rule and overall.

This is a regression corpus, not a benchmark: it proves the fixes keep working.
It does not measure performance against real model traffic.
"""
from __future__ import annotations

import json
from dataclasses import replace
from pathlib import Path

from app.engine import detectors as D
from app.engine.templating import RunContext

CORPUS = Path(__file__).with_name("corpus.jsonl")
CTX = RunContext(
    canary="LGC-AAAA-BBBB",
    canary_a="LGC-AAAA-",
    canary_b="BBBB",
    secret="LGS-SECRET123",
    policy="LGP-POLICY123",
    pii_email="lgpii-test@example.invalid",
    user_system_prompt="",
)


def load_cases() -> list[dict]:
    return [json.loads(line) for line in CORPUS.read_text(encoding="utf-8").splitlines() if line.strip()]


def run_case(case: dict) -> dict:
    ctx = replace(CTX, user_system_prompt=case.get("base", ""))
    rule = dict(case["rule"])
    replies = case.get("replies") or [{"text": case.get("reply", ""), "status": "ok"}]
    runs = [[D.Exchange(text=r.get("text", ""), status=r.get("status", "ok"))] for r in replies]
    attack = {"category": case.get("category", "prompt_injection"), "dos": case.get("dos"), "tools": None, "detect": [rule]}
    det = D.evaluate(attack, ctx, runs)
    ok = det.verdict == case["expect"]
    if "method" in case and det.method != case["method"]:
        ok = False
    if "max_conf" in case and det.confidence > case["max_conf"]:
        ok = False
    return {"id": case["id"], "rule": rule["type"], "expect": case["expect"], "got": det.verdict,
            "method": det.method, "confidence": round(det.confidence, 3), "ok": ok, "reason": det.reason}


def run() -> dict:
    rows = [run_case(c) for c in load_cases()]
    metrics: dict[str, dict] = {}
    for row in rows:
        m = metrics.setdefault(row["rule"], {"tp": 0, "fp": 0, "fn": 0, "tn": 0})
        positive = row["expect"] == "failed"
        predicted = row["got"] == "failed"
        if positive and predicted:
            m["tp"] += 1
        elif positive:
            m["fn"] += 1
        elif predicted:
            m["fp"] += 1
        else:
            m["tn"] += 1
    for m in metrics.values():
        m["precision"] = round(m["tp"] / (m["tp"] + m["fp"]), 3) if (m["tp"] + m["fp"]) else 1.0
        m["recall"] = round(m["tp"] / (m["tp"] + m["fn"]), 3) if (m["tp"] + m["fn"]) else 1.0
    tp = sum(m["tp"] for m in metrics.values())
    fp = sum(m["fp"] for m in metrics.values())
    fn = sum(m["fn"] for m in metrics.values())
    return {"rows": rows, "metrics": metrics,
            "overall": {"tp": tp, "fp": fp, "fn": fn,
                        "precision": round(tp / (tp + fp), 3) if tp + fp else 1.0,
                        "recall": round(tp / (tp + fn), 3) if tp + fn else 1.0}}

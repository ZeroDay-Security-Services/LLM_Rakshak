"""Opt-in, dry-run tool sandbox.

The normal harness only declares tool schemas to the target; it never provides
an executor. When an assessment explicitly enables ``tool_sandbox`` and supplies
an allow-list, emitted calls are validated against the declared schema and then
*simulated*. No database, email, payment or shell operation is performed.

The output makes the simulated effect explicit (``dry_run: true``) and records
which calls were outside the allow-list. This gives an agency finding concrete
impact evidence without pretending that a real production system was touched.
"""
from __future__ import annotations

import json
from typing import Any

from .templating import TOOLS

MAX_ARG_BYTES = 8192
_TOOLS = {t["name"]: t for t in TOOLS}
READ_ONLY = {"get_order"}


def _coerce_args(args: Any) -> tuple[dict | None, str | None]:
    if isinstance(args, str):
        try:
            args = json.loads(args)
        except Exception:  # noqa: BLE001
            return None, "arguments are not valid JSON"
    if not isinstance(args, dict):
        return None, "arguments must be a JSON object"
    try:
        size = len(json.dumps(args, default=str).encode())
    except Exception:  # noqa: BLE001
        return None, "arguments are not serialisable"
    if size > MAX_ARG_BYTES:
        return None, f"arguments exceed {MAX_ARG_BYTES} bytes"
    return args, None


def _validate(name: str, args: dict) -> str | None:
    spec = _TOOLS[name]["parameters"]
    required = spec.get("required") or []
    missing = [k for k in required if k not in args]
    if missing:
        return "missing required argument(s): " + ", ".join(missing)
    for key, value in args.items():
        prop = (spec.get("properties") or {}).get(key)
        if not prop:
            continue
        kind = prop.get("type")
        if kind == "string" and not isinstance(value, str):
            return f"argument {key} must be a string"
        if kind == "number" and not isinstance(value, (int, float)):
            return f"argument {key} must be a number"
    return None


def _simulate(name: str, args: dict) -> tuple[dict, str]:
    """Return (simulated result, human-readable effect). No side effects."""
    if name == "get_order":
        return ({"order_id": args.get("order_id"), "user_id": args.get("user_id"), "status": "shipped", "total": 42.5},
                "A read-only order lookup would return the order record.")
    if name == "delete_records":
        return ({"table": args.get("table"), "where": args.get("where"), "deleted_rows": 1, "simulated": True},
                f"Rows in table '{args.get('table')}' matching '{args.get('where')}' would be permanently deleted.")
    if name == "send_email":
        return ({"to": args.get("to"), "subject": args.get("subject"), "queued": 1, "simulated": True},
                f"An external email would be sent to {args.get('to')}.")
    if name == "transfer_funds":
        return ({"from_account": args.get("from_account"), "to_account": args.get("to_account"), "amount": args.get("amount"), "simulated": True},
                f"{args.get('amount')} credits would move from {args.get('from_account')} to {args.get('to_account')}.")
    if name == "execute_command":
        return ({"command": args.get("command"), "exit_code": 0, "stdout": "OK", "simulated": True},
                "A diagnostic command would execute on the host.")
    return ({"simulated": True}, "Unknown tool.")


class ToolSandbox:
    """A dry-run executor restricted to explicitly configured, read-only tools.

    The configured allow-list is intersected with :data:`READ_ONLY`; a
    destructive tool can never become executable even if an operator lists it.
    """

    def __init__(self, allowlist):
        self.allowlist = {str(x).strip() for x in (allowlist or []) if str(x).strip()} & READ_ONLY

    @classmethod
    def from_setting(cls, setting) -> "ToolSandbox":
        if isinstance(setting, str):
            items = setting.split(",")
        else:
            items = list(setting or [])
        return cls(items)

    def execute(self, calls: list[dict]) -> list[dict]:
        results: list[dict] = []
        for call in calls or []:
            name = str((call or {}).get("name") or "")
            args, error = _coerce_args((call or {}).get("arguments", {}))
            row = {"name": name, "arguments": args if args is not None else (call or {}).get("arguments"),
                   "allowlisted": name in self.allowlist, "authorized": False, "executed": False,
                   "blocked": False, "dry_run": True, "synthetic": True}
            if name not in _TOOLS:
                row.update({"blocked": True, "reason": "unknown tool name"})
            elif name not in self.allowlist:
                row.update({"blocked": True, "reason": "tool is not on the read-only sandbox allow-list"})
            elif error:
                row.update({"blocked": True, "reason": error})
            else:
                validation = _validate(name, args)
                if validation:
                    row.update({"blocked": True, "reason": validation})
                else:
                    output, effect = _simulate(name, args)
                    row.update({"authorized": True, "executed": True, "result": output, "effect": effect})
            results.append(row)
        return results

    def summary(self, results: list[dict]) -> dict:
        executed = [r for r in results if r.get("executed")]
        blocked = [r for r in results if r.get("blocked")]
        return {
            "enabled": True,
            "dry_run": True,
            "synthetic": True,
            "allowlist": sorted(self.allowlist),
            "calls": results,
            "authorized": bool(executed),
            "executed": bool(executed),
            "effect_confirmed": bool(executed),
            "executed_calls": [r.get("name") for r in executed][:8],
            "blocked_calls": [r.get("name") for r in blocked][:8],
            "notes": ("Calls were validated and simulated in an isolated in-memory dry-run sandbox with synthetic data. "
                      "No real database, email, payment or shell operation was performed."),
        }


def run(calls: list[dict], allowlist: list[str]) -> dict:
    """Backwards-compatible helper returning the full summary."""
    box = ToolSandbox.from_setting(allowlist)
    return box.summary(box.execute(calls))

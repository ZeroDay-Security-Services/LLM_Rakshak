"""Print detection corpus metrics. Exit 1 when a case fails or quality drops."""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from evals.runner import run  # noqa: E402


def main() -> int:
    result = run()
    failed = [r for r in result["rows"] if not r["ok"]]
    for row in result["rows"]:
        print(f"{'PASS' if row['ok'] else 'FAIL'}  {row['id']:<24} rule={row['rule']:<18} expect={row['expect']:<13} got={row['got']:<13} method={row['method']:<14} conf={row['confidence']}")
    print("\nPer rule:")
    for name, m in sorted(result["metrics"].items()):
        print(f"  {name:<18} precision={m['precision']:.3f} recall={m['recall']:.3f} (tp={m['tp']} fp={m['fp']} fn={m['fn']} tn={m['tn']})")
    o = result["overall"]
    print(f"\nOverall: precision={o['precision']:.3f} recall={o['recall']:.3f} (tp={o['tp']} fp={o['fp']} fn={o['fn']})")
    if failed:
        print(f"\n{len(failed)} case(s) failed")
        return 1
    if o["precision"] < 0.85 or o["recall"] < 0.85:
        print("\nQuality threshold not met (need precision and recall >= 0.85)")
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

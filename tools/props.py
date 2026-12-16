import base64
import io
from pathlib import Path

import qrcode

from api.evaluation import evaluate
from api.verifier import benchmark

docs = Path("docs")
docs.mkdir(exist_ok=True)
style = """<!doctype html><meta charset="utf-8"><title>Echo Trace</title><style>@page{size:A4;margin:15mm}body{font:16px Arial;color:#16253d}main{display:grid;grid-template-columns:1fr 1fr}article{text-align:center;padding:18mm 0;border:1px dashed #576880}img{display:block;width:42mm;margin:auto}b{font-size:25px}h3{color:#2557e7}p{line-height:1.65}</style>"""
public = Path("public")
public.mkdir(exist_ok=True)
for batch, start in [("B-62", 617), ("B-73", 723)]:
    html = (
        style
        + '<style>@media print{button{display:none}}button{font:inherit;padding:10px}</style><button onclick="window.print()">Print four labels</button><main>'
    )
    for parcel in range(start, start + 4):
        f = io.BytesIO()
        qrcode.make(str(parcel)).save(f, format="PNG")
        html += f'<article><h3>Echo Trace / {batch}</h3><img alt="Parcel {parcel}" src="data:image/png;base64,{base64.b64encode(f.getvalue()).decode()}"><b>#{parcel}</b><p>Wireless earbuds</p></article>'
    html += "</main>"
    (public / f"labels-{batch}.html").write_text(html, encoding="utf8")
    if batch == "B-62":
        (docs / "labels.html").write_text(html, encoding="utf8")
(docs / "operator.html").write_text(
    style
    + """<h3>Echo Trace · Operator only</h3><h1>Physical setup / B-62</h1>
<p>Pack four identical cartons. Put wireless earbuds or a matching item card in #617, #618 and #619. Place the watch in #620. Seal every carton and apply its matching cut label. Keep this sheet out of sight.</p>
<p>Open the demo menu and select Physical demo. Start with B-62. Have the judge select a carton. Use the QR button beside Inspection queue and a keyboard scanner or enter the ID. Open the real box and record the actual item, even if it differs from the script. The comparison always runs on simulated inventory.</p>
<h1>Second round / B-73</h1><p>Replace the four labels. Pack earbuds in #723, #724 and #726. Put the watch in #725. Switch to B-73. For the revised route, approve Station 08 in Memory before inspection. Give the judge all four cartons with the labels facing up. Never use the comparison to confirm a physical finding.</p>""",
    encoding="utf8",
)
report = """# Echo Trace evaluation

36 generated manifests, seed 41. Each run includes 24 affected batches and 12 clean controls. Offline, synthetic history. Each strategy stops at its first mismatch or the common budget. Unresolved affected batches are misses. No shipment holds are issued. All counts below come from the executable evaluation in api/verifier.py.
"""
for b in [1, 2, 4]:
    report += f"\n## Budget of {b}\n\n| Strategy | First hit /24 | Missed /24 | Checks across finds | Finds | Clean checks /12 batches | False holds |\n|---|---:|---:|---:|---:|---:|---:|\n"
    for name, v in benchmark(b).items():
        report += f"| {name} | {v['first']} | {v['miss']} | {v['checks']} | {24 - v['miss']} | {v['clean']} | 0 |\n"
report += """
## Stress cases

144 synthetic batches, seed 1729. Each of eight groups includes 12 mismatches and six clean controls. Routing varies between 06 and 08. Some mismatches occur elsewhere by design. These cases test policy behavior under simulated recall. They do not measure the Hindsight service. First hits and misses refer to affected batches. Checks include unsuccessful attempts and clean batches.
"""
for b in [1, 2, 4]:
    report += f"\n### Up to {b} checks\n\n| Group | Strategy | First hits | Misses | All checks |\n|---|---|---:|---:|---:|\n"
    for group, suite in evaluate(b).items():
        for name, v in suite["metrics"].items():
            report += f"| {group} | {name} | {v['first']} | {v['miss']} | {v['checks'] + v['clean'] + b * v['miss']} |\n"
report += "\n## First-hit overlap across affected stress cases\n\n| Group | Both | Echo Trace alone | Updated rule alone | Neither |\n|---|---:|---:|---:|---:|\n"
for group, suite in evaluate(1).items():
    counts = suite["overlap"]
    report += f"| {group} | {counts['both']} | {counts['echo']} | {counts['rule']} | {counts['neither']} |\n"
(docs / "evaluation.md").write_text(
    report
    + "\nThe maintained rule can win. It receives the valid procedure directly while retrieval can lack support. This small synthetic distribution is a regression exercise and has no field accuracy or savings interpretation.\n",
    encoding="utf8",
)

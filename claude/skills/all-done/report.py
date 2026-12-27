#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.10"
# dependencies = [
#     "pyyaml",
#     "markdown",
# ]
# ///
"""Build an all-done report: report.yaml, its screenshots and its clips into index.html beside them.

Usage:
    uv run report.py .all-done/<report>/report.yaml

The house style comes from the user-guide-video skill, which is installed beside this one, so there is one place to
change it.
"""

import sys
from html import escape
from pathlib import Path
from string import Template

import yaml

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "user-guide-video"))
try:
    from render import STYLESHEET, md
except ImportError:
    sys.exit("report: needs the user-guide-video skill installed beside this one")

NOTES = {
    "why": "Why this way",
    "unexpected": "Unexpected",
    "based_on": "Based on",
    "my_call": "My call",
    "spotted": "Spotted",
}

EXTRA_STYLES = """
.page, .page-head-inner { max-width: 1180px; }
.work { color: var(--brand-muted); }
figure { margin: var(--space-5) 0 var(--space-6); }
figure img, figure video { width: 100%; max-width: none; margin: 0; border: 1px solid var(--brand-rule); }
.part { font-weight: 400; color: var(--brand-muted); }
.compare { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-4); }
.compare h3 { margin: 0 0 var(--space-2); font-size: 1rem; }
.compare pre { margin: 0; max-width: none; font-size: 0.9rem; }
.changed { max-width: none; }
.changed td:first-child { font-weight: 700; color: var(--brand-ink); white-space: nowrap; }
.changed td p { margin: 0; }
.changed td:last-child { white-space: nowrap; }
figcaption { margin-top: var(--space-2); max-width: var(--measure); color: var(--brand-muted); }
.notes { max-width: 90ch; border-top: 1px solid var(--brand-rule); }
.notes > div { display: grid; grid-template-columns: 9rem 1fr; gap: var(--space-4); padding: var(--space-3) 0; border-bottom: 1px solid var(--brand-rule); }
.notes dt { margin: 0; }
.notes dd { padding: 0; margin: 0; }
.notes dd p:last-child { margin: 0; }
.notes .spotted dt { color: var(--brand-arrow); }
.diagram { overflow-x: auto; }
.diagram svg { display: block; width: 100%; min-width: 900px; height: auto; font-family: var(--font-body); }
.diagram text { font-size: 16px; fill: var(--brand-ink); }
.diagram .detail { font-size: 14px; fill: var(--brand-muted); }
.diagram rect { fill: #fff; stroke: var(--brand-blue-40); stroke-width: 1.5; }
.diagram .changed rect { stroke: var(--brand-blue); stroke-width: 3; }
.diagram .new rect { fill: var(--brand-blue); stroke: var(--brand-blue); }
.diagram .new text, .diagram .new .detail { fill: #fff; }
.diagram path { fill: none; stroke: var(--brand-blue-60); stroke-width: 2; marker-end: url(#arrow); }
.diagram marker path { fill: var(--brand-blue-60); stroke: none; marker-end: none; }
@media (max-width: 900px) { .compare { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 640px) { .notes > div { grid-template-columns: 1fr; gap: var(--space-1); } }
"""

PAGE = Template("""<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>$title</title>
<style>$css</style>
</head>
<body>
<header class="page-head"><div class="page-head-inner"><h1 class="page-heading">$title</h1></div></header>
<div class="page">
<main class="page-body">
<p class="work">$work</p>
$sections
</main>
</div>
</body>
</html>
""")


def check_exists(folder: Path, name: str) -> str:
    if not (folder / name).is_file():
        sys.exit(f"report: {name} is in report.yaml but not in {folder}")
    return escape(name, quote=True)


def figure(step: dict, folder: Path) -> str:
    if not {"image", "video", "compare"} & step.keys():
        return ""
    caption = step.get("caption")
    if not caption:
        sys.exit(f"report: the picture for {step['heading']!r} needs a caption")
    if "compare" in step:
        columns = [
            f'<div><h3>{label}</h3><pre tabindex="0"><code>{escape(step["compare"][key].rstrip())}</code></pre></div>'
            for key, label in (("before", "Before"), ("after", "After"))
        ]
        media = f'<div class="compare">{"".join(columns)}</div>'
    elif "video" in step:
        media = f'<video controls preload="metadata" src="{check_exists(folder, step["video"])}"></video>'
    else:
        src = check_exists(folder, step["image"])
        media = f'<a href="{src}"><img src="{src}" alt="{escape(caption, quote=True)}"></a>'
    return f"<figure>{media}<figcaption>{escape(caption)}</figcaption></figure>"


def notes(step: dict) -> str:
    rows = []
    for note in step.get("notes", []):
        for kind, text in note.items():
            if kind not in NOTES:
                sys.exit(f"report: {kind!r} is not a kind of note; use one of {', '.join(NOTES)}")
            rows.append(f'<div class="{kind}"><dt>{NOTES[kind]}</dt><dd>{md(text)}</dd></div>')
    return f'<dl class="notes">{"".join(rows)}</dl>' if rows else ""


def what_changed(report: dict) -> str:
    """The table of parts that changed. Every part needs a step, so that nothing is only mentioned in passing."""
    steps = {}
    for number, step in enumerate(report["walkthrough"], start=1):
        steps.setdefault(step.get("part"), []).append(number)

    parts = [row["part"] for row in report["changed"]]
    if unshown := [part for part in parts if part not in steps]:
        sys.exit(f"report: nothing in the walkthrough shows {', '.join(unshown)}; add a step, or move it to also_changed")
    if unlisted := [str(part) for part in steps if part not in parts]:
        sys.exit(f"report: the walkthrough has steps for {', '.join(unlisted)}, which 'changed' doesn't list")

    rows = "".join(
        f'<tr><td>{escape(row["part"])}</td><td>{md(row["what"])}</td>'
        f'<td>{", ".join(f"""<a href="#step-{n}">{n}</a>""" for n in steps[row["part"]])}</td></tr>'
        for row in report["changed"]
    )
    return (
        '<h2>What changed</h2><table class="changed"><thead><tr><th scope="col">Part</th><th scope="col">Change</th>'
        f'<th scope="col">Steps</th></tr></thead><tbody>{rows}</tbody></table>{md(report.get("also_changed", ""))}'
    )


def build(report: dict, folder: Path) -> str:
    missing = [key for key in ("title", "work", "agreed", "changed", "walkthrough", "tests", "not_checked", "written_from") if not report.get(key)]
    if missing:
        sys.exit(f"report: report.yaml has no {', '.join(missing)}")

    sections = [f'<h2>What we agreed</h2>{md(report["agreed"])}', what_changed(report)]
    if report.get("do_first"):
        sections.append(f'<h2>Before you try it</h2>{md(report["do_first"])}')
    for number, step in enumerate(report["walkthrough"], start=1):
        sections.append(
            f'<h2 id="step-{number}"><span class="step-number">{number}</span>'
            f'<span class="part">{escape(step["part"])}:</span> {escape(step["heading"])}</h2>'
            f'{md(step.get("body", ""))}{figure(step, folder)}{notes(step)}'
        )
    if report.get("diagram"):
        check_exists(folder, report["diagram"])
        svg = (folder / report["diagram"]).read_text(encoding="utf-8")
        sections.append(f'<h2>How it fits together</h2>{md(report.get("diagram_text", ""))}<div class="diagram">{svg}</div>')
    sections.append(f'<h2>What the tests cover</h2>{md(report["tests"])}')
    sections.append(f'<h2>What has not been checked</h2>{md(report["not_checked"])}')
    sections.append(f'<h2>What this was written from</h2>{md(report["written_from"])}')

    return PAGE.substitute(
        title=escape(report["title"]), work=escape(report["work"]), css=STYLESHEET + EXTRA_STYLES, sections="\n".join(sections)
    )


def main() -> None:
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    source = Path(sys.argv[1])
    try:
        report = yaml.safe_load(source.read_text(encoding="utf-8"))
    except (OSError, yaml.YAMLError) as error:
        sys.exit(f"report: cannot read {source}: {error}")
    output = source.parent / "index.html"
    output.write_text(build(report, source.parent), encoding="utf-8")
    print(f"wrote {output.resolve()}")


if __name__ == "__main__":
    main()

# ux-agent

Ask your coding agent to *use* your web app the way a person would, then hand you the evidence:

> *"Record me a video of that broken dialog — on mobile, like the user reported."*
>
> *"Make a user guide for adding a new user to a team."*
>
> *"Honestly, how hard is it to move a job from one team to another? Try it and tell me where it hurts."*
>
> *"All done? Show me what you did."*

ux-agent is a set of Claude Code skills and a sub-agent built on
[playwright-cli](https://github.com/microsoft/playwright-cli). Four modes,
one theme: the agent drives the real app in a real browser, and what you get
back is something a human can actually use. A video, a documented
walkthrough, or a first-person usability report.

## What's in the box

**`record-bug-video`** — reproduces a flow under the conditions the developer
describes (viewport, browser, logged-in role, app state) and records it raw.
No staging, no overlays — the mess is the point. Pairs the video with the
console and network evidence a video can't show. "Couldn't reproduce" is a
reported finding, not a failure.

**`user-guide-video`** — produces end-user documentation: short, human-paced
video clips (one per step, typed at human speed, with highlight rings on the
control that matters), stitched together by prose in a `doc.yaml`, rendered
to a preview HTML page. A replay script ships alongside each guide, so when
the UI changes you re-run it and the videos re-film themselves.

**`ux-journey`** (plus the `ux-journey-probe` agent) — task-driven UX
discovery. A context-free sub-agent is given only a URL, a login, and a task
in the words a manager would use. It attempts the task cold, keeping a
step-by-step journey log (expectation, action, result, written down
*before* each click resolves), with screenshots at every "...now what?" moment.
The session then compiles that log into a journey report: a first-person
account of friction, wrong turns, and dead ends, with a stats footer
("4 clicks became 18 across 7 pages"). The probe is tool-restricted and
hook-guarded so it can't peek at your codebase: its ignorance is the
instrument.

`ux-journey` also has a **screen-reader mode**: the same probe attempts the
same task, but can only *hear* the app, through a virtual screen reader it
drives one step at a time (next item, jump to heading, follow link). A normal
visual probe runs the task alongside it, so the report can say "same answer:
about 5 actions by eye, 115 steps by ear". It's for apps that already pass
the accessibility checks and want to know whether they are actually pleasant
to use without sight. It needs a local clone of
[a11y-agent](https://github.com/ohnotnow/a11y-agent) for the reader.

The judgement stays with you. The probe reports experience; whether a rough
edge is a bug or a deliberate trade-off is a decision for the developer with
the code and the context in front of them.

**`all-done`**: when your agent has just finished a feature, it walks you
through it the way a new colleague would. You get an HTML report in the app's
`.all-done/` folder (which ignores itself in git): what you agreed, a table of
every part that changed, then a step for each. Back-end steps show the code
before and after; screens get clips and ringed screenshots. Beside each one is
why it was done that way, what was unexpected and what the agent decided
without asking. It ends with a small diagram if the wiring changed, what the
tests do and don't cover, and what the report was written from. That is always
the diff, plus the conversation, or the session log if the conversation has been
summarised. So it works for earlier sessions too, while their logs last. It films your running app, whatever that is written in, and asks before
it saves anything there. For PHP Laravel apps it can use a throwaway SQLite
copy instead.

## Show me

The `examples/` directory holds real output from the first runs of each
skill, against a Laravel/Livewire app:

- [`examples/user-guides/create-a-new-user/`](examples/user-guides/create-a-new-user/) —
  a five-step guide with clips: open `preview.html` and you're watching it.
- [`examples/user-guides/silencing-a-job/`](examples/user-guides/silencing-a-job/) —
  the first guide ever produced; three steps, one of which found a real
  data-loss bug while being filmed.
- [`examples/all-done/unscannable-machines/`](examples/all-done/unscannable-machines/):
  a finished feature with database, import, screen and MCP changes, written up
  from its session log two days later. Open `index.html`. Along the way it
  found an error message that read badly, which every test had passed. The app
  is an unfinished work in progress, so take it as an example of the report
  and not of a scanner to rely on.
- [`examples/ux-journeys/team-cronjob/`](examples/ux-journeys/team-cronjob/) —
  a journey report (`report.html`) where the cold probe hit a genuinely
  confusing dead end, worked out the unwritten rule gating it, and reported
  the whole experience, including the near-miss where a hastier user would
  have created a duplicate team.
- [`examples/ux-journeys/nas-screen-reader/`](examples/ux-journeys/nas-screen-reader/):
  the raw journey logs from a screen-reader-mode pair. Same task, same
  answer; the visual probe had it on the first screen, the screen-reader
  probe had to walk a page with no headings line by line.

## Install

You'll need [Claude Code](https://claude.com/claude-code),
`@playwright/cli` (`npm install -g @playwright/cli`), `ffmpeg`, and
[uv](https://docs.astral.sh/uv/) (the user-guide and all-done page builders
are single-file uv-run Python scripts). `all-done` also uses `jq`, and needs PHP
with SQLite on your machine if you want the throwaway copy of a Laravel app.

```bash
git clone git@github.com:ohnotnow/ux-agent.git
cd ux-agent
./install.sh                        # global: ~/.claude/
./install.sh ~/code/some-project    # or per-project: <path>/.claude/
```

That's the whole install — the script just copies `claude/skills/*` and
`claude/agents/*` into place, and it's safe to re-run after a `git pull`.
The skills don't reference the clone, so nothing else to wire up.

## A word about house conventions

These skills encode *our* habits: Laravel + Livewire apps, Lando local dev
(`*.lndo.site`, self-signed certs), a seeded `admin2x`/`secret` login in
every app, Laravel Debugbar to hide or ignore. The mechanics are
stack-agnostic; the conventions are not. Read the skills through and swap in
your own before adopting. Each one keeps its conventions in a clearly
marked section. That includes the look of the rendered user guides: the
house stylesheet sits in one marked block at the top of
`claude/skills/user-guide-video/render.py`, ready to be swapped for your
own brand. `all-done` reports use the same one.

## Not using Claude Code?

The skills are plain markdown: point your harness at `claude/skills/`
(via `AGENTS.md` or whatever your tool reads) and you have most of the
value. The `ux-journey-probe` agent's isolation and its no-peeking guard
hook are Claude Code-specific; if your harness supports restricted
sub-agents, the probe's markdown tells you exactly what to recreate.

## Safety filters

AI providers run classifiers over what their models are asked to do, and an
agent that drives a browser, injects scripts into pages and writes down what
it expected at every step can look like something it isn't. In October 2026
Anthropic's filter stopped some `ux-journey` probe runs part-way with a
`reasoning_extraction` error. Rewording the probe's instructions away from
"think aloud" language stopped that in our tests (12 of 12 runs completed),
and a long Claude Code session that had already tripped the filter several
times kept tripping it, so if runs keep stopping, start a fresh session.
That's a snapshot, not a guarantee: classifiers change, and other providers
and models have their own, which may well be stricter. Your mileage may
vary.

## Status

Early days, shared as-is. The `preview.html` files in the examples are
genuine output from the render CLI
(`claude/skills/user-guide-video/render.py`). Expect the odd rename while
things settle.

## You might also be interested in

- [a11y-agent](https://github.com/ohnotnow/a11y-agent) — the same idea pointed
  at accessibility: a deterministic CLI (axe scan, keyboard tab-order walk,
  screen-reader transcript) your agent can run against any local page, plus a
  ready-made skill and background checker agent. The audit you were never
  going to get round to by hand.
- [agentic-stuff](https://github.com/ohnotnow/agentic-stuff) — the wider
  collection of Claude Code skills and agents these tools grew up alongside
  (Laravel/Livewire-leaning), including a quality-gate review stack that can
  call on both of these as part of a post-feature check.

## Licence

[MIT](LICENSE).

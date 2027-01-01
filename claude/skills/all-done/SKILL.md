---
name: all-done
description: Show a developer the work you have just finished, the way a new team member would walk a colleague through it - an HTML report in .all-done/ with what was agreed, every part that changed (database, imports and jobs as much as screens), before and after code, clips and ringed screenshots, why it was done this way, what was unexpected, and what the tests do and don't cover. Use when a feature or refactor is finished and the user says "all done?", "show me what you did", "walk me through it", "write it up for review", or asks for an all-done report, including for an earlier session ("run all-done for yesterday's session"). Offer it yourself after a big piece of work, with or without UI changes.
allowed-tools: Bash(playwright-cli:*) Bash(ffmpeg:*) Bash(ffprobe:*)
---

# All done

The reader is a developer who knows this codebase well, agreed this work with
you an hour or more ago, and has been busy with other projects since. The
details have gone. They trust you, but you are new here: you don't know every
convention, or that another of their apps already has a feature like this one.

So show them the work and let them react. You can't list the conventions you
broke, because you don't know them. They will spot a wrong button at once if
they can see it, and "why is that like that?" is easy to ask when the reason
is on the page beside it.

This works for the session you are in, or for an earlier one: see "If it was an
earlier session" below.

The work should already be finished, with its tests passing. This is not a
code review; if one is wanted, do it first.

Load the `playwright-cli` skill, and `playwright-cli-quirks` if it is installed.

## What gets made

```
.all-done/
├── .gitignore                       # contains *, so the folder ignores itself
└── 2026-12-26-team-management/
    ├── index.html                   # the report, built by report.py
    ├── report.yaml                  # its words: edit this, not the HTML
    ├── capture.js                   # retakes the pictures
    ├── diagram.svg                  # if the wiring changed
    └── 01-button.png, 02-add.mp4 ...
```

If `.all-done/.gitignore` isn't there, create it with `*` as its only line. Leave
the project's own `.gitignore` alone.

## 1. Read what happened

Work from the record, not from memory. A tidy reason made up afterwards is worse
than none.

**Always read the whole diff**, including files you don't remember changing. The
list of changed files isn't enough. The diff is where you find what nobody
mentioned, such as a default you set, or what happens in a case that never came
up in the conversation.

**Read the whole session log if your context has been summarised, or if another
session did the work.** If you still have the full conversation, you don't need
it. The log on disk is complete:

```bash
ls -t ~/.claude/projects/"$(pwd | sed 's/[^A-Za-z0-9]/-/g')"/*.jsonl | head -5

jq -r 'select((.type == "user" or .type == "assistant") and (.isMeta | not) and (.isSidechain | not))
  | .type as $who | .message.content
  | if type == "string" then . else map(if .type == "text" then .text
      elif .type == "tool_result" and .is_error then "[error] " + (.content | tostring | .[0:300])
      else empty end) | join("\n") end
  | select(length > 0) | "## \($who)\n\(.)\n"' <session>.jsonl
```

The newest file is usually this session. The developer may have others open,
so check that it starts with the right conversation. If the work was planned in
an earlier session, read that too.

Look for:

- what they asked for, in their own words, and what changed along the way
- choices you made that they never saw or agreed to
- errors, failed tests and dead ends that changed the approach
- what you copied from elsewhere in the app, or that you found nothing to copy

Your private reasoning is mostly not in the log. **If neither the log nor the
conversation gives the reason for a choice, write "I didn't record a reason".**
That tells the reader to ask.

### If it was an earlier session

They may ask a day or a week later, from a session that knows nothing about the
work. List this project's recent sessions, with their start and end times (UTC)
and how each began:

```bash
for log in $(ls -t ~/.claude/projects/"$(pwd | sed 's/[^A-Za-z0-9]/-/g')"/*.jsonl | head -10); do
  jq -rs --arg log "$log" '[.[] | .timestamp // empty] as $times
    | [.[] | select(.type == "user" and (.isMeta | not)) | .message.content
       | if type == "string" then . else map(select(.type == "text").text) | join(" ") end
       | select(length > 0)] as $said
    | "\($log)\n  \($times[0]) to \($times[-1])\n  \($said[0] // "" | gsub("\\s+"; " ") | .[0:150])"' "$log"
done
```

- Pick by the day or topic they gave. If more than one could fit, or the opening
  line doesn't settle it, look at the commits made
  during each, then ask in one line: "The one from yesterday afternoon, about
  team management?"
- The changes are the commits made during that session, plus whatever of its work
  is still uncommitted: `git log --since=<start> --until=<end>`. A commit may
  have come a little after the end. Check that the files match the log.
- If those files have changed since (`git log <commit>..HEAD -- <files>`), the
  pictures will show the app as it is now. Say in the report what changed
  afterwards.
- Another Claude did the work, so its reasons are only what the log says. Don't
  change its code: use `spotted` notes.
- If there is no log, say so and stop. Old ones are deleted after about a month,
  and each project's are kept separately. A report made from the diff alone
  would have to guess at the reasons.

### List the parts before you film anything

Sort every changed file into a few parts, such as Database, Import, Jobs, API,
Machine page. Each part gets a row in the report's "What changed" table and at
least one step of its own. `report.py` refuses to build if a part has no step.
Small supporting changes (docs, factories, a policy method) go in
`also_changed`.

Do this first because pictures of screens are easy to make and take over the
report. A changed import, job or migration can matter more than any screen, and
the reader can't find it by clicking around. Judge a part by what could go wrong
if it is misunderstood, not by how many lines changed or how well it films. If
a back-end change is only mentioned in a note under a screenshot, it needs its
own step.

**Start `report.yaml` now**, before filming: `agreed`, `changed`, and the notes for
each part while the reasons are fresh. Looking at pictures uses up a lot of your
context. If it is summarised before you write, the reasons are the first thing
lost. Add the headings, pictures and captions once you have filmed. Step 4 has
the format.

If nothing on screen changed, skip steps 2 and 3.

## 2. Get the app in front of you

Use the developer's running app if you can, whatever it is written in. It is
already up, with the data they have been working with. Find out for yourself:

- **Is it up?** Get its address from the project's own tools and docs, and open
  it.
- **Is its database up to date with the code?** You may have edited a migration
  since it was last built. Compare the columns, or the migration status, with
  what the code expects. Only read.

Filming a form that saves will write to their database, and it may hold data
they set up by hand. Some projects tell you never to write to it. So ask one
question before you film, unless they have already answered it in this session.
If they are away, or have said they are going, don't wait: use the temporary
copy below if the app can run on one, as it leaves their database alone.

| What you found | Ask |
| --- | --- |
| Up, and up to date | "OK if I add a test record or two while filming, and remove them after?" |
| Up, but the database is out of date | "Do you want to rebuild it, or shall I film on a temporary copy?" Name the project's own rebuild command, and say that it wipes the data |
| Not running | "Could you start it, or shall I?" |

- Only edit or delete records you made yourself, and take them away afterwards.
- Never rebuild or wipe their database without a yes to exactly that.
- If the change touches no screens that save, you only need to look, so there is
  nothing to ask.
- Don't film anything that would send real email or call an outside service.
- Use the project's own commands to start, build, seed and test. Don't assume
  Laravel, PHP or SQLite.

### A temporary copy

Use one if they would rather you left their database alone, it is out of date
and they don't want to rebuild it, or they aren't there to ask.

**If the app can be told which database and port to use**, by an option, a
setting or an environment variable, run a second copy of it that way. A Go
program with `--db` and `--port` needs nothing more:

- Build it from the finished code, and keep the build and its database in
  `.all-done/.scratch-app/`. Use a free port, such as 8979.
- Look for anything else it would share with their copy, such as a cache, a
  queue, uploaded files or a config file, and point those elsewhere too.
- Turn off anything that calls an outside service.
- Fill it with made-up data, through the app's own seeder, importer or API where
  you can. Add records in the order they would really have happened.
- Filming changes the data, so stop it and keep a copy of the database before
  the first take.

**For a PHP Laravel app**, this skill's folder has a runner. It serves the app
from a throwaway SQLite database. It needs PHP on the machine, and migrations
that run on SQLite (they do if the tests use it):

```bash
php <skill>/scratch-app.php <app> setup              # migrate, then TestDataSeeder; can take a minute or two
php -S 127.0.0.1:8979 -t <app>/public <skill>/scratch-app.php     # in the background
php <skill>/scratch-app.php <app> artisan <command>  # if the feature needs more data
cp <app>/.all-done/.scratch-app/database.sqlite <app>/.all-done/.scratch-app/start.sqlite   # once the data is ready
```

Filming changes the data, so copy `start.sqlite` back over `database.sqlite`
before each retake. It is much quicker than running `setup` again.

Everything it writes goes in `.all-done/.scratch-app/`. It replaces every
database, cache, queue, mail and disk setting in memory. It does **not** stop
the app calling outside services over HTTP. If the built assets are older than
the last change to the views, build them first.

The runner can't run anything else, including Laravel for Rust. If an app can't
be pointed at another database either, the choice is their running app or nothing
that saves: film up to the Save button, and say in the report which tests cover
the rest.

If only their running app has the right data for one picture, you can take that
one there. Look only, and say so in the caption.

## 3. Film it

Copy `capture.js` from this skill's folder into the report's folder, set the two
constants and write the steps. Keep its helpers as they are. Run both commands
from the scratch folder: the script's paths are relative to where the browser
was opened, and the browser's leftovers land there too.

```bash
mkdir -p <app>/.all-done/.scratch-app && cd <app>/.all-done/.scratch-app
playwright-cli -s=all-done open --config=<skill>/cli.config.json --idle-timeout=1800000 <address of the app>
playwright-cli -s=all-done run-code --filename=../<report>/capture.js
```

Include:

- **every screen that is new or looks different**, even if it seems too small to
  mention
- **the dull ones**: the empty list, the validation errors, the delete
  confirmation. Conventions get broken there too
- a **clip** where something moves or saves, 5 to 15 seconds each, and a
  **screenshot** everywhere else
- one ring per picture, on the thing the reader should look at. In a tightly
  packed list, leave its label empty and let the caption explain, as the label
  would cover the next row

Convert each clip, then `trash` the webm. `-ss 0.6` cuts the start, which can
still show the ring from the screenshot before it. Nothing happens in a clip's
first 0.9 seconds, so nothing is lost:

```bash
ffmpeg -ss 0.6 -i 02-add.webm -c:v libx264 -pix_fmt yuv420p -crf 23 -movflags +faststart 02-add.mp4
```

**Look at every picture**, and at frames from every clip
(`ffmpeg -i 02-add.mp4 -vf fps=1/2,scale=640:-1,tile=3x3 -frames:v 1 sheet.png`).
Is the label covering something? Did the save really happen?

This is often the first time anyone has clicked through the feature, so look at
it as a user would and read the words on the screen, error messages above all:
"The address not-an-address field must be a valid email address" passes every
test. If you find a mistake of yours, fix it, run the tests and film it again. If
fixing it needs a decision, or the work is already committed, leave it and use a
`spotted` note.

## 4. Write the report

```yaml
title: Team management
work: Branch feature/teams, not committed. All 212 tests pass.
agreed: |
  What they asked for, quoting them where it helps, and anything that changed
  along the way. This is what brings it back to them.
changed:
  - part: Database
    what: One or two sentences on what is different. Say if an existing migration was edited.
  - part: Teams page
    what: A form to add a team.
also_changed: The factory, the seeder and the README.   # optional
do_first: |                  # optional: rebuild the database, set a new config value
  What they have to do before trying it, and what doing it will wipe.
walkthrough:
  - part: Database           # the same name as in the table
    heading: a team can have a lead
    body: What it does and what depends on it, with the class names.
    compare:
      before: |
        $table->string('name');
      after: |
        $table->string('name');
        $table->foreignId('lead_id')->nullable();
    caption: The create_teams_table migration.
  - part: Teams page
    heading: adding a team
    body: One or two sentences. Markdown is fine.
    video: 02-add.mp4        # or image: 01-button.png
    caption: Adding a team, from the button to its page.
    notes:
      - why: The reason, beside the thing it explains.
      - unexpected: What turned out differently, and what you did about it.
      - based_on: The existing screen or class you followed, or that you found none.
      - my_call: Something you decided that they haven't seen.
      - spotted: Something that isn't right and isn't fixed.
diagram: diagram.svg         # optional
diagram_text: What to notice in it.
tests: |
  What is covered, naming the test files.
not_checked: |
  What no test or picture shows.
written_from: |
  What you read: the whole diff or part of it, and the session log or the conversation itself.
```

Then `uv run <skill>/report.py <report>/report.yaml`.

- Only claim what a picture, a test or the code shows. Run the tests again
  before you write how many pass.
- In the YAML, put quotes round any text that has a colon and a space in it, or
  starts with a backtick.
- Most steps need one or two notes. A step with nothing to explain needs none.
- Put the steps in the order the data moves: usually the database, then what
  fills it, then the screens in the order someone would use them.
- The picture for a back-end step is `compare`: the few lines that matter,
  before and after, shortened if need be (say so in the caption). A sample of
  the data going in and coming out works too. Lines up to about 50 characters
  fit side by side; longer ones scroll.
- For a back-end step, say what now happens that didn't before, what depends on
  it, and what would break it.
- A heading says what the change means for people, not how it is built: "no two
  people can share a username", not "usernames are unique, and can be empty".
- `written_from` tells the reader how far to trust the reasons. If you skipped
  something, say so there.
- Plain words and short sentences. No praise for the work.
- No secrets, real people's names or real hostnames, in the words or the
  pictures. They may send this to somebody.
- Don't put questions in the report. Ask them in your message.

### The diagram

Include one only if the change added or moved a connection between parts. Show
the affected area and nothing else, using real class names, in at most about
nine boxes. It is a plain SVG that takes its colours from the report. Mark each
box's group `new` or `changed`, or leave the class off if it hasn't changed:

```svg
<svg viewBox="0 0 1120 300" role="img" aria-label="What the diagram says, in a sentence or two">
  <defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z"/></marker></defs>
  <g class="new"><rect x="10" y="10" width="110" height="34" rx="4"/><text x="65" y="32" text-anchor="middle">New</text></g>
  <g class="changed"><rect x="135" y="10" width="110" height="34" rx="4"/><text x="190" y="32" text-anchor="middle">Changed</text></g>
  <g class="new"><rect x="10" y="150" width="270" height="76" rx="4"/><text x="28" y="182">TeamForm</text><text class="detail" x="28" y="206">adds and edits a team</text></g>
  <g class="changed"><rect x="430" y="150" width="270" height="76" rx="4"/><text x="448" y="182">Team</text><text class="detail" x="448" y="206">now has a lead</text></g>
  <path d="M280 188 H426"/><text class="detail" x="300" y="176">saves</text>
</svg>
```

## 5. Look at it, then hand it over

Open the finished page in the browser and look at all of it, diagram included.
(playwright-cli refuses `file://` addresses, so serve the folder with
`python3 -m http.server 8981 --bind 127.0.0.1`.)

Then clear up:

- close the browser (`playwright-cli -s=all-done close`) and check that nothing is
  left: `ps -axo pid,command | grep -E "cliDaemon|playwright_"`
- remove any records you added to their database, and check they have gone
- stop the servers you started, and nothing else
- `trash` the `.scratch-app` folder

Your message is short: the full path to `index.html`, anything marked `spotted`,
anything they need to do, and the one question you most need answered. Offer to
open the report. Don't repeat what is in it.

If they want to share it, they can zip the folder. Keep local paths out of every
file in it. If it is going somewhere public, check it again first: a report for
a colleague can say things about real systems that the public shouldn't read.

## House conventions

- The seeded login is `admin2x` / `secret`. In PHP Laravel apps it comes from
  `TestDataSeeder`.
- The page's look comes from the `user-guide-video` skill's `render.py`, which has to
  be installed beside this one.

# Terminal Guru

A step-by-step Linux terminal course, built as a static site for GitHub Pages.

Ten modules, 48 lessons, a searchable cheatsheet and progress saved in the browser.
No framework, no backend, no build step required for publishing: `index.html` plus
`assets/` is the whole site.

## What's inside

| Module | Topic |
|---|---|
| 01 | Get your bearings — terminal vs shell, filesystem, navigation, man pages |
| 02 | Files, folders and text — reading, editing, copying, globs, links |
| 03 | Finding anything — find, PATH, grep, pipes, xargs |
| 04 | Text is data — cut/sort/uniq, sed, awk, jq, redirection |
| 05 | Users and permissions — mode bits, chmod, sudo, setgid, ACLs |
| 06 | Processes and services — ps, signals, jobs, systemd, journalctl |
| 07 | Shell superpowers — variables, PATH and dotfiles, aliases, history, exit codes |
| 08 | Write real scripts — arguments, tests, loops, traps, a backup script |
| 09 | Network and remote — ip, curl, ssh, rsync, tmux |
| 10 | Everyday ops and data — apt, disks, archives, cron, git, sqlite3 |

Each lesson has a goal, explained commands with copy buttons, and a "try it" block
with exercises. Finishing a lesson marks it complete locally.

## Run it locally

```sh
bun install
bun run dev
```

Open the URL Vite prints (http://127.0.0.1:5173). Any static file server works too:
`python3 -m http.server 5173`.

## Publish on GitHub Pages

1. Create a repository and push this folder to it:

   ```sh
   git init
   git add .
   git commit -m "Terminal Guru: Linux terminal course"
   git branch -M main
   git remote add origin git@github.com:YOURNAME/terminal-guru.git
   git push -u origin main
   ```

2. In the repository, open **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**.
4. Select branch **main** and folder **/ (root)**, then **Save**.
5. Wait a minute; the site appears at `https://YOURNAME.github.io/terminal-guru/`.

All links, scripts and styles use relative paths, so the site works under a project
subpath like `/terminal-guru/` and on a custom domain without changes. Navigation is
hash-based (`#/m/text/awk`), so no server-side rewrites are needed.

`package.json`, `vite.config.js` and `deploy.json` are development conveniences only;
Pages serves the files directly and ignores them. (`bun run build` produces a `dist/`
copy if you ever want one.)

## Editing content

Curriculum lives in plain JavaScript under `assets/js/data/`:

- `foundations.js` — modules 01–02
- `text.js` — modules 03–04
- `systems.js` — modules 05–06
- `power.js` — modules 07–08
- `remote.js` — modules 09–10
- `cheatsheet.js` — the cheatsheet page

A lesson is an object with `id`, `title`, `short`, `minutes`, `goal` and `body`. The
body uses a small Markdown subset:

- `## Heading`, `### Heading`
- paragraphs, `- bullets`, `1. numbered lists`
- `**bold**`, `*italic*`, `[[inline code]]`
- `~~~sh` fenced code blocks (commands prefixed with `$ ` get a prompt and a copy button)
- `|` tables
- `:::try`, `:::warn`, `:::note` callouts, closed with `:::`

Adding a lesson updates the module counts, sidebar, progress totals and search index
automatically; nothing else needs editing.

## Licence

Content is yours to reuse. Commands are standard GNU/Linux (examples target
Debian/Ubuntu, with notes where other distributions differ).

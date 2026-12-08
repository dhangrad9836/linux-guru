export const modules = [
  /* ------------------------------------------------------------------ */
  {
    id: "shellpower",
    title: "Shell superpowers",
    blurb:
      "Variables, PATH, aliases, functions, history and exit codes — the parts that turn typing into automation.",
    lessons: [
      {
        id: "variables-quoting",
        short: "Variables",
        title: "Variables, expansion and quoting rules",
        minutes: 8,
        goal: "Store values, expand them safely, and know the difference between a shell variable and an environment variable.",
        body: `~~~sh
$ name=world            # no spaces around =
$ echo "hello $name"
hello world
$ greeting="hello $name"
$ echo "$greeting"
hello world
~~~

[[name = world]] with spaces is not an assignment — the shell tries to run a program called [[name]] with arguments [[=]] and [[world]]. That error message confuses everyone once.

## Shell variables vs environment variables

A plain variable belongs to your shell. [[export]] copies it into the **environment**, which child processes inherit.

~~~sh
$ secret=local          # only this shell knows
$ bash -c 'echo $secret'    # prints nothing
$ export SHARED=yes
$ bash -c 'echo $SHARED'    # prints yes
$ env | sort | head      # every exported variable, sorted
$ printenv HOME
~~~

When you start [[python]] or [[node]], it sees only exported variables. That is why [[export DATABASE_URL=...]] works for an app and [[DATABASE_URL=...]] alone does not — unless you prefix the command, as in [[DATABASE_URL=postgres://x ./app]], which exports it for that one process only.

## Braces and quoting

~~~sh
$ file=report
$ echo "$file.txt"        # looks for a variable called file.txt — empty!
$ echo "\${file}.txt"      # report.txt
$ echo '$file'            # $file, literally
$ echo "$file"            # report
~~~

Use braces whenever a variable runs into more text. Use double quotes nearly everywhere else: they keep spaces together and still expand variables. Single quotes keep everything literal. Unquoted variables get split on spaces and glob-expanded.

:::warn
This is the most common bug in shell scripts:

~~~sh
$ dir="my folder"
$ rm $dir           # tries to delete "my" and "folder"
$ rm "$dir"         # deletes "my folder" — what you meant
~~~

Always quote variable expansions: [["$var"]], [["$1"]], [["$@"]]. The only exceptions are places where word splitting is the point (loops over a list you built deliberately).
:::

## Arrays (bash and zsh)

~~~sh
$ servers=(web1 web2 web3)
$ echo "\${servers[1]}"        # web2 — arrays start at 0
$ echo "\${servers[@]}"        # all elements
$ echo "\${#servers[@]}"       # 3 elements
$ for s in "\${servers[@]}"; do echo "checking $s"; done
~~~

Bash has no nested arrays and no associative arrays in old versions; for anything more than a list of strings, that is your cue to write Python.

[[set -u]] makes expanding an undefined variable an error instead of a silent empty string — put it at the top of every script.

:::try
1. Set a variable, echo it in double quotes, single quotes and unquoted. Explain each result.
2. Export a variable, then read it from [[bash -c 'echo $VAR']].
3. Create the [[secret]] example above and confirm a subshell cannot see it.
4. Build an array of three hostnames and loop over it.
:::`,
      },
      {
        id: "path-env",
        short: "PATH and dotfiles",
        title: "PATH, dotfiles and the environment",
        minutes: 8,
        goal: "Fix \u201ccommand not found\u201d permanently, and know which file to edit for it to stick.",
        body: `[[PATH]] is a colon-separated list of directories the shell searches for commands.

~~~sh
$ echo $PATH
/usr/local/bin:/usr/bin:/bin
$ export PATH="$HOME/.local/bin:$PATH"    # add yours FIRST
$ export PATH="$PATH:$HOME/bin"           # or append it last
$ hash -r                                 # forget cached paths
$ which -a mytool
~~~

Order is priority. Prepending [[~/.local/bin]] means your version of a tool wins over the system one; appending means it is a fallback. Never set [[PATH="$HOME/bin"]] from scratch — you lose every system command, including [[ls]].

## Which file do I edit?

Bash reads different startup files depending on how it starts:

| file | when |
|---|---|
| [[~/.bashrc]] | interactive non-login shells — every new terminal, tmux panes |
| [[~/.profile]] | login shells (desktop login, some SSH setups) |
| [[~/.bash_profile]] | login shells, **and replaces [[~/.profile]]** if it exists |
| [[/etc/environment]] | system-wide, simple [[VAR=value]] lines |
| [[/etc/profile.d/*.sh]] | system-wide for login shells |

Practical rule: put aliases, functions and PATH exports in [[~/.bashrc]], then make login shells read it:

~~~sh
$ cat ~/.bash_profile
[ -f ~/.bashrc ] && . ~/.bashrc
~~~

Reload without logging out:

~~~sh
$ source ~/.bashrc      # or: . ~/.bashrc
~~~

[[source]] runs the file **in the current shell**, so its variables and functions persist. Running [[bash ~/.bashrc]] would only modify a throwaway subshell — a classic "I edited it and nothing happened".

## Debug the environment

~~~sh
$ env | sort
$ printenv PATH
$ echo $SHELL          # your login shell, not necessarily the one running
$ env -i bash --norc   # a completely clean shell, for testing
~~~

If a command works in your terminal but not from cron, systemd or a Dockerfile, it is almost always PATH: cron has a minimal PATH and does not read your dotfiles. Use absolute paths in automation.

:::try
1. Print PATH one entry per line with [[tr ':' '\\n']].
2. Add a directory to PATH in [[~/.bashrc]], create a script in it, and run it by name after [[source]].
3. Check whether you have [[~/.bash_profile]], and what your login shell reads.
4. Compare [[echo $PATH]] with [[env -i bash --norc -c 'echo $PATH']].
:::`,
      },
      {
        id: "aliases-functions",
        short: "Aliases and functions",
        title: "Aliases and functions: build your own commands",
        minutes: 7,
        goal: "Stop retyping the same long command, and know when a function is the only option.",
        body: `An **alias** is a text substitution for the first word of a command.

~~~sh
$ alias ll='ls -lah'
$ alias gs='git status'
$ ll
$ type ll                 # ll is aliased to 'ls -lah'
$ unalias ll
$ \\ls                     # bypass the alias for one invocation
~~~

Aliases only expand in interactive shells, only at the start of a command, and cannot take arguments in any useful way. Persistent aliases go in [[~/.bashrc]]:

~~~sh
alias ll='ls -lah'
alias ..='cd ..'
alias ...='cd ../..'
alias ports='ss -tulpn'
alias rm='rm -i'          # only if you want the prompt
~~~

## Functions take arguments

A function is a small command with parameters, and unlike an alias it can use them.

~~~sh
mkcd() {
  mkdir -p "$1" && cd "$1" || return 1
}

glog() {
  git log --oneline --graph --decorate -n "\${1:-15}"
}

port() {
  ss -lptn "sport = :$1"
}
~~~

Run [[mkcd new-project]] and you are inside it. [[$1]] is the first argument; [["\${1:-15}"]] means "the first argument, or 15 if it is missing". Inside a function, [[$@]] is the function's arguments, not the script's.

[[declare -f mkcd]] prints the definition, [[unset -f mkcd]] removes it. Put functions in [[~/.bashrc]] just like aliases.

## Bypassing and inspecting

~~~sh
$ type -a ll              # alias, function and binary, in order
$ command ls              # skip functions and aliases
$ \\grep foo file          # skip the alias only
~~~

Bypassing matters when you alias [[rm]] to something interactive and then write a script that needs the real [[rm]]: scripts do not expand aliases at all, so the script is safe — but your fingers are not when you paste a one-liner into a shell.

:::warn
Do not shadow a command with an alias that changes its meaning in scripts you run by hand. [[alias rm='rm -i']] makes [[rm -rf build/]] prompt on some systems and not others, and [[alias cd]] breaks path assumptions. Prefer distinct names.
:::

:::try
1. Add [[ll]], [[..]] and [[ports]] to [[~/.bashrc]], source it, and test each.
2. Write a [[mkcd]] function and use it.
3. Write a [[port]] function that takes a port number and shows the process on it.
4. Run [[type -a]] on your aliases and on [[ls]].
:::`,
      },
      {
        id: "history-shortcuts",
        short: "History and keys",
        title: "History and keyboard shortcuts worth muscle memory",
        minutes: 7,
        goal: "Recall and edit previous commands without retyping, and move around the line at speed.",
        body: `Your shell has been recording everything. Use it.

~~~sh
$ history                 # the whole list
$ history 20              # last 20
$ history | grep ssh      # find that tunnel from yesterday
$ !!                      # run the previous command again
$ sudo !!                 # rerun it with sudo — the classic save
$ !$                      # last argument of the previous command
$ !123                    # command number 123 from history
$ !git                    # most recent command starting with "git"
$ fc                      # open the last command in $EDITOR
~~~

[[Ctrl+R]] is the real tool: incremental reverse search. Type a fragment, press [[Ctrl+R]] again to cycle older matches, [[Enter]] to run, [[Ctrl+A]] or arrow keys to edit it first. This replaces 90% of retyping.

[[$?]] and history share a theme: the shell remembers. So does [[Alt+.]], which pastes the last argument of the previous command — [[mkdir foo]] then [[cd]] [[Alt+.]] gives you [[foo]].

## Line editing keys

~~~text
Ctrl+A   start of line          Ctrl+E   end of line
Ctrl+U   delete to start        Ctrl+K   delete to end
Ctrl+W   delete previous word   Alt+D    delete next word
Ctrl+Y   paste what you cut     Ctrl+L   clear screen
Ctrl+C   cancel the line        Ctrl+D   end input / close shell
Alt+B/F  move back / forward one word
~~~

[[Ctrl+U]] then retyping is faster than holding backspace. [[Ctrl+W]] removes the last path component, which is perfect when you notice a typo three directories deep.

## Control what is stored

~~~sh
$ HISTCONTROL=ignoreboth     # skip duplicates and commands starting with a space
$ HISTSIZE=10000
$ HISTFILESIZE=20000
$ history -c                 # clear this session
$ history -w                 # write the session to ~/.bash_history
~~~

[[HISTCONTROL=ignoreboth]] plus a leading space is how you run something you do not want recorded — a token in a URL, a test password. Understand that this is hygiene, not security: other logs still exist.

:::note
[[set -o vi]] switches line editing to vi bindings ([[Esc]] then [[k]] for history), [[set -o emacs]] is the default. Pick one and learn it; fighting the wrong one costs years of small confusion.
:::

:::try
1. Run three different commands, then use [[!!]], [[sudo !!]] and [[!$]].
2. Use [[Ctrl+R]] to find a command you ran earlier, edit it, and run it.
3. Practise [[Ctrl+U]], [[Ctrl+W]], [[Ctrl+A]], [[Ctrl+E]] on a long fake command without pressing Enter.
4. Add HISTCONTROL to your [[.bashrc]] and test that a leading space keeps a command out of history.
:::`,
      },
      {
        id: "exit-codes",
        short: "Exit codes",
        title: "Exit codes, &&, ||: commands that know if they worked",
        minutes: 7,
        goal: "Branch on success and failure instead of reading output, and understand why set -e is subtle.",
        body: `Every process returns a number to its parent: 0 for success, 1–255 for failure. The shell stores it in [[$?]].

~~~sh
$ ls /etc > /dev/null; echo $?
0
$ ls /nope 2>/dev/null; echo $?
2
$ false; echo $?
1
~~~

That number is the entire interface scripts need. Do not parse output text when a status exists.

## Chaining

~~~sh
$ make && ./run-tests          # run tests only if the build worked
$ ./run-tests || echo "tests failed, not deploying"
$ mkdir -p out && cd out && touch log
$ cmd1; cmd2                   # always run both
$ ! grep -q TODO notes.md && echo "clean"   # negate a status
~~~

[[&&]] is "and then" (run next only on success), [[||]] is "or else" (run next only on failure). They evaluate left to right with short-circuiting, exactly like in C.

## Branching

~~~sh
if grep -q "ERROR" app.log; then
  echo "errors found"
else
  echo "clean"
fi

if ! command -v jq >/dev/null; then
  echo "jq is missing" >&2
  exit 1
fi
~~~

[[command -v jq >/dev/null]] — silence the output, branch on the exit code. This dependency check belongs at the top of every script.

## Pipelines and pipefail

By default [[$?]] after a pipeline is the **last** command's status, so a failing producer is invisible:

~~~sh
$ false | true; echo $?        # 0 — misleading
$ set -o pipefail
$ false | true; echo $?        # 1
~~~

[[set -e]] exits the script on the first failing command, which sounds obvious but has edge cases: commands in an [[if]] test, or after [[&&]]/[[||]], are intentionally exempt so you can handle failure. That is why [[set -e]] is safe to use but is not a substitute for checking things you care about.

:::warn
[[set -e]] does not protect against failure inside a command substitution used in an assignment on old bash versions, and does not fire inside pipelines without [[pipefail]]. The robust header is all three:

~~~sh
#!/usr/bin/env bash
set -euo pipefail
~~~
:::

:::try
1. Run a failing command and print [[$?]], then a successful one.
2. Chain a build-like command with [[&&]] so the second only runs on success.
3. Show the pipeline difference: with and without [[set -o pipefail]].
4. Write an [[if]] that checks for [[jq]] and prints a helpful message to stderr if missing.
:::`,
      },
    ],
  },

  /* ------------------------------------------------------------------ */
  {
    id: "scripting",
    title: "Write real scripts",
    blurb:
      "From a shebang to a backup script with arguments, checks, traps and logging — code you would trust in a job.",
    lessons: [
      {
        id: "first-script",
        short: "Your first script",
        title: "Anatomy of a script you can trust",
        minutes: 8,
        goal: "Write a script with a shebang, safe defaults, output you can read, and a way to check it works.",
        body: `~~~sh
#!/usr/bin/env bash
# hello.sh — print a greeting and the current directory
set -euo pipefail

who="\${1:-world}"
printf 'hello, %s\\nyou are in %s\\n' "$who" "$PWD"
~~~

~~~sh
$ chmod +x hello.sh
$ ./hello.sh ada
hello, ada
you are in /home/you/lab
~~~

## Line by line

- **[[#!/usr/bin/env bash]]** (the shebang) tells the kernel which interpreter runs the file. Use [[env bash]] so it finds bash on PATH instead of hard-coding [[/bin/bash]], which is not bash on Debian-derived systems — that is [[dash]].
- **[[set -euo pipefail]]** is the safety belt. [[-e]] exit on error, [[-u]] error on undefined variables (catches typos), [[-o pipefail]] make a pipeline fail if any stage fails. Almost every production bug in a shell script is one of these three in disguise.
- **[[printf]]** over [[echo]]: [[echo]] mangles backslashes and leading dashes depending on the shell. [[printf 'hello, %s\\n' "$who"]] behaves the same everywhere.
- **Quotes**: [[$who]] is quoted, always.

## Run it the way production will

~~~sh
$ bash hello.sh          # works even without +x; ignores the shebang
$ ./hello.sh             # uses the shebang, needs +x
$ bash -n hello.sh       # syntax check, no execution
$ bash -x hello.sh ada   # trace every command as it runs
~~~

[[bash -x]] prints each expanded command with a [[+]] prefix. It is the fastest way to find where a script goes off the rails, and [[PS4]] can add line numbers if you need more.

## Shellcheck

~~~sh
$ sudo apt install shellcheck
$ shellcheck hello.sh
~~~

[[shellcheck]] catches unquoted variables, useless [[cat]], wrong [[[ ]]] syntax, globbing bugs and dozens of other traps. Run it on every script before you commit. It is the closest thing this language has to a compiler.

:::note
Prefer Python for anything with structured data, dates, HTTP requests or more than about 100 lines of logic. Shell is glue: it excels at starting processes and moving files, and fights you everywhere else.
:::

:::try
1. Write [[hello.sh]], make it executable, run it with and without an argument.
2. Run [[bash -n]] and [[bash -x]] on it.
3. Install shellcheck and fix whatever it reports.
4. Break it on purpose: use an undefined variable and see [[set -u]] stop the script.
:::`,
      },
      {
        id: "arguments",
        short: "Arguments and flags",
        title: "Arguments, defaults and flags",
        minutes: 9,
        goal: "Read positional parameters, give them sane defaults, and add a --help flag.",
        body: `~~~sh
#!/usr/bin/env bash
set -euo pipefail

echo "script:   $0"
echo "first:    \${1:-<none>}"
echo "count:    $#"
echo "all:      $@"
~~~

~~~sh
$ ./args.sh one "two three"
script:   ./args.sh
first:    one
count:    2
all:      one two three
~~~

## The special parameters

| parameter | meaning |
|---|---|
| [[$0]] | how the script was invoked |
| [[$1 … $9]] | positional arguments; use braces beyond 9 |
| [[$#]] | number of arguments |
| [[$@]] | all arguments as separate words — **quote it** |
| [[$*]] | all arguments joined into one word |
| [[$?]] | exit status of the last command |
| [[$$]] | PID of this shell |

[["$@"]] is the correct thing to pass along: [[./inner.sh "$@"]] forwards every argument with its spaces intact. [[$*]] joins them with the first character of [[IFS]] and then splits them again — almost never what you want.

## shift and a usage function

~~~sh
usage() {
  cat >&2 <<'EOF'
usage: backup.sh [-n] SOURCE DEST
  -n  dry run, show what would happen
EOF
  exit 2
}

[[ $# -lt 2 ]] && usage
~~~

[[shift]] drops [[$1]] and moves everything down, which is how argument loops work:

~~~sh
dry_run=0
while [[ $# -gt 0 ]]; do
  case "$1" in
    -n|--dry-run) dry_run=1; shift ;;
    -h|--help)    usage ;;
    --)           shift; break ;;
    -*)           echo "unknown option: $1" >&2; usage ;;
    *)            break ;;
  esac
done
src="\${1:-}"; dest="\${2:-}"
[[ -z "$src" || -z "$dest" ]] && usage
~~~

For simple one-letter flags, [[getopts "nh" opt]] does the same job in less code. For anything with subcommands ([[tool build]], [[tool deploy]]), a real argument parser in Python is less work than hand-rolling it.

## Defaults and required values

~~~sh
name="\${1:-default}"          # default if missing or empty
config="\${CONFIG:-/etc/app.conf}"
require="\${1:?please pass a directory}"   # abort with a message if empty
~~~

[[:?]] is the underused one: it prints your message and exits, which beats a stack of manual checks.

:::try
1. Write a script that prints [[$#]] and [["$@"]], and run it with an argument containing a space.
2. Add a [[--help]] flag with a heredoc usage block.
3. Add a [[--dry-run]] flag using the [[while]]/[[case]] loop above.
4. Try [[\${1:?must supply a file}]] and run the script with no arguments.
:::`,
      },
      {
        id: "conditionals",
        short: "Tests and if",
        title: "Tests, if and case",
        minutes: 8,
        goal: "Choose between [ ], [[ ]] and (( )) correctly, and branch on files, strings and numbers.",
        body: `~~~sh
if [[ -f "$config" ]]; then
  echo "using $config"
else
  echo "missing config: $config" >&2
  exit 1
fi
~~~

[[[ ]] is bash's test syntax and the one you should use in bash scripts. [[[ ]]] is the POSIX form, needed only for [[/bin/sh]] portability.

| test | true when |
|---|---|
| [[-e path]] | exists (any type) |
| [[-f path]] | exists and is a regular file |
| [[-d path]] | exists and is a directory |
| [[-s path]] | exists and is not empty |
| [[-r / -w / -x path]] | readable / writable / executable by you |
| [[-z "$s"]] | string is empty |
| [[-n "$s"]] | string is non-empty |
| [["$a" == "$b"]] | strings equal (quote the right side) |
| [["$a" =~ ^[0-9]+$]] | regex match (bash only) |
| [[$n -eq 3]] | numeric equality; also [[-ne -lt -le -gt -ge]] |

~~~sh
if [[ -d "$dir" && -w "$dir" ]]; then
  rm -rf "\${dir:?}"/*
fi

if [[ "$name" =~ ^[a-z0-9_-]+$ ]]; then
  echo "safe filename"
fi

if (( count > 10 )); then
  echo "too many"
fi
~~~

[[[[ ]] && [[ ]]] is fine inside [[[ ]]], and [[(( ))] is the arithmetic context where C-like operators work without dollar signs.

## Numbers versus strings

~~~sh
$ [[ 10 > 9 ]] && echo yes || echo no      # no: string comparison, "1" < "9"
$ [[ 10 -gt 9 ]] && echo yes || echo no    # yes
$ (( 10 > 9 )) && echo yes || echo no       # yes
~~~

[[[ 10 > 9 ]]] compares strings. This is the single most common scripting bug with numbers, and it silently gives the wrong answer rather than an error.

## case

~~~sh
case "$1" in
  start|up)   systemctl start app ;;
  stop)       systemctl stop app ;;
  restart)    systemctl restart app ;;
  status)     systemctl status app ;;
  *)          echo "usage: $0 {start|stop|restart|status}" >&2; exit 2 ;;
esac
~~~

[[case]] reads better than a chain of [[elif]] for exact-value dispatch, supports globs ([[*.log)]]) and needs no quoting on the patterns.

:::try
1. Write an [[if]] that checks whether a file exists, is empty, and is readable — three separate messages.
2. Compare [[[ 10 > 9 ]]], [[[ 10 -gt 9 ]]] and [[ ((10 > 9)) ]].
3. Add a [[case]] statement with [[start|stop|restart|status]] to a script.
4. Use a regex test to validate that an argument is all digits.
:::`,
      },
      {
        id: "loops",
        short: "Loops",
        title: "Loops over files, lines and numbers",
        minutes: 9,
        goal: "Iterate safely over filenames with spaces and over file contents, and avoid the subshell trap.",
        body: `~~~sh
for f in *.log; do
  echo "== $f"
  tail -n 1 "$f"
done

for i in {1..5}; do echo "attempt $i"; done

for (( i = 0; i < 3; i++ )); do
  echo "i=$i"
done

for host in web1 web2 web3; do
  ping -c 1 -W 1 "$host" > /dev/null && echo "$host up" || echo "$host down"
done
~~~

[[for f in *.log]] iterates over words, and the shell expands the glob to actual filenames — which is safe with spaces because each matched name is one word. A glob that matches nothing stays literal, so guard it: [[shopt -s nullglob]] or check [[[ -e "$f" ]]] inside.

## Reading a file line by line

~~~sh
while IFS= read -r line; do
  echo "line: $line"
done < input.txt
~~~

The three parts matter: [[IFS=]] stops leading/trailing whitespace being stripped, [[-r]] stops backslashes being interpreted, and [[< input.txt]] feeds the loop without a pipe. Never use [[for line in $(cat file)]] — it splits on spaces and destroys lines.

For NUL-separated output (the only safe way to handle arbitrary filenames):

~~~sh
find . -type f -print0 | while IFS= read -r -d '' f; do
  echo "found: $f"
done
~~~

:::warn
Piping into a [[while]] loop runs it in a **subshell**, so variables set inside are lost:

~~~sh
$ count=0
$ printf 'a\\nb\\n' | while read -r line; do count=$((count+1)); done
$ echo $count      # 0 — the loop ran in a subshell
~~~

Use redirection ([[while ... done < file]]) or bash's [[shopt -s lastpipe]] instead.
:::

## Control flow

~~~sh
for f in *; do
  [[ -f "$f" ]] || continue        # skip directories
  [[ "$f" == *.bak ]] && continue
  echo "$f"
done

until ping -c 1 host > /dev/null 2>&1; do
  echo "waiting..."; sleep 2
done
~~~

[[break]] exits the loop, [[continue]] skips to the next iteration. [[until]] is [[while]] with the condition inverted, and it reads better for "wait until it works".

:::try
1. Loop over the files in [[~/lab]] and print name plus line count.
2. Read [[/etc/passwd]] line by line and print the username and shell fields.
3. Reproduce the subshell trap, then fix it with redirection.
4. Loop over [[1..3]] and create [[attempt-1.txt]] … [[attempt-3.txt]].
:::`,
      },
      {
        id: "robust-scripts",
        short: "A script you trust",
        title: "A backup script worth putting in cron",
        minutes: 10,
        goal: "Combine everything: strict mode, traps, temp files, logging, dry-run and idempotency.",
        body: `Here is a script you could actually ship. Read it top to bottom — every line is something from this module.

~~~sh
#!/usr/bin/env bash
# backup.sh — copy a directory into a dated tarball, keep the last 7
set -euo pipefail

src="\${1:-}"
dest="\${2:-/srv/backups}"
keep="\${KEEP:-7}"
dry_run="\${DRY_RUN:-0}"

log() { printf '[%s] %s\\n' "$(date +%H:%M:%S)" "$*"; }
die() { log "ERROR: $*" >&2; exit 1; }
run() { if [[ $dry_run == 1 ]]; then log "would: $*"; else "$@"; fi; }

[[ -n "$src" ]] || die "usage: backup.sh SOURCE [DEST]"
[[ -d "$src" ]] || die "not a directory: $src"

stamp="$(date +%Y-%m-%d_%H%M%S)"
archive="$dest/$(basename "$src")-$stamp.tar.gz"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

log "backing up $src -> $archive"
run mkdir -p "$dest"
tar -czf "$tmp/backup.tar.gz" -C "$(dirname "$src")" "$(basename "$src")"
run mv "$tmp/backup.tar.gz" "$archive"

log "pruning to the newest $keep archives"
ls -1t "$dest"/*.tar.gz 2>/dev/null | tail -n +"$((keep + 1))" | while read -r old; do
  run rm -f "$old"
done

log "done: $(du -h "$archive" | cut -f1)"
~~~

## Why each guard exists

- **[[set -euo pipefail]]** — stops on the first real failure instead of continuing to delete things.
- **[[die]]** — one place that prints to stderr and exits non-zero, so cron can detect failure.
- **[[trap ... EXIT]]** — removes the temp directory however the script ends, including on error or Ctrl+C. [[mktemp -d]] gives an unpredictable name, so parallel runs do not collide.
- **[[run]]** — a dry-run switch. Every mutating command goes through it, so [[DRY_RUN=1 ./backup.sh /home/you]] is a rehearsal.
- **[[-C dir basename]]** — archives the directory itself rather than an absolute path, so extraction is predictable.
- **pruning with [[ls -1t | tail -n +8]]** — one-liner retention. Test it with a scratch directory before trusting it with backups.

## Hardening checklist

1. Run [[shellcheck backup.sh]] and fix everything.
2. Run [[bash -n backup.sh]] in CI or before every deploy.
3. Test the failure paths: missing source, unwritable destination, full disk.
4. Make it idempotent — running it twice should be harmless, not duplicated.
5. Log to a file when running from cron: [[./backup.sh /data >> /var/log/backup.log 2>&1]].
6. Never put secrets in the script; read them from the environment or a [[600]] file.

:::try
1. Save the script, [[chmod +x]] it, and run it against [[~/lab]] into a temp destination.
2. Run it twice and confirm the second run is harmless.
3. Rehearse with [[DRY_RUN=1]] and compare the planned actions with what happens.
4. Add a [[--help]] flag and a trap that prints "interrupted" on SIGINT.
:::`,
      },
    ],
  },
];

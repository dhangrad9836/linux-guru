export const modules = [
  /* ------------------------------------------------------------------ */
  {
    id: "find",
    title: "Finding anything",
    blurb:
      "Find files by name, age or size, work out which program is actually running, and search text across a whole tree.",
    lessons: [
      {
        id: "find",
        short: "find",
        title: "find: query the filesystem like a database",
        minutes: 9,
        goal: "Locate files by name, type, age, size and permissions, and act on the results safely.",
        body: `[[find]] walks a directory tree and evaluates a test for every entry. It is the most useful command most people never learn properly.

~~~sh
$ find . -name "*.log"                 # name, case sensitive
$ find . -iname "*.LOG"                # ignore case
$ find . -type f                       # files only      -type d dirs, -type l links
$ find . -maxdepth 2 -type d           # do not descend too far
$ find /var/log -type f -mtime -1      # modified in the last 24 hours
$ find . -mmin -30                     # last 30 minutes
$ find . -size +100M                   # bigger than 100 MB
$ find . -size -1k                     # smaller than 1 KB
$ find . -empty                        # empty files and dirs
$ find . -user you -perm -o+w          # world-writable files you own
~~~

Quote every pattern. [[-name "*.log"]] is expanded by [[find]]; unquoted, the shell expands [[*.log]] against the current directory first and you get nonsense.

Time tests are the ones worth internalising: [[-mtime -7]] means "modified within the last 7 days", [[-mtime +7]] means "older than 7 days". Applies to [[-atime]] (accessed) and [[-ctime]] (inode changed).

## Combine tests

Tests are ANDed by default; add [[-o]] for OR and parentheses for grouping — escaped, because the shell owns parentheses.

~~~sh
$ find . -type f -name "*.log" -size +10M
$ find /var/log \\( -name "*.log" -o -name "*.gz" \\) -mtime +30
$ find . -type f ! -name "*.pyc"
~~~

## Act on what you found

~~~sh
$ find . -name "*.tmp" -delete                       # delete matches
$ find . -type f -exec chmod 644 {} +                # one process, many files (fast)
$ find . -type f -exec chmod 644 {} \\;              # one process per file (slow)
$ find . -type f -name "*.py" -exec grep -l "TODO" {} +
~~~

[[{}]] is replaced by the current path. [[\\;]] terminates the command; [[+]] batches paths into one invocation. Prefer [[+]] — it is dramatically faster on thousands of files.

:::warn
Run the query on its own first. [[find . -name "*.log" -delete]] is one keystroke away from deleting from the wrong directory, and [[-delete]] has no undo. Add [[-print]] in front of [[-delete]] while testing: [[find . -name "*.tmp" -print -delete]].
:::

## The modern alternative

[[fd]] is a friendlier [[find]] ([[sudo apt install fd-find]], binary name [[fdfind]] on Debian): [[fd -e log]], [[fd -t f -x chmod 644]]. Same job, less syntax. But every server has [[find]], so learn it.

:::try
1. Count files in [[/usr/share/doc]]: [[find /usr/share/doc -type f | wc -l]].
2. Find the five largest files under [[~/lab]]: pipe to [[du]] or use [[-size]].
3. Find files modified in the last day under [[/var/log]].
4. Copy every [[.md]] file in [[~/lab]] into a new directory using [[-exec cp {} dir \\;]].
:::`,
      },
      {
        id: "which-program",
        short: "which program runs",
        title: "Which program actually runs?",
        minutes: 6,
        goal: "Diagnose \u201ccommand not found\u201d and version confusion by tracing PATH resolution.",
        body: `When you type [[python]], the shell does not search the whole disk. It walks the directories in **PATH**, left to right, and runs the first match.

~~~sh
$ echo $PATH
/usr/local/bin:/usr/bin:/bin:/usr/local/games:/usr/games
$ type python
python is /usr/bin/python
$ type -a python            # every match, in priority order
$ command -v python         # portable, script-friendly
$ which python              # the classic, but blind to aliases and builtins
$ whereis python            # binary, source and man page
~~~

Use [[type]] interactively and [[command -v]] in scripts. [[which]] lies about aliases, functions and builtins — [[type]] tells the whole truth.

Three unrelated pythons on PATH is the classic first-week bug: [[pip install]] puts a package in one interpreter, [[python]] runs another. [[type -a python3]] and [[python3 -c 'import sys; print(sys.executable)']] settle it in seconds.

## Why PATH order matters

[[/usr/local/bin]] comes before [[/usr/bin]] on Debian and Ubuntu, deliberately: locally installed software wins over distribution packages. If you drop a script into [[/usr/local/bin]] with the same name as a system tool, you shadow it. That is sometimes what you want, and sometimes a six-hour debugging session.

~~~sh
$ hash -r            # forget remembered paths after installing something
$ echo $PATH | tr ':' '\\n'   # read PATH one directory per line
~~~

## locate: the fast, stale index

~~~sh
$ sudo updatedb           # build/refresh the index
$ locate -i nginx.conf    # instant search of the whole filesystem
~~~

[[locate]] reads a prebuilt database, so it is instant but can miss files created since the last [[updatedb]]. It also cannot see inside paths you lack permission to read. For anything that must be current, use [[find]].

## Which package owns this file?

~~~sh
$ dpkg -S /usr/bin/htop           # Debian/Ubuntu: which package installed it
$ dpkg -L htop                    # every file in that package
$ rpm -qf /usr/bin/htop           # Fedora/RHEL
$ pacman -Qo /usr/bin/htop        # Arch
~~~

The reverse question — "what do I install to get this binary?" — is [[apt-file search bin/whatever]] after [[sudo apt install apt-file && sudo apt-file update]].

:::try
1. Run [[type -a ls]] and [[type -a cd]]. One is an alias, one a builtin, one a binary.
2. Print PATH one entry per line and find which directory owns [[grep]].
3. Break PATH on purpose: [[PATH="" ls]] fails; [[PATH="$PATH" ls]] works. Understand why.
4. Run [[dpkg -S $(command -v awk)]] to find the owning package.
:::`,
      },
      {
        id: "grep",
        short: "grep",
        title: "grep: search text, not filenames",
        minutes: 8,
        goal: "Search a whole tree for a pattern, filter noise out of logs, and count what you found.",
        body: `[[find]] searches names; [[grep]] searches contents. Between them you can locate anything on a machine.

~~~sh
$ grep error app.log              # matching lines
$ grep -i error app.log           # case-insensitive
$ grep -n error app.log           # with line numbers
$ grep -c error app.log           # count of matching lines
$ grep -w error app.log           # whole word only (not "errors")
$ grep -v DEBUG app.log           # invert: lines that do NOT match
$ grep -rni "TODO" src/           # recursive, line numbers, case-insensitive
$ grep -l "import numpy" *.py     # only the filenames that match
$ grep -A3 -B1 "Traceback" app.log  # context: 3 after, 1 before
~~~

## Regular expressions, gently

~~~sh
$ grep -E "^2026-03-04" app.log        # starts with
$ grep -E " 50[0-9] " app.log          # 500-509 status codes
$ grep -E "timeout|refused" app.log    # either
$ grep -E "^$" file                    # empty lines
$ grep -E "[0-9]{3,}" file             # 3+ digits
$ grep -oE "[0-9]+ms" app.log          # print only the match
~~~

[[-E]] is extended regex: [[+ ? | ( ) { }]] work without backslashes. Plain [[grep]] needs [[\\+]], and [[grep -F]] turns regex off entirely — use [[-F]] when you search for literal strings with dots or brackets, like [[grep -F "1.2.3"]] (otherwise the dots match any character).

## Scope the search

~~~sh
$ grep -rn --include="*.py" "def main" .
$ grep -rn --exclude-dir={.git,node_modules,venv} "api_key" .
$ grep -rn --exclude="*.min.js" "fetch(" static/
~~~

Without scoping, a recursive grep in a project walks [[node_modules]] or [[.git]] and returns thousands of useless hits.

## Exit codes are the real API

~~~sh
$ grep -q "ready" health.log && echo up || echo down
~~~

[[grep]] returns 0 when it matched, 1 when it did not, 2 on error. That is why [[grep -q]] works as a condition in scripts: silence plus an exit code, no output parsing.

[[ripgrep]] ([[rg]]) is a faster [[grep]] that respects [[.gitignore]] by default: [[rg -n "TODO" src/]]. Learn [[grep]] for servers, use [[rg]] for your own projects.

:::try
1. Search the auth log for failed logins: [[grep -i "failed password" /var/log/auth.log]].
2. Count them: pipe through [[wc -l]] and compare with [[grep -c]].
3. In [[~/lab]], create a few files containing the word [[needle]] and find them with [[grep -rl needle .]].
4. Use [[grep -E]] to find every line in a log with a 4xx or 5xx status code.
:::`,
      },
      {
        id: "pipes-xargs",
        short: "Pipes and xargs",
        title: "Pipes: make small tools do large jobs",
        minutes: 8,
        goal: "Chain commands so the output of one becomes the input of the next, and feed file lists to commands safely.",
        body: `A pipe connects one program's output to the next program's input. Nothing is written to disk, and each tool stays small enough to understand.

~~~sh
$ ls -l | wc -l                     # how many entries?
$ cat access.log | grep " 500 " | wc -l
$ sort ips.txt | uniq -c | sort -rn | head -10
~~~

That last line is the canonical pipeline: sort so duplicates are adjacent, count them, sort by count descending, show the top ten. You will use it for decades.

Note that [[cat file | grep x]] is a wasted process — [[grep x file]] does the same thing. Use [[cat]] in pipelines only when you are concatenating several files.

## Command substitution

The shell can also run a command and splice its output into another command:

~~~sh
$ echo "Today is $(date +%F)"
$ ls $(dirname $(which python3))
$ git checkout $(git branch --show-current)
~~~

Prefer [[$(...)]]. Backticks do the same thing but nest badly. Quote the result when it could contain spaces: [["$(...)"]] takes care of it, though each line still becomes a separate word when unquoted.

## xargs: turn lines into arguments

Some commands do not read from stdin; they want arguments. [[xargs]] bridges that gap.

~~~sh
$ find . -name "*.log" | xargs wc -l            # total lines per log
$ ls *.png | xargs -n 1 convert                 # one call per file
$ find . -type f -print0 | xargs -0 grep -l "secret"
~~~

[[-0]] with [[-print0]] is the safe pairing: filenames can contain spaces and newlines, and NUL-separated lists survive both. Without it, a file named [[my report.pdf]] becomes two arguments.

[[xargs]] also fails on an empty list — GNU [[xargs -r]] skips the invocation entirely. Add [[-t]] while experimenting to see the command it builds.

## tee: watch and save at once

~~~sh
$ ./deploy.sh 2>&1 | tee deploy.log
$ ./deploy.sh 2>&1 | tee -a deploy.log   # append
~~~

[[tee]] splits a stream: to the terminal and to a file. Without it, a long pipeline gives you output you cannot inspect afterwards.

:::try
1. Build the top-10 pipeline against a log, then explain each stage out loud.
2. Count files per extension in [[/usr/share]]: find, extract extension, sort, uniq -c, sort -rn.
3. Create a file whose name contains spaces, then [[find . -name "* *" -print0 | xargs -0 ls -l]].
4. Run any command with [[| tee out.txt]] and confirm the file contains what you saw.
:::`,
      },
    ],
  },

  /* ------------------------------------------------------------------ */
  {
    id: "text",
    title: "Text is data",
    blurb:
      "CSV, logs, JSON: slice, filter, aggregate and rewrite text from the command line — the daily work of data engineering.",
    lessons: [
      {
        id: "cut-sort-uniq",
        short: "cut, sort, uniq",
        title: "Columns and counts: cut, sort, uniq, wc",
        minutes: 8,
        goal: "Answer real questions about a CSV or log using five small text tools.",
        body: `These tools are the spreadsheet functions you will use most, minus the GUI.

~~~sh
$ cut -d, -f1,3 sales.csv          # fields 1 and 3, comma separated
$ cut -d, -f2- sales.csv           # field 2 to the end
$ cut -c1-10 access.log            # characters 1-10 (good for timestamps)
$ sort names.txt                   # alphabetical
$ sort -n numbers.txt              # numeric
$ sort -t, -k3 -nr sales.csv       # field 3, numeric, reverse
$ sort -u tags.txt                 # sort and remove duplicates
$ sort -h sizes.txt                # human sizes: 9K < 2M < 1G
$ uniq -c sorted.txt                # count ADJACENT duplicates
$ uniq -d sorted.txt                # only lines that repeat
$ wc -l file                       # lines        -w words   -c bytes
~~~

[[sort]] is also a memory problem in disguise: it sorts in memory by default, but spills to disk for large inputs. For a 40 GB file use [[LC_ALL=C sort]] (faster byte order) and expect it to take time, not to fail.

## uniq only sees neighbours

~~~sh
$ printf 'b\\na\\nb\\n' | uniq -c     # 1 b, 1 a, 1 b — useless
$ printf 'b\\na\\nb\\n' | sort | uniq -c
      2 b
      1 a
~~~

Almost every [[uniq]] mistake is a missing [[sort]] upstream. If you remember one thing: **sort first, then uniq**.

## Reshape the text

~~~sh
$ tr '[:upper:]' '[:lower:]' < names.txt
$ tr -s ' ' < messy.txt             # squeeze repeated spaces
$ tr -d '\\r' < windows.csv          # strip carriage returns
$ column -t -s, data.csv            # aligned table for reading
$ head -5 data.csv | column -t -s,
$ paste -d, a.txt b.txt             # side by side
~~~

[[column -t]] is purely cosmetic — it changes spacing so you can read it, so never parse its output.

## A realistic session

~~~sh
$ head -1 sales.csv                # header: date,region,amount
$ tail -n +2 sales.csv | cut -d, -f2 | sort | uniq -c | sort -rn
   1841 EU
   1203 US
    918 APAC
~~~

That is: drop the header, take the region column, count each region, rank them. Four tools, no script, no notebook.

:::try
1. Create a CSV with a header and ten rows. Get the total of column 3 with [[awk]] later; for now list unique values in column 2 with counts.
2. Find the three most recent files in [[/var/log]] by modification time.
3. Convert a file to lowercase and count how many distinct words it has: [[tr]] spaces to newlines, sort, uniq.
4. Run [[wc -l]] on a directory listing and explain the extra line.
:::`,
      },
      {
        id: "sed",
        short: "sed",
        title: "sed: find and replace at scale",
        minutes: 8,
        goal: "Rewrite text across one file or a thousand, deliberately, with backups.",
        body: `[[sed]] is a stream editor: it applies a script to each line and prints the result. The [[s]] command is 95% of real usage.

~~~sh
$ sed 's/old/new/' file            # first occurrence per line
$ sed 's/old/new/g' file           # every occurrence
$ sed -i 's/old/new/g' file        # in place (GNU sed)
$ sed -i.bak 's/old/new/g' file    # in place, keeping file.bak
$ sed -n '10,20p' file             # print lines 10-20 only
$ sed -n '/BEGIN/,/END/p' file     # print a block
$ sed '/^#/d' config               # delete comment lines
$ sed '/^$/d' file                 # delete blank lines
$ sed 's/^/  /' file               # indent everything
~~~

[[sed]] prints to stdout by default, so preview before using [[-i]]. Always use [[-i.bak]] the first time you touch something important: it costs nothing and gives you a one-command undo ([[mv file.bak file]]).

:::warn
GNU [[sed -i]] and BSD/macOS [[sed -i]] differ: macOS requires an argument, [[sed -i '' 's/a/b/g' file]]. A script written on Linux will corrupt a file on macOS if you use [[-i]] without a suffix and pass a backup name. If you write portable scripts, either require GNU sed or use [[sed ... > tmp && mv tmp file]].
:::

## Addresses and regex

~~~sh
$ sed -i 's/DEBUG/INFO/' app.conf
$ sed -E 's/([0-9]+)ms/\\1 milliseconds/g' log
$ sed -E 's/^[[:space:]]+//' file      # trim leading whitespace
$ sed -E 's/[[:space:]]+$//' file      # trim trailing whitespace
$ sed -n '5p;10p' file                 # lines 5 and 10
$ sed '1d' file                        # drop the header
$ sed -i 's/\\r$//' file                # convert CRLF to LF
~~~

Capture groups: [[\\1]] refers to the first [[(...)]], and [[&]] means the whole match — [[sed 's/[0-9]*/[&]/']] wraps numbers in brackets.

## Across a tree of files

~~~sh
$ find . -name "*.py" -exec sed -i.bak 's/print(/log.info(/' {} +
$ grep -rl "old.example.com" . | xargs sed -i 's/old\\.example\\.com/new.example.com/g'
~~~

That second line is the safe version of a bulk edit: [[grep -l]] first proves which files contain the string, then [[sed]] changes exactly those. Run the [[grep]] alone first and read the list.

For anything with real structure — YAML, JSON, source code — reach for [[perl -pi -e]], [[yq]] or [[jq]] rather than regex. Regex is a text tool, not a parser.

:::try
1. Copy [[/etc/hosts]] into [[~/lab]] and replace [[localhost]] with [[127.0.0.1]] there.
2. Delete all comment lines from a config copy with [[sed '/^#/d']] and compare line counts.
3. Convert a CRLF file to LF with [[sed 's/\\r$//']] and verify with [[file]].
4. Bulk-rename a string in three files using the [[grep -rl | xargs sed]] pattern, keeping [[.bak]] files.
:::`,
      },
      {
        id: "awk",
        short: "awk",
        title: "awk: the data engineer's pocket calculator",
        minutes: 10,
        goal: "Select and aggregate columns from CSV or log files without opening a notebook.",
        body: `[[awk]] is a small programming language built for records and fields. One line of awk often replaces a hundred lines of Python — and it runs before Python has even imported pandas.

The model: awk splits each line into fields [[$1]], [[$2]]… using whitespace by default; [[-F,]] switches to commas.

~~~sh
$ awk '{print $1}' access.log              # first field
$ awk '{print $1, $7}' access.log          # two fields
$ awk -F, '{print $1}' sales.csv           # CSV: first column
$ awk -F, '{print $NF}' sales.csv          # last field
$ awk 'NR>1' data.csv                      # skip the header
$ awk 'NR==5' data.csv                     # just line 5
$ awk 'END {print NR}' data.csv            # line count
~~~

## Aggregate

~~~sh
$ awk -F, 'NR>1 {sum+=$3} END {print sum}' sales.csv
$ awk -F, 'NR>1 {sum+=$3; n++} END {printf "rows=%d total=%.2f avg=%.2f\\n", n, sum, sum/n}' sales.csv
$ awk -F, 'NR>1 && $2=="EU" {sum+=$3} END {print sum}' sales.csv
$ awk '$9 ~ /^5[0-9][0-9]$/ {n++} END {print n+0}' access.log
~~~

Three useful facts: uninitialised variables are 0 or empty, so [[sum+=$3]] just works; [[END]] runs after the last line; [[printf]] gives you formats when [[print]] is too crude.

## Group by

~~~sh
$ awk -F, 'NR>1 {t[$2]+=$3} END {for (r in t) printf "%-6s %10.2f\\n", r, t[r]}' sales.csv
~~~

That is a full [[GROUP BY]] with a sum. Add [[| sort -k2 -nr]] to rank it — awk does not guarantee key order.

## Log lines are just fields

~~~sh
$ awk '$9 == "500" {print $1, $7}' access.log | sort | uniq -c | sort -rn | head
$ awk '$9 ~ /^5/ {c[$9]++} END {for (s in c) print s, c[s]}' access.log
$ awk '{bytes+=$10} END {printf "%.1f MB served\\n", bytes/1048576}' access.log
~~~

A typical nginx log line is: [[ip - - [date] "METHOD path HTTP/1.1" status bytes]]. Count the fields once, write down the index of each, and awk becomes an API.

## Rules of thumb

- Use [[awk]] when the job is fields and arithmetic.
- Use [[sed]] when the job is textual substitution.
- Use [[grep]] when the job is "does this line match".
- Reach for Python when you need real parsing, dates or joins.

:::try
1. Build a CSV of sales and compute the total and average of the amount column with one awk command.
2. Compute revenue per region with an awk associative array, then sort it.
3. From an access log, print the top five IPs by request count.
4. Sum the bytes column and print it in MB.
:::`,
      },
      {
        id: "jq",
        short: "jq",
        title: "jq: JSON is the API's native language",
        minutes: 8,
        goal: "Pull exactly the values you need out of an API response, and reshape JSON into CSV.",
        body: `Every API, every cloud CLI, every modern config file speaks JSON. [[jq]] is the filter language that makes it readable.

~~~sh
$ curl -s https://api.github.com/repos/jqlang/jq | jq '.'
$ jq '.name, .stargazers_count' repo.json
$ jq -r '.name' repo.json                  # raw: no quotes around the string
$ jq '.items[0]' response.json             # first array element
$ jq '.items[].id' response.json           # every element's id
$ jq '.items | length' response.json
$ jq 'keys' config.json
$ jq -e '.status == "ok"' health.json      # exit code 0 only when true
~~~

[[-r]] matters in pipelines: without it, awk sees [[\"name\"]] with quotes. [[-c]] gives compact output, [[-e]] makes jq's exit status meaningful.

## Filter, map, reshape

~~~sh
$ jq '.users[] | select(.active == false) | .email' users.json
$ jq -r '.users[] | [.id, .name] | @csv' users.json
$ jq -r '.items[] | [.id, .price] | @tsv' order.json
$ jq '[.items[].price] | add' order.json
$ jq 'map(.name) | sort' names.json
$ jq 'group_by(.country) | map({country: .[0].country, count: length})' users.json
$ jq -s '.[0] * .[1]' base.json override.json   # merge two files
~~~

[[@csv]] and [[@tsv]] are the bridge to the rest of this module: JSON into [[jq -r ... @csv]], then [[cut]], [[awk]] and [[sort]].

## Nesting and safety

~~~sh
$ jq -r '.data.children[]? | .name // "unknown"' tree.json     # ? skips nulls, // is a default
$ jq 'paths(scalars) as $p | {path: $p, value: getpath($p)}' nested.json
$ jq -r '.errors[]?.message' response.json
~~~

The [[?]] operator suppresses errors when a path is missing, and [[//]] supplies a fallback. When a field is sometimes absent, both prevent a broken pipeline.

:::warn
Quote jq programs with **single quotes**. Inside double quotes the shell tries to expand [[$]] and backticks, and jq programs are full of [[$]]. [[jq '.a' file]], never [[jq ".a" file]].
:::

Check a JSON file is valid before blaming your parser: [[jq . file.json > /dev/null]] is the fastest validator there is. Python is the fallback when jq is missing: [[python3 -m json.tool file.json]].

:::try
1. Download any public JSON API with curl and pretty-print it with [[jq .]].
2. Extract one field, then the same field with [[-r]], and compare.
3. Convert a list of objects into CSV with [[@csv]] and load it into [[column -t -s,]].
4. Build a pipeline that finds the three largest values of a numeric field.
:::`,
      },
      {
        id: "redirection",
        short: "Redirection",
        title: "Streams, redirection and the tee",
        minutes: 8,
        goal: "Control where output goes, split out errors, and avoid the truncation trap that eats files.",
        body: `Every process starts with three open streams:

~~~text
0  stdin    your keyboard (or a pipe)
1  stdout   normal output
2  stderr   error messages
~~~

They are separate on purpose: you can send results to a file and still see errors on screen.

~~~sh
$ ls > files.txt              # stdout to a file (truncates it first)
$ ls >> files.txt             # append
$ ls 2> errors.txt            # stderr only
$ ls > out.txt 2>&1           # both into one file (order matters)
$ ls &> out.txt               # bash shorthand for the same
$ ls 2>/dev/null              # throw errors away
$ wc -l < data.csv            # stdin from a file, no filename argument
$ ./run.sh < input.txt > output.txt
~~~

The order in [[> out 2>&1]] is essential: [[2>&1]] means "make fd 2 point where fd 1 points **right now**". Write [[2>&1 > out]] and stderr still goes to the terminal, because at that moment stdout was still the terminal.

## The truncation trap

The shell opens and truncates the target **before** the command runs.

~~~sh
$ sort data.csv > data.csv     # data.csv is now EMPTY. sort read nothing.
$ sort data.csv > sorted.csv   # correct
$ sort -o data.csv data.csv    # correct, sort handles it internally
~~~

This has destroyed real production files. If the input and output of a command are the same path, use the tool's own in-place flag or a temp file: [[sort data.csv > tmp && mv tmp data.csv]].

## tee and process substitution

~~~sh
$ ./migrate.sh 2>&1 | tee migrate.log
$ ls | tee >(wc -l) >(head -3) > /dev/null      # bash process substitution
$ diff <(sort a.txt) <(sort b.txt)              # compare sorted versions
$ comm -13 <(sort a) <(sort b)                  # lines only in b
~~~

[[tee]] writes to the terminal **and** a file, which is the difference between seeing a failure and having evidence of it. [[<(...)]] presents a command's output as if it were a file — extremely useful with [[diff]], [[comm]] and [[join]].

[[/dev/null]] is the bin: writes vanish, reads return end-of-file. [[nohup cmd > /dev/null 2>&1 &]] is the classic "run this, never tell me about it" incantation.

:::try
1. Run [[ls /nope > out.txt 2> err.txt]] and inspect both files.
2. Repeat with [[&> both.txt]] and confirm both streams landed in one place.
3. Reproduce the truncation trap on a throwaway file, then fix it with [[-o]] or a temp file.
4. Use [[tee]] to save the output of a command while still reading it on screen.
:::`,
      },
    ],
  },
];

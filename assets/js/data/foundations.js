export const modules = [
  /* ------------------------------------------------------------------ */
  {
    id: "shell",
    title: "Get your bearings",
    blurb:
      "What the terminal actually is, where Linux keeps everything, and how to move around without fear.",
    lessons: [
      {
        id: "terminal-vs-shell",
        short: "Terminal vs shell",
        title: "What a terminal, a shell and a kernel are",
        minutes: 6,
        goal: "Understand what you are typing into, and why the terminal still beats a GUI.",
        body: `The black window is not Linux. It is a **terminal emulator** — a program that draws text and forwards your keystrokes. The program receiving those keystrokes is the **shell**: bash, zsh, fish or dash. The shell reads a line, expands it, and asks the kernel to start a program. The **kernel** is the part that actually touches the CPU, memory, disks and network.

That chain explains almost every beginner error:

- [[command not found]] — the shell could not find the program. Not installed, or not on your PATH (module 07).
- [[Permission denied]] — the shell found it; the kernel refused. Wrong user or wrong mode bits (module 05).
- [[No such file or directory]] — the program ran but could not open that path (or your script's interpreter line is wrong).

A command is just a program with arguments:

~~~sh
$ ls -lah /var/log
~~~

[[ls]] is the program, [[-lah]] are options (three short flags stacked: long listing, all files, human sizes), and [[/var/log]] is the argument. Short flags stack; long flags do not — [[--all]], [[--human-readable]].

## Your shell keeps state

This is the part people miss. The shell is a long-running process with its own working directory, variables, aliases, functions and history. A new terminal tab is a *fresh* shell with none of that. So is a shell you reach with [[ssh]] on a server.

Some commands are **builtins**: they run inside the shell because they must change the shell itself. [[cd]] has to be a builtin — a separate program could never change its parent's directory. Others, like [[ls]] and [[grep]], are ordinary programs on disk.

~~~sh
$ echo $0            # which shell am I running?
$ type cd            # "cd is a shell builtin"
$ type ls            # "ls is /usr/bin/ls" (or an alias)
$ ps -p $$ -o comm=  # the shell's own process name
~~~

If you are on Ubuntu or Debian, [[/bin/sh]] is [[dash]], not bash, and it is deliberately minimal. That matters when you write scripts later: start them with [[#!/usr/bin/env bash]] so the features you learned about are actually there.

## Why live there at all?

Because it is the only interface that is the same on your laptop, the CI runner, the container, the GPU box and the production server — and it is scriptable. Clicking through a GUI does not leave you a reproducible record; a command does. The first month feels slower. After that, everything else feels slow.

:::try
1. Open a terminal and run [[echo $0]], then [[type cd]] and [[type ls]]. Note which is a builtin.
2. Run [[uname -a]] and [[cat /etc/os-release | head -4]] so you know exactly what system you are learning on.
3. Run [[ps -p $$ -o pid,comm]] to see the shell as a process with a PID.
4. Break something harmless on purpose: type [[lss]] and read the error carefully.
:::`,
      },
      {
        id: "filesystem-map",
        short: "The filesystem tree",
        title: "One tree: where Linux keeps everything",
        minutes: 8,
        goal: "Know where config, logs, programs and your own files live, and stop wondering where the C: drive went.",
        body: `Linux has no drive letters. Every path hangs off a single root, [[/]], and disks are **mounted** into that tree. A second SSD might appear at [[/mnt/data]], a USB stick at [[/media/you/STICK]], a cloud volume at [[/srv]].

~~~text
/
├── bin -> usr/bin     programs every user needs
├── boot               kernel and bootloader
├── dev                devices as files: /dev/sda, /dev/null, /dev/zero
├── etc                system-wide configuration, plain text
├── home/you           your files — the only place you own by default
├── lib, lib64         shared libraries
├── media, mnt         removable and temporary mounts
├── opt                third-party or vendored software
├── proc, sys          live kernel state (virtual, not on disk)
├── root               home directory of the root user
├── sbin -> usr/sbin   admin programs
├── srv                data served by this machine
├── tmp                scratch space, wiped on reboot
├── usr                installed software: bin, lib, share, include
└── var                data that changes: logs, caches, databases, mail
~~~

The directories you will actually live in:

- [[/etc]] — configuration. Want to know how a service is set up? Look here first.
- [[/var/log]] — logs. [[/var/log/syslog]] (Debian) or [[/var/log/messages]] (Fedora) is the system diary.
- [[/home/you]] — your code, your dotfiles, your mess.
- [[/usr/local/bin]] — where hand-installed tools should go so they are on PATH.
- [[/tmp]] — throwaway files, perfect for experiments.
- [[/opt]] — self-contained third-party software, e.g. [[/opt/google/chrome]].

By the way, **usr** does not mean "user". It is "Unix system resources", a historic split between what was needed to boot and everything else. Your files never belong in [[/usr]].

## Everything is a file

Devices, kernel tunables and network sockets all appear as files, which is why the same handful of tools work everywhere:

~~~sh
$ cat /proc/cpuinfo | grep "model name" | head -1
$ echo hello > /dev/null      # discard output
$ ls -l /dev/null             # crw-rw-rw- ... character device
~~~

## Absolute vs relative paths

An **absolute** path starts at [[/]] and means the same thing from anywhere: [[/var/log/syslog]]. A **relative** path is interpreted from your current directory: [[logs/syslog]] means [[./logs/syslog]], and [[../logs]] means "one level up, then logs". Scripts should nearly always use absolute paths; your typing can be relative.

Five names worth memorising: [[.]] this directory, [[..]] the parent, [[~]] your home, [[-]] the previous directory, [[/]] the root. And case matters: [[Notes.txt]] and [[notes.txt]] are different files.

:::try
1. Run [[ls -l /]] and match the entries against the tree above.
2. [[cat /proc/cpuinfo | grep "model name" | head -1]] to see a virtual file holding kernel data.
3. From your home directory, [[cd /etc && pwd]], then [[cd -]] and watch where you land.
4. [[ls /var/log]] and pick one log file to [[tail -n 20]] later.
:::`,
      },
      {
        id: "navigation",
        short: "pwd, ls, cd",
        title: "Moving around: pwd, ls, cd",
        minutes: 8,
        goal: "Navigate any filesystem quickly, read a long listing, and use tab completion like a reflex.",
        body: `Three commands do 90% of the navigating.

~~~sh
$ pwd                 # where am I? /home/you/lab
$ ls                  # what is here?
$ cd projects         # go into projects/
$ cd ..               # up one level
$ cd                  # straight home
$ cd -                # back where you just were
~~~

## Reading [[ls]]

Plain [[ls]] hides dotfiles and hides everything useful. Learn four flags and you rarely need more:

~~~sh
$ ls -l
-rw-r--r-- 1 you you  2048 Mar  4 10:12 notes.md
drwxr-xr-x 2 you you  4096 Mar  1 09:30 projects
$ ls -lah /var/log    # -l long, -a all (incl. hidden), -h human sizes
$ ls -lt              # newest first
$ ls -ltr             # oldest first, newest at the bottom — great for logs
$ ls -d */            # directories only
~~~

Columns in [[-l]]: mode, hard links, owner, group, size, modification time, name. The first character is the type — [[-]] file, [[d]] directory, [[l]] symlink — and the next nine are permissions, which module 05 unpacks fully.

The [[-t]] flag sorts by **modification time**, not creation time. Linux files do not store a creation time you can rely on, which surprises people coming from Windows.

## Hidden files are just dotfiles

Anything starting with [[.]] is hidden from plain [[ls]] by convention: [[.bashrc]], [[.gitconfig]], [[.ssh/]]. They are normal files. Tools write their configuration there because a dotfile stays out of the way of your actual work.

~~~sh
$ ls -a ~
$ ls -a ~ | wc -l     # more than you expected
~~~

## Tab completion is not a convenience

Press Tab and the shell completes paths for you. Press it twice to list candidates. This is not only faster, it is a correctness tool: completion only ever inserts a path that **exists**, which prevents a whole class of typos in [[rm]] and [[mv]] commands.

- Tab — complete a path or command
- Tab Tab — show all candidates
- Up / Down — walk history; [[Ctrl+R]] searches it
- [[Ctrl+L]] — clear the screen without losing history
- [[Ctrl+C]] — abandon the current line or interrupt a running program
- [[Ctrl+A]] / [[Ctrl+E]] — jump to the start / end of the line

:::try
1. Run [[ls -ltr /var/log | tail -5]] — the five most recently touched logs.
2. Create depth quickly: [[mkdir -p ~/lab/a/b/c]] then [[cd ~/lab/a/b/c]] using Tab for every component.
3. Run [[ls -la ~]] and count the dotfiles. Open one with [[cat]] — they are plain text.
4. Get lost on purpose: [[cd /usr/share/doc]], then use [[cd -]] to come back.
:::`,
      },
      {
        id: "getting-help",
        short: "man pages",
        title: "Read the manual: man, --help and friends",
        minutes: 7,
        goal: "Answer your own questions from the machine instead of guessing, and read a synopsis line correctly.",
        body: `Every serious Linux tool ships its documentation with it. That documentation is current, offline and more reliable than a five-year-old blog post.

~~~sh
$ man ls              # the full manual page
$ ls --help           # short summary, usually enough to recall a flag
$ man -k compress     # search page names and descriptions (aka apropos)
$ type cd             # builtins have no man page; use: help cd
~~~

Inside [[man]]: [[Space]] page down, [[b]] page up, [[/pattern]] search, [[n]] next match, [[g]] top, [[G]] bottom, [[q]] quit. It uses [[less]], so every [[less]] key works.

## Manual pages are numbered

~~~text
1   user commands          man 1 ls
2   system calls           man 2 open
3   C library functions    man 3 printf
5   file formats           man 5 passwd, man 5 crontab
8   admin commands         man 8 mount
~~~

When a name exists in several sections, [[man passwd]] shows section 1 while [[man 5 passwd]] shows the file format — and the file format is usually what you actually need. [[man 5 crontab]] is the only correct source for cron syntax.

## How to read a synopsis

~~~text
tar -c [-f ARCHIVE] [-v] [-z] [FILE...]
~~~

Bold means type it literally. Italics are placeholders. Square brackets are optional, [[...]] means "more of the same may follow". So [[-f ARCHIVE]] means you optionally pass [[-f]] and then a filename. This notation is consistent across thousands of tools — learn it once.

If a page is too dense, install [[tldr]] ([[sudo apt install tldr]]) for example-first summaries. Use it to get moving, use [[man]] to be correct.

:::try
1. [[man ls]], press [[/]] then type [[human]], press Enter. Jump between matches with [[n]].
2. Run [[man -k "copy files"]] and skim three results.
3. Read [[man 5 crontab]] for the format section only; you will need it in module 10.
4. Run [[tar --help]] and find which flag extracts a [[.tar.gz]].
:::`,
      },
      {
        id: "first-lab",
        short: "Your first lab",
        title: "Build a lab and practise the basics",
        minutes: 7,
        goal: "Create a scratch workspace you will reuse for the whole course, with the six habits that prevent disasters.",
        body: `You learn this by typing, not reading. Make one directory for the entire course and treat everything else as read-only.

~~~sh
$ mkdir -p ~/lab/day1
$ cd ~/lab/day1
$ echo "my first note" > notes.txt
$ mkdir -p data logs
$ cp notes.txt data/copy.txt
$ mv data/copy.txt data/notes.backup.txt
$ ls -R ~/lab
$ cat notes.txt
$ wc -l notes.txt
~~~

That is already a real workflow: create, write, copy, rename, verify.

## Six habits, starting now

1. **Read the command before pressing Enter.** Especially anything with [[rm]], [[mv]], [[dd]], [[chmod -R]] or a wildcard.
2. **List before you delete.** [[ls path/]] then [[rm path/*]] — if the listing is not what you expect, stop.
3. **Quote paths with spaces**, always: [["my file.txt"]].
4. **Use Tab completion** for every path you type in a destructive command.
5. **Know how to stop things**: [[Ctrl+C]] interrupts, [[Ctrl+Z]] suspends, [[Ctrl+D]] ends input.
6. **Work in [[~/lab]] while learning.** Root-owned directories forgive nothing.

## The mental model to carry forward

The shell is a loop: read a line, expand variables and wildcards, run a program, show its output. Everything else in this course — pipes, permissions, scripts, remote servers — is a variation on that loop.

:::try
1. Build the directory tree above from scratch without looking.
2. Run [[ls -R ~/lab]] and confirm the structure matches what you intended.
3. Delete the copy you made, deliberately: [[ls data/]] first, then [[rm data/notes.backup.txt]].
4. Make a mistake safely: run [[cd /etc]] then [[rm notes.txt]]. Read the error. Nothing was deleted, because nothing was there.
5. Open a second terminal tab and run [[cd ~/lab]] there. Notice that the first tab's directory did not change — separate shells, separate state.
:::`,
      },
    ],
  },

  /* ------------------------------------------------------------------ */
  {
    id: "files",
    title: "Files, folders and text",
    blurb:
      "Create, read, edit, move and delete with confidence — plus the quoting rules that stop wildcards from biting.",
    lessons: [
      {
        id: "create-read",
        short: "Create and read",
        title: "Create files and read them without an editor",
        minutes: 7,
        goal: "Inspect any text file in seconds with cat, less, head, tail, file and stat.",
        body: `Most of the time you do not want to *edit* a file, you want to *see* something in it. Five tools cover nearly every case.

~~~sh
$ touch notes.txt            # create empty (or update mtime)
$ mkdir -p data/raw/2026     # create nested directories in one go
$ cat notes.txt              # dump the whole file
$ cat -n notes.txt           # ...with line numbers
$ less /var/log/syslog       # page through a big file
$ head -n 20 access.log      # first 20 lines
$ tail -n 50 access.log      # last 50 lines
$ tail -f app.log            # follow a live log; Ctrl+C to stop
~~~

[[less]] keys worth knowing: [[Space]] forward, [[b]] back, [[/word]] search, [[n]] next, [[G]] end, [[g]] start, [[q]] quit. It does not load the whole file, so it opens a 4 GB log instantly.

## Identify before you open

~~~sh
$ file mystery.bin
mystery.bin: ELF 64-bit LSB executable, x86-64, dynamically linked
$ file notes.txt
notes.txt: ASCII text
$ stat notes.txt
  File: notes.txt
  Size: 15          Blocks: 8     IO Block: 4096  regular file
Device: 8,1 Inode: 131074      Links: 1
Access: (0644/-rw-r--r--)  Uid: ( 1000/    you)   Gid: ( 1000/    you)
Modify: 2026-03-04 10:12:44
~~~

[[cat]] on a binary file dumps garbage into your terminal and can leave it in a strange state — [[file]] first if you are unsure. If it happens anyway, [[reset]] restores the terminal.

[[stat]] is the honest version of [[ls -l]]: real inode number, hard link count, exact permission bits in octal, and all three timestamps.

## Writing a file without an editor

A **heredoc** feeds several lines to a program's standard input. It is the fastest way to create a small file inside a script:

~~~sh
$ cat > serve.sh <<'EOF'
#!/usr/bin/env bash
echo "serving on http://localhost:8000"
python3 -m http.server 8000
EOF
$ chmod +x serve.sh
$ ./serve.sh
~~~

The quotes around [['EOF']] matter: they stop the shell from expanding [[$variables]] inside the block. Use [[<<EOF]] unquoted only when you *want* expansion.

:::try
1. Create [[~/lab/day2/readme.md]] with a heredoc containing three lines.
2. Run [[file]] on a few files in [[/usr/bin]] — find one ELF binary and one script.
3. Open a log with [[less]], search for a word with [[/]], then quit with [[q]].
4. Run [[tail -f /var/log/syslog]] in one tab while running a command in another. Watch the log move.
:::`,
      },
      {
        id: "editors",
        short: "nano and vim",
        title: "Edit text in the terminal: nano, vim and $EDITOR",
        minutes: 8,
        goal: "Edit a file over SSH without a GUI, and survive vim long enough to learn it properly later.",
        body: `Sooner or later you will be on a machine with no browser and no mouse, editing a config file to fix the thing that is broken. You need one comfortable editor and one escape hatch.

## nano: the comfortable default

~~~sh
$ nano ~/.bashrc
~~~

The two lines at the bottom are the whole editor. [[^]] means Ctrl.

- [[Ctrl+O]] then Enter — save (write **o**ut)
- [[Ctrl+X]] — exit
- [[Ctrl+K]] — cut the current line
- [[Ctrl+U]] — paste it back
- [[Ctrl+W]] — find, then [[Ctrl+W]] again for the next match
- [[Ctrl+G]] — help

If you only learn one editor today, learn nano. It is preinstalled on nearly every distro.

## vim: the escape hatch you will meet on servers

Vim has **modes**. You start in normal mode, where keys are commands, not text. Press [[i]] to insert, [[Esc]] to return to normal.

~~~text
i          insert before the cursor
Esc        back to normal mode
:w         save
:q         quit
:wq  or  ZZ save and quit
:q!        quit and throw away changes
dd         delete (cut) a line
yy         copy a line          p  paste
u          undo                Ctrl+r  redo
/word      search              n  next match
gg / G     top / bottom of file
:set nu    show line numbers
~~~

The classic stuck state: you typed random text, nothing works, and you cannot get out. Press [[Esc]], type [[:q!]], press Enter. Nothing is broken.

Learn [[vimtutor]] for twenty minutes when you are ready — [[vimtutor]] ships with vim and is the best tutorial in software.

## Respect $EDITOR

Many tools open "your editor" — [[crontab -e]], [[git commit]], [[visudo]]. They read the [[$EDITOR]] variable. Set it once in [[~/.bashrc]]:

~~~sh
$ echo 'export EDITOR=nano' >> ~/.bashrc
$ source ~/.bashrc
$ echo $EDITOR
nano
~~~

Now every tool that asks for an editor opens the one you can actually use. This single line prevents more confusion than any other config change.

:::try
1. [[nano ~/lab/day2/readme.md]], add a line, save with [[Ctrl+O]], exit with [[Ctrl+X]].
2. Open a file in vim, type some text with [[i]], then leave without saving using [[Esc]] [[:q!]].
3. Set [[EDITOR]] and verify with [[echo $EDITOR]].
4. Run [[vimtutor]] for five minutes. Do not try to finish it today.
:::`,
      },
      {
        id: "copy-move-delete",
        short: "cp, mv, rm",
        title: "Copy, move and delete without losing work",
        minutes: 7,
        goal: "Know exactly what cp, mv and rm will do before you press Enter — including the traps.",
        body: `~~~sh
$ cp notes.txt notes.bak          # copy a file
$ cp -r data data.bak             # copy a directory (recursive)
$ cp -a data data.bak             # ...preserving permissions and timestamps
$ mv notes.txt archive/            # move into a directory
$ mv notes.txt todo.txt            # rename
$ rm notes.bak                    # delete a file
$ rm -r olddir                    # delete a directory and everything in it
~~~

[[mv]] is rename and move at once, because on the same filesystem it is just a directory-entry change — instant, even for a 40 GB file. Across filesystems it copies then deletes, which is slow and not atomic.

## The three traps

**1. Trailing slash changes meaning.** [[cp -r src dest]] where [[dest]] does not exist creates [[dest]] as a copy of [[src]]. If [[dest]] exists, it creates [[dest/src]]. This one-off difference bites everyone; check with [[ls]] afterwards.

**2. [[rm]] is permanent.** There is no recycle bin. Modern [[rm]] has no undo; filesystem recovery is a research project, not a workflow. [[rm -rf]] is the single most dangerous command you will type, especially with a variable in it:

~~~sh
$ rm -rf "$BUILD_DIR"/       # if BUILD_DIR is empty: rm -rf /
~~~

Guard it: [[set -u]] in scripts so unset variables abort, [[rm -rf "\${BUILD_DIR:?}"]] so an empty value aborts, and never build an [[rm]] path from a wildcard you have not listed first.

**3. Overwrites are silent.** [[cp]] and [[mv]] replace existing files without asking. [[-i]] asks, [[-n]] never overwrites, and [[cp -b]] keeps a backup.

~~~sh
$ cp -i important.txt config/     # prompt before overwriting
$ mv -n new.conf /etc/app.conf    # never clobber
~~~

## Safer habits

~~~sh
$ ls data/            # look first
$ rm -r data/tmp/     # then delete the thing you actually saw
$ rmdir emptydir      # only works if it is genuinely empty
$ mkdir -p ~/lab/trash && mv old.log ~/lab/trash/   # poor man's recycle bin
~~~

[[trash-cli]] gives you a real one: [[trash-put file]], [[trash-list]], [[trash-restore]].

:::try
1. Build [[~/lab/day3]] with two files inside, then copy the directory and compare with [[ls -R]].
2. Move a file into a non-existent directory name and read the error.
3. Try [[cp -i]] on an existing file and decline the overwrite. Confirm the original survived.
4. Run [[rm -r ~/lab/day3.bak]] and notice how quiet success is. That quietness is the danger.
:::`,
      },
      {
        id: "globs-quoting",
        short: "Globs and quoting",
        title: "Wildcards, quoting and the shell's expansion order",
        minutes: 8,
        goal: "Predict exactly what a command with a wildcard, a variable or a space will expand to.",
        body: `The shell expands text **before** the program runs. This is the source of both its power and its disasters.

~~~sh
$ ls *.log          # every name ending in .log
$ ls data-?.csv     # exactly one character: data-1.csv, data-a.csv
$ ls data-[0-9].csv # a character class
$ mkdir -p src/{api,web,tests}    # brace expansion, not a glob
$ echo file{1..5}.txt             # file1.txt ... file5.txt
~~~

Globs match **existing** names. If nothing matches, bash passes the pattern through literally, so [[ls *.log]] can print [[ls: cannot access '*.log']] — that error usually means "no such files", not "wrong syntax". Enable [[shopt -s nullglob]] in scripts so non-matching patterns disappear instead.

## Quoting changes everything

~~~sh
$ name="world"
$ echo "hello $name"     # hello world   — variables expand
$ echo 'hello $name'     # hello $name   — literal
$ echo hello   $name     # hello world   — unquoted: word splitting too
~~~

Three rules that cover nearly all cases:

1. **Double quotes** for anything containing [[$]], and for every path you did not type character by character.
2. **Single quotes** for literal text you never want expanded.
3. **No quotes** only for simple words and patterns you intend the shell to expand.

Unquoted variables also undergo **word splitting** and globbing: a variable containing [[my notes.txt]] becomes two arguments, and a variable containing [[*]] becomes the whole directory. This is why every serious shell script quotes: [["$file"]], [["$@"]].

[[$@]] is special: [["$@"]] expands to each argument as a separate word — correct; [[$@]] unquoted mangles arguments with spaces.

~~~sh
$ touch "my notes.txt"
$ rm my notes.txt            # wrong: deletes two files (or errors)
$ rm "my notes.txt"          # right
~~~

## Spaces, dashes and [[--]]

A filename starting with [[-]] looks like a flag. [[--]] tells the program "everything after this is an operand, not an option":

~~~sh
$ touch -- -weird-name
$ rm -- -weird-name
$ grep -- -v file.txt        # search for the literal string "-v"
~~~

Also true for [[rm -rf]] built from user input: a path like [[-rf]] would be read as flags.

:::try
1. Create [[f1.txt f2.txt f10.txt]] and run [[ls f?.txt]] versus [[ls f*.txt]]. Explain the difference.
2. [[echo "$HOME"]] versus [[echo '$HOME']] versus [[echo $HOME]]. Watch the quotes.
3. Create a file called [[-dash.txt]] with [[touch -- -dash.txt]] and delete it with [[rm -- -dash.txt]].
4. Make [[~/lab/files]] with [[notes.txt, report.md, data.csv]] and run [[ls *]] from inside. Then delete only the [[.txt]] with a glob.
:::`,
      },
      {
        id: "links",
        short: "Hard and soft links",
        title: "Hard links, symlinks and inodes",
        minutes: 6,
        goal: "Understand why a file can have two names, and why symlinks are everywhere in tooling.",
        body: `A directory maps names to **inodes**. An inode holds the metadata and the location of the data — not the name. So one inode can have several names.

~~~sh
$ echo "hello" > a.txt
$ ls -i a.txt
131074 a.txt
$ ln a.txt hard.txt          # hard link: same inode, second name
$ ls -li a.txt hard.txt
131074 -rw-r--r-- 2 you you 6 ... a.txt
131074 -rw-r--r-- 2 you you 6 ... hard.txt
$ ln -s a.txt soft.txt       # symbolic link: a tiny file containing a path
$ ls -l soft.txt
lrwxrwxrwx 1 you you 5 ... soft.txt -> a.txt
$ readlink -f soft.txt
/home/you/lab/a.txt
~~~

Both names point at the same bytes. Edit one, the other changes. Delete one, the data survives — the link count in the second column drops. Only when it reaches zero is the data freed.

## Hard vs symbolic

| | hard link | symbolic link |
|---|---|---|
| points to | an inode | a path |
| across filesystems | no | yes |
| to a directory | no (normally) | yes |
| survives deleting the target | yes | no — becomes broken |
| permissions | shared | 777 lrwxrwxrwx, ignored |

Symlinks are the useful one day to day. A broken symlink ([[ls -l]] shows a red name) simply means the path it stores no longer exists.

~~~sh
$ ln -s /opt/tool-2.4/bin/tool /usr/local/bin/tool   # stable name, versioned target
$ ln -s ../shared/config ./config                     # relative symlink inside a repo
$ find . -type l                                      # list symlinks
$ find . -xtype l                                     # list BROKEN symlinks
~~~

Relative symlinks are resolved from the link's own directory, not yours. That is why [[ln -s ../shared/config ./config]] works when the tree moves but [[ln -s /home/you/project/shared/config ./config]] breaks the moment the repo is cloned elsewhere. Use [[ln -sr]] to create relative links automatically.

## Why you should care

Python virtualenvs, [[node_modules/.bin]], [[/usr/bin/python3]] → [[python3.12]], Docker layers, and [[/etc/alternatives]] are all symlinks. When a tool "cannot find" a library, inspect the link, not just the file:

~~~sh
$ ls -l /usr/bin/python3
$ readlink -f /usr/bin/python3
$ stat -c '%i %n %y' /usr/bin/python3
~~~

[[stat -c '%i %n %y' file]] prints inode, name and modification time — handy in scripts.

:::try
1. Create a file, hard-link it, delete the original, and confirm the content survives.
2. Create a symlink, delete its target, and run [[ls -l]] — find the broken link colour.
3. Use [[readlink -f]] on [[/usr/bin/awk]] and on [[/usr/bin/python3]].
4. Move a relative symlink and its target into a new directory together, and confirm it still resolves.
:::`,
      },
    ],
  },
];

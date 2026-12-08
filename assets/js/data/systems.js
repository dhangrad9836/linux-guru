export const modules = [
  /* ------------------------------------------------------------------ */
  {
    id: "permissions",
    title: "Users and permissions",
    blurb:
      "Read mode bits in your sleep, fix \u201cpermission denied\u201d properly, and never chmod 777 anything again.",
    lessons: [
      {
        id: "read-ls-l",
        short: "Reading ls -l",
        title: "Decode a long listing",
        minutes: 7,
        goal: "Look at ten characters and know exactly who can do what, to what.",
        body: `~~~sh
$ ls -l
-rw-r--r-- 1 you devs 2048 Mar  4 10:12 notes.md
drwxr-xr-x 2 you devs 4096 Mar  1 09:30 projects
lrwxrwxrwx 1 you devs    5 Feb  2 10:00 link -> notes.md
~~~

Read the first field as four parts: **type**, then three triplets — owner, group, everyone else.

~~~text
-  rw-  r--  r--
│   │    │    └── other: read only
│   │    └─────── group devs: read only
│   └──────────── owner you: read and write
└──────────────── type: - file, d dir, l symlink, c/b device, s socket, p pipe
~~~

[[r]] read, [[w]] write, [[x]] execute (for directories: enter), [[-]] nothing. Capital [[S]] or [[T]] means the execute bit is set *and* a special bit is on — module 05, lesson 4.

The remaining columns: hard link count, owner, group, size in bytes, modification time, name. [[ls -lh]] makes sizes readable, [[ls -l --time-style=full-iso]] gives exact timestamps, [[stat]] gives everything including octal modes:

~~~sh
$ stat -c '%A %a %U:%G %n' notes.md
-rw-r--r-- 644 you:devs notes.md
~~~

## Directories are not files

The permission letters mean different things:

| permission | on a file | on a directory |
|---|---|---|
| r | read contents | list names ([[ls]]) |
| w | modify contents | create, rename, delete entries |
| x | execute it | enter it and access files inside |

Two consequences that explain most "permission denied" mysteries:

1. To read [[/var/log/app/app.log]] you need [[x]] on [[/var]], [[/var/log]] and [[/var/log/app]] — not just [[r]] on the file. A directory you cannot enter hides everything inside it, even files you own.
2. Deleting a file needs [[w]] on the **directory**, not on the file. That is why you can delete a read-only file in your home directory, and why [[/tmp]] needs the sticky bit.

~~~sh
$ namei -l /var/log/nginx/access.log
f: /var/log/nginx/access.log
drwxr-xr-x root root /
drwxr-xr-x root root var
drwxr-xr-x root root log
drwxr-xr-x root adm  nginx
-rw-r----- root adm  access.log
~~~

[[namei -l]] shows the permissions of every hop in a path. When a service "cannot read" its own config, this is the first command to run.

:::try
1. Run [[ls -l /etc]] and identify three files only root can write.
2. Run [[namei -l]] on a file inside your home and trace every directory.
3. Create a directory with [[chmod 700 secret]] and confirm another user (or [[sudo -u nobody ls secret]]) cannot list it.
4. Check the mode of [[/tmp]] and explain the trailing [[t]].
:::`,
      },
      {
        id: "chmod",
        short: "chmod",
        title: "chmod: set modes on purpose",
        minutes: 8,
        goal: "Translate between octal, symbolic and real-world intent, and know when -R is a mistake.",
        body: `Each triplet is three bits: read 4, write 2, execute 1. Add them.

~~~text
7 = rwx    6 = rw-    5 = r-x    4 = r--    0 = ---
644  -> -rw-r--r--   normal file: you write, everyone reads
600  -> -rw-------   private file: SSH keys, tokens, .env
755  -> -rwxr-xr-x   program or directory: everyone can use, only you change
700  -> -rwx------   private directory
775  -> -rwxrwxr-x   shared directory for a group
~~~

~~~sh
$ chmod 644 notes.md          # octal: all three triplets at once
$ chmod 755 deploy.sh
$ chmod 600 ~/.ssh/id_ed25519
$ chmod u+x deploy.sh         # symbolic: owner gets execute
$ chmod go-w notes.md         # remove write from group and other
$ chmod a+r public.txt        # add read for all
$ chmod -R g+rw shared/       # recursive — think before you type this
~~~

Symbolic mode supports [[u]] (user/owner), [[g]] (group), [[o]] (other), [[a]] (all), and [[+ - =]]. [[=]] sets exactly: [[chmod g=r file]] removes group write and execute.

## +x and scripts

A file is only executable if the bit is set. That is why a downloaded script fails with [[Permission denied]] even though you can read it:

~~~sh
$ ./backup.sh
bash: ./backup.sh: Permission denied
$ chmod +x backup.sh
$ ./backup.sh
~~~

[[bash backup.sh]] works without the bit because bash reads the file itself — and then [[$0]] differs and the shebang is ignored. Always test with [[./script.sh]] so you test what production runs.

## umask and the recursive trap

New files start from a base mode (666 for files, 777 for dirs) minus your **umask**, usually 022:

~~~sh
$ umask
0022
$ touch new.txt && ls -l new.txt
-rw-r--r-- 1 you you 0 ... new.txt     # 666 - 022 = 644
$ umask 077                            # private from now on
~~~

[[chmod -R 755 dir]] is a classic mistake: it makes every file inside executable. Use capital [[X]] instead — it adds execute only where the thing is already executable or is a directory:

~~~sh
$ chmod -R a+rX shared/
~~~

:::warn
[[chmod 777]] is not a fix, it is a way to stop thinking. It makes a file writable by every process on the machine, breaks the security model, and hides the real question: *which user needs access?* Set the owner or group correctly and use 640/660/750.
:::

:::try
1. Create a script, run it without [[+x]], read the error, then fix it.
2. [[touch]] three files and set modes 600, 640, 755. Use [[stat -c '%a %n']] to verify each.
3. Create a shared directory with [[chmod 770]] and add a file with [[chmod 660]].
4. Change umask to 027 and create a file; compare with the default.
:::`,
      },
      {
        id: "users-sudo",
        short: "Users and sudo",
        title: "Users, groups and sudo without fear",
        minutes: 8,
        goal: "Know who you are, what you may do, and how to grant access the way Linux intends.",
        body: `~~~sh
$ whoami                  # your username
$ id                      # uid, gid and every group
uid=1000(you) gid=1000(you) groups=1000(you),27(sudo),100(users)
$ groups                  # group names only
$ who                     # who is logged in
$ last -n 5               # recent logins
~~~

[[/etc/passwd]] lists accounts, one line each — and no, it does not contain passwords:

~~~text
you:x:1000:1000:Your Name:/home/you:/bin/bash
│   │ │    │    │         │           └ shell
│   │ │    │    │         └ home directory
│   │ │    │    └ comment
│   │ │    └ group id
│   │ └ uid
│   └ placeholder for the password
└ username
~~~

Hashed passwords live in [[/etc/shadow]], readable only by root. System accounts ([[www-data]], [[postgres]], [[nobody]]) use [[/usr/sbin/nologin]] so nobody can log in as them — that is normal.

## sudo, precisely

~~~sh
$ sudo apt update             # run one command as root
$ sudo -i                     # a root login shell (careful)
$ sudo -u postgres psql       # run as another user
$ sudo -l                     # what am I allowed to run?
$ sudo !!                     # re-run the previous command with sudo
~~~

[[sudo]] checks [[/etc/sudoers]] and [[/etc/sudoers.d/]]. Edit those with [[sudo visudo]] only — it validates syntax before saving, and a broken sudoers file can lock you out of root entirely.

Granting a person admin rights is a group membership, not a password:

~~~sh
$ sudo usermod -aG sudo alice     # Debian/Ubuntu; wheel on Fedora/RHEL
$ sudo useradd -m -s /bin/bash bob
$ sudo passwd bob
$ sudo deluser bob                # Debian/Ubuntu (userdel elsewhere)
~~~

[[-aG]] means **append** to the group list. Plain [[-G]] *replaces* it and silently removes every other group — a real outage waiting to happen. Nothing changes for a user's existing sessions; they must log out and back in (or [[newgrp]]).

[[sudo]] is logged. When something changed on a server and nobody admits it, [[/var/log/auth.log]] has the receipts.

:::note
Work as root only when the task is genuinely administrative. Running your build, npm or editor as root creates root-owned files in your home directory that you then cannot modify without sudo — a self-inflicted wound that costs more time than it ever saves.
:::

:::try
1. Run [[id]] and find your uid and groups.
2. [[sudo -l]] and read what you are permitted to do.
3. Create a test group with [[sudo groupadd testers]], add yourself with [[usermod -aG testers $USER]], then check [[groups]] in a new login shell.
4. Try reading [[/etc/shadow]] without sudo, then with it.
:::`,
      },
      {
        id: "special-bits",
        short: "Special bits and ACLs",
        title: "Shared folders: setuid, setgid, sticky and ACLs",
        minutes: 7,
        goal: "Build a directory several people can write to without stepping on each other.",
        body: `Three extra bits sit outside the nine you already know.

## setuid — run as the file's owner

~~~sh
$ ls -l /usr/bin/passwd
-rwsr-xr-x 1 root root ... /usr/bin/passwd
~~~

The [[s]] in the owner's execute position means "run this program as root". [[passwd]] needs it to write to [[/etc/shadow]], which only root can touch. [[sudo]] itself is setuid root. It is powerful and dangerous: a setuid bug is a local privilege escalation, so use [[sudo]] for admin tasks rather than hand-setting setuid on your own scripts.

## setgid — inherit the group

On a file, setgid runs it with the file's group. On a **directory**, it makes new files inherit the directory's group instead of the creator's primary group — exactly what a shared project folder needs.

~~~sh
$ sudo mkdir /srv/project
$ sudo chgrp devs /srv/project
$ sudo chmod 2775 /srv/project     # 2 = setgid
$ ls -ld /srv/project
drwxrwsr-x 2 root devs ... /srv/project
~~~

Now every file created inside by a member of [[devs]] is group-owned by [[devs]] and group-writable, so colleagues can collaborate. Add [[umask 002]] (or [[umask 0002]]) in their shells so new files are group-writable too.

## sticky — only the owner deletes

[[/tmp]] is world-writable, so anyone could delete anyone's temp files… except it carries the sticky bit:

~~~sh
$ ls -ld /tmp
drwxrwxrwt 21 root root ... /tmp
$ chmod +t shared-dir        # 1777
~~~

With [[t]], a user may only delete or rename files they own. Any shared writable directory should be [[1777]], never plain [[777]].

## ACLs — when one group is not enough

~~~sh
$ sudo setfacl -m u:alice:rx /srv/reports
$ sudo setfacl -m g:analysts:rwx /srv/reports
$ getfacl /srv/reports
$ sudo setfacl -R -m g:analysts:rwX /srv/reports
$ sudo setfacl -d -m g:analysts:rwX /srv/reports   # defaults for new files
~~~

[[d:]] sets default ACLs that new files inherit. [[ls -l]] shows a [[+]] after the mode when an ACL is present — do not ignore it, it means the mode string is not the whole story.

| need | answer |
|---|---|
| one user needs access | ACL for that user |
| a team collaborates in a folder | group + [[2775]] + [[umask 002]] |
| anyone may create files, only owners delete theirs | [[1777]] |
| a command must run as root | [[sudo]], not setuid |

:::try
1. Create [[/srv/shared]] owned by a group you are in, mode [[2775]], and confirm new files inherit the group.
2. Create a [[1777]] directory and check that [[t]] appears in [[ls -ld]].
3. Add an ACL granting read to [[nobody]] on one file and see the [[+]] in [[ls -l]].
4. Run [[getfacl /tmp]] and read the default entries.
:::`,
      },
    ],
  },

  /* ------------------------------------------------------------------ */
  {
    id: "processes",
    title: "Processes and services",
    blurb:
      "See what the machine is doing, stop things cleanly, keep jobs alive after you disconnect, and read the logs.",
    lessons: [
      {
        id: "ps-top",
        short: "ps and top",
        title: "See what is running",
        minutes: 7,
        goal: "Find the process eating the CPU, read the load average, and understand PID and PPID.",
        body: `Every running program is a **process** with a PID. Every process has a parent (PPID) except the first one, [[systemd]], which is PID 1.

~~~sh
$ ps aux                          # every process, BSD style
$ ps -ef                          # every process, System V style
$ ps aux --sort=-%cpu | head -6
$ ps -eo pid,ppid,pcpu,pmem,etime,cmd --sort=-pcpu | head
$ ps -p 1234 -o pid,cmd           # one process
$ pgrep -af python                # find by name, show the command line
$ pstree -p | head                # the process family tree
~~~

Columns that matter in [[ps aux]]: [[%CPU]] and [[%MEM]] (averages since start, not instantaneous), [[RSS]] (resident memory in KB), [[STAT]] ([[S]] sleeping, [[R]] running, [[Z]] zombie, [[D]] blocked on I/O), [[TIME]] (total CPU time) and [[START]].

## top and htop

~~~sh
$ top
$ htop          # nicer, needs: sudo apt install htop
~~~

In [[top]]: [[P]] sort by CPU, [[M]] sort by memory, [[k]] kill a PID, [[1]] expand per-core CPU, [[q]] quit. The header is the interesting part:

~~~text
load average: 0.42, 0.65, 0.71    1-minute, 5-minute, 15-minute
Tasks: 214 total, 2 running
%Cpu(s):  3.4 us,  1.1 sy, 95.2 id
MiB Mem :  15840 total,  2104 free,  6431 used,  7305 buff/cache
~~~

Load average counts processes that are runnable **or** stuck in uninterruptible I/O. Compare it with your core count ([[nproc]]): 4.0 on a 4-core box is fully busy; 4.0 on a 32-core box is idle. High load with low CPU usually means a disk or network wait.

[[buff/cache]] is not "used" in the way task manager taught you — Linux uses spare memory for caching and gives it back on demand. Judge memory pressure by [[available]], and [[swap]] activity.

~~~sh
$ free -h
$ uptime           # load average alone
$ vmstat 1 5       # 5 samples, one second apart
$ nproc
~~~

## Zombies and orphans

A **zombie** ([[Z]]) has finished but its parent has not collected the exit status. It uses no CPU or memory; it only occupies a PID. You cannot kill a zombie — you fix the parent, or restart it. An **orphan** is a process whose parent died; it is re-parented to PID 1, which is normal and fine.

:::try
1. Run [[ps aux | wc -l]] to count processes, then [[ps aux --sort=-%mem | head -4]] to find the hungriest.
2. Run [[sleep 300]] in one tab and find it with [[pgrep -af sleep]].
3. Watch its parent: [[ps -o pid,ppid,cmd -p $(pgrep -f "sleep 300")]].
4. Open [[top]], press [[1]], then [[M]], then [[q]].
:::`,
      },
      {
        id: "signals",
        short: "Signals and kill",
        title: "Stop things properly: signals and kill",
        minutes: 7,
        goal: "Interrupt, terminate and force-kill the right process — and nothing else.",
        body: `Signals are the kernel's way of telling a process something happened. [[kill]] sends one by PID; the name is historic.

~~~sh
$ kill 1234            # SIGTERM: please shut down
$ kill -TERM 1234      # same thing, explicit
$ kill -9 1234         # SIGKILL: kernel removes it now
$ kill -HUP 1234       # often means "reload your config"
$ kill -l              # list every signal
~~~

The difference between 15 and 9 is the whole point:

- **SIGTERM (15)** is a request. The program can catch it, finish writing, close files, flush the database and exit cleanly. Always try this first.
- **SIGKILL (9)** cannot be caught or ignored. The kernel destroys the process immediately. Open files may be half-written, temp files left behind, database transactions unresolved.

:::warn
Never lead with [[kill -9]]. If a database or build tool is killed mid-write, you get corruption or a lock file that blocks every later attempt. Send TERM, wait a few seconds, check with [[ps -p PID]], only then escalate.
:::

## Find, then kill

~~~sh
$ pgrep -af "python.*worker"     # -a shows the full command, -f matches args
$ pkill -TERM -f "python.*worker"
$ killall node                   # by exact process name
$ kill -0 1234                   # probe: exit 0 if the PID exists and is yours
$ wait $PID                      # in scripts: block until it finishes
~~~

[[pkill -f]] matches the entire command line, which includes your own shell if the pattern appears in it. That is how people kill their own terminal. Run [[pgrep -af]] with the same pattern first and read the list.

## Freeing a port

"Address already in use" is the most common service error:

~~~sh
$ ss -lptn 'sport = :8000'
State  Recv-Q Send-Q Local Address:Port Peer Address:Port Process
LISTEN 0      128    0.0.0.0:8000       0.0.0.0:*         users:(("python3",pid=4321,fd=3))
$ kill 4321
~~~

Or in one line: [[kill $(lsof -t -i:8000)]] — [[lsof -t]] prints only the PID.

## What Ctrl+C actually does

[[Ctrl+C]] sends SIGINT to the foreground process group. [[Ctrl+Z]] sends SIGTSTP, which **suspends** the process — it does not stop it or free the port. Use [[jobs]] to see it and [[kill %1]] to end it (module 06, lesson 3).

:::try
1. Run [[sleep 600]], find it with [[pgrep -af sleep]], kill it with SIGTERM.
2. Run [[sleep 600]] again, suspend with [[Ctrl+Z]], run [[jobs]], then [[kill %1]].
3. Start a web server on port 8000, then find and free the port with [[ss]] and [[lsof]].
4. Read the first lines of [[kill -l]] and pick out SIGINT, SIGTERM, SIGKILL, SIGHUP.
:::`,
      },
      {
        id: "jobs-nohup",
        short: "Jobs and nohup",
        title: "Background jobs that survive logout",
        minutes: 7,
        goal: "Run long tasks, move them between foreground and background, and keep them alive after SSH closes.",
        body: `A job is a process the *shell* is tracking. [[&]] starts one in the background:

~~~sh
$ ./train.sh > train.log 2>&1 &
[1] 48213
$ jobs -l
[1]+ 48213 Running    ./train.sh > train.log 2>&1 &
$ fg %1                  # bring it back to the foreground
$ bg %1                  # resume a suspended job in the background
~~~

The sequence you will actually use: start a long command, realise it is slow, press [[Ctrl+Z]] to suspend it, then [[bg]] to resume it in the background. The work continues; you get your prompt back.

## Why SSH kills your job

When your terminal session ends, the shell sends **SIGHUP** ("hang up") to its jobs, and the default action for SIGHUP is to die. That is why a two-hour upload vanishes when your laptop sleeps.

~~~sh
$ nohup ./long-job.sh > job.log 2>&1 &
$ disown -h %1            # or: detach an existing job from the shell
$ setsid ./job.sh &       # fully detach: new session, no controlling terminal
$ ps -o pid,ppid,cmd -p 48213
~~~

[[nohup]] makes the process ignore SIGHUP and redirects output to [[nohup.out]] if you do not redirect it yourself. Always redirect explicitly so you know where the log is.

[[disown]] removes the job from the shell's table, so the shell will not signal it on exit. It is the least intrusive option for something already running.

## Check on it later

~~~sh
$ tail -f job.log
$ ps -p 48213 -o pid,etime,pcpu,cmd
$ echo $? >/dev/null
~~~

[[etime]] is elapsed time — the fastest way to see whether a job has been running for the two hours you expected or the two days you feared.

:::note
[[nohup]] keeps a process alive but gives you no way to look at its terminal again. For anything you need to re-enter — an interactive session, a REPL, a long build you want to watch — use [[tmux]] instead (module 09, lesson 5). It survives disconnects and lets you reattach.
:::

:::try
1. Start [[sleep 120 &]], check [[jobs -l]], then [[kill %1]].
2. Start a background [[ping]] to a host, log it to a file, [[tail -f]] the log, then [[fg]] and [[Ctrl+C]] it.
3. Start [[nohup sleep 300 > /tmp/sleep.log 2>&1 &]] and confirm with [[ps]] that its PPID is 1 after you run [[disown]].
4. Explain out loud why [[Ctrl+Z]] then closing the terminal still kills the job.
:::`,
      },
      {
        id: "systemd",
        short: "systemd and logs",
        title: "Services and logs: systemctl and journalctl",
        minutes: 9,
        goal: "Start, enable and debug a long-running service, and read its logs from the source of truth.",
        body: `On any normal Linux server, [[systemd]] is PID 1 and it supervises **units**: services, timers, mounts, sockets. You will use this every time you deploy something.

~~~sh
$ systemctl status nginx
$ sudo systemctl start nginx
$ sudo systemctl stop nginx
$ sudo systemctl restart nginx
$ sudo systemctl reload nginx       # re-read config without dropping connections
$ sudo systemctl enable nginx       # start at boot
$ sudo systemctl disable nginx
$ systemctl is-active nginx
$ systemctl list-units --type=service --state=running
$ systemctl --failed
~~~

[[start]] is now; [[enable]] is at boot. A service can be running but not enabled, and enabled but not running — check both when "it works, but not after a reboot".

[[reload]] asks the service to re-read its configuration; [[restart]] kills and starts it. For web servers, reload is almost always what you want: no dropped requests. Not every unit implements reload, and systemd will tell you if it does not.

## Writing a unit

~~~ini
# /etc/systemd/system/myapp.service
[Unit]
Description=My app
After=network.target

[Service]
User=deploy
WorkingDirectory=/srv/myapp
ExecStart=/srv/myapp/venv/bin/python app.py
Restart=on-failure
RestartSec=3
Environment="APP_ENV=production"
EnvironmentFile=/etc/myapp.env

[Install]
WantedBy=multi-user.target
~~~

~~~sh
$ sudo systemctl daemon-reload      # after creating or editing a unit file
$ sudo systemctl enable --now myapp
~~~

[[Restart=on-failure]] is the single most useful line: the service comes back if it crashes. Pair it with logs, or it will crash-loop quietly.

## Logs

[[journalctl]] reads the systemd journal, which collects stdout/stderr from services plus kernel and boot messages.

~~~sh
$ journalctl -u nginx -n 50          # last 50 lines for one unit
$ journalctl -u myapp -f             # follow live; Ctrl+C to stop
$ journalctl -u myapp --since "10 min ago"
$ journalctl -u myapp --since today -p err
$ journalctl -b -1                  # previous boot
$ journalctl -k                     # kernel messages (dmesg)
$ journalctl --disk-usage
$ sudo journalctl --vacuum-time=7d  # keep a week
~~~

[[-p err]] filters by priority (emerg, alert, crit, err, warning, notice, info, debug), so you see failures without scrolling through thousands of info lines.

On systems without systemd — containers, WSL, some cloud images — services are started by something else and logs land in files under [[/var/log]]. [[systemctl]] saying "System has not been booted with systemd" tells you exactly that, not that the command is wrong.

:::try
1. Run [[systemctl status ssh]] (or [[sshd]]) and identify the loaded unit file and its PID.
2. Follow its journal for a minute: [[journalctl -u ssh -f]].
3. Look at failed units: [[systemctl --failed]].
4. Write the unit file above to [[/tmp]] (do not install it), then explain each directive.
:::`,
      },
    ],
  },
];

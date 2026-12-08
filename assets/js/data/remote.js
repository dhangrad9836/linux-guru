export const modules = [
  /* ------------------------------------------------------------------ */
  {
    id: "network",
    title: "Network and remote work",
    blurb:
      "Debug connections, call APIs from the terminal, log into servers with keys, move files safely, and keep sessions alive.",
    lessons: [
      {
        id: "network-basics",
        short: "ip, DNS, ports",
        title: "Addresses, DNS and open ports",
        minutes: 8,
        goal: "Answer \u201cwhy can\u2019t I reach it?\u201d in five commands instead of five guesses.",
        body: `~~~sh
$ ip -brief address          # interfaces and IPs
$ ip route                   # routing table, default gateway
$ ping -c 3 1.1.1.1          # is the network alive at all?
$ ping -c 3 example.com      # does DNS work?
$ dig +short example.com     # what does DNS say?
$ hostname -I                # this machine's addresses
$ cat /etc/hosts             # local overrides, checked before DNS
~~~

The order of diagnosis matters: address, route, reachability, name resolution, port, application. Each step isolates one layer, so you stop guessing.

If [[ping 1.1.1.1]] works but [[ping example.com]] fails, DNS is broken, not the network. If both fail, check [[ip route]] for a default gateway. [[/etc/hosts]] is consulted before DNS, which is why an entry there can "fix" a name for you and confuse the next person.

## Ports

A server **listens** on a port; a client **connects** to it.

~~~sh
$ ss -tulpn
Netid State  Local Address:Port   Process
tcp   LISTEN 127.0.0.1:5432       users:(("postgres",pid=911))
tcp   LISTEN 0.0.0.0:80           users:(("nginx",pid=1204))
tcp   LISTEN 0.0.0.0:22           users:(("sshd",pid=802))
$ ss -lptn 'sport = :8000'
$ lsof -i :8000
~~~

[[-t]] TCP, [[-u]] UDP, [[-l]] listening only, [[-p]] process, [[-n]] numeric (do not resolve names — faster and unambiguous).

The bind address is the thing people misread:

- **127.0.0.1:8000** — reachable only from this machine. Perfect for a dev server, invisible to the world.
- **0.0.0.0:8000** — every interface. That is how a dev server becomes accidentally public on a VPS.
- **::1 / [::]** — the IPv6 equivalents.

So "the server is running but I cannot reach it from my laptop" is usually a process bound to [[127.0.0.1]]. Make it bind [[0.0.0.0]] (and then use a firewall), not the other way round.

## Is the service actually answering?

~~~sh
$ curl -sS -m 5 -I http://127.0.0.1:8080/
$ nc -zv 127.0.0.1 8080        # is the port open at all?
$ traceroute example.com       # where the path dies (needs sudo or mtr)
$ mtr example.com              # live traceroute, best tool for "slow network"
~~~

"Connection refused" means nothing is listening on that port, or a firewall is rejecting. "Connection timed out" usually means a firewall is dropping packets. They point at completely different fixes.

:::note
Never expose a development server on [[0.0.0.0]] on a cloud machine. It is on the public internet within seconds, and scanners find new ports in minutes. Bind loopback and use an SSH tunnel (lesson 3) when you need to look at it from your laptop.
:::

:::try
1. Print your interfaces and default routes.
2. Resolve a domain with [[dig +short]] and compare with [[getent hosts]].
3. List listening TCP ports and identify which ones are loopback-only.
4. Start a server on [[127.0.0.1:8000]] and prove that only [[127.0.0.1]] can reach it.
:::`,
      },
      {
        id: "curl",
        short: "curl",
        title: "curl: talk to APIs without a browser",
        minutes: 9,
        goal: "Send requests, read status codes, post JSON and script against an API.",
        body: `[[curl]] is the terminal's HTTP client. With [[jq]] from module 04 it becomes a complete API console.

~~~sh
$ curl https://api.github.com            # response body only
$ curl -i https://example.com             # headers and body
$ curl -s https://api.github.com | jq .   # quiet + pretty JSON
$ curl -sS -f https://example.com         # fail on 4xx/5xx, still show errors
$ curl -L https://example.com             # follow redirects
$ curl -o page.html https://example.com   # save to a file
$ curl -O https://example.com/file.tar.gz # save with the remote name
~~~

[[-s]] silences the progress meter; add [[-S]] so real errors still print. [[-f]] makes curl exit non-zero on an HTTP error — essential in scripts, because otherwise a 500 response looks like success.

## Status codes and timing

~~~sh
$ curl -s -o /dev/null -w '%{http_code} %{time_total}s\\n' https://example.com
200 0.183s
$ curl -s -o /dev/null -w '%{http_code}\\n' http://127.0.0.1:8000/health
~~~

[[-w]] prints a template after the transfer. This one-liner is the fastest health check there is, and it works in a loop or a cron job.

## Sending data

~~~sh
$ curl -X POST http://localhost:8000/items \\
    -H 'Content-Type: application/json' \\
    -d '{"name":"widget","qty":3}'

$ curl -X PUT http://localhost:8000/items/1 -H 'Content-Type: application/json' -d @item.json
$ curl -X DELETE http://localhost:8000/items/1
$ curl -u user:password https://api.example.com/private
$ curl -H "Authorization: Bearer $TOKEN" https://api.example.com/me
~~~

[[-d @file]] reads the body from a file, which keeps quoting sane. [[-H]] can be repeated. [[-u]] sends basic auth; for bearer tokens prefer a header so the token does not appear in shell history or [[ps]].

:::warn
A token on the command line is visible in [[ps]] and in [[~/.bash_history]]. For real work, put it in an environment variable and [[export TOKEN=...]], or better, a [[600]] file you read at runtime. [[curl -K config]] can also read options from a file.
:::

## Debugging

~~~sh
$ curl -v https://api.example.com          # request and response, TLS, redirects
$ curl --resolve api.example.com:443:127.0.0.1 https://api.example.com  # test against local
$ curl -k https://self-signed.local        # skip certificate check — dev only
$ curl --max-time 6 --connect-timeout 2 https://slow.example.com
~~~

[[-v]] tells you whether the request was even sent, which separates DNS/TLS problems from application problems. [[--max-time]] prevents a script from hanging forever — always set it in automation.

:::try
1. Fetch a public API and pretty-print it with [[jq]].
2. Print only the status code of three different URLs with [[-w]].
3. Start a local server and POST JSON to it, then GET the result.
4. Reproduce a 404 with and without [[-f]] and compare exit codes with [[echo $?]].
:::`,
      },
      {
        id: "ssh",
        short: "ssh",
        title: "ssh: keys, config and tunnels",
        minutes: 10,
        goal: "Log into servers without passwords, alias them, and reach private services safely.",
        body: `~~~sh
$ ssh user@203.0.113.10
$ ssh -p 2222 user@host
$ ssh user@host 'df -h'        # run one command and return
$ ssh -v user@host             # debug: which key, which stage failed
~~~

Passwords over SSH are a fallback. Keys are the norm, and keys plus a config file are what make remote work pleasant.

## Create and install a key

~~~sh
$ ssh-keygen -t ed25519 -C "you@laptop"
$ ls -l ~/.ssh/
-rw------- 1 you you  411 id_ed25519       # private: never share
-rw-r--r-- 1 you you  100 id_ed25519.pub   # public: copy this to servers
$ ssh-copy-id user@203.0.113.10
~~~

[[ssh-copy-id]] appends the public key to [[~/.ssh/authorized_keys]] on the server. Permissions must be strict or sshd refuses it: [[~/.ssh]] as 700, private keys and [[authorized_keys]] as 600. The error "bad permissions" is exact — sshd will tell you what to fix.

The passphrase protects the private key at rest. [[ssh-agent]] means you type it once per session:

~~~sh
$ eval "$(ssh-agent -s)"
$ ssh-add ~/.ssh/id_ed25519
$ ssh-add -l
~~~

Modern desktops start the agent for you; on a server you usually do not need one.

## A config file you will actually use

~~~text
# ~/.ssh/config        chmod 600
Host web
  HostName 203.0.113.10
  User deploy
  Port 2222
  IdentityFile ~/.ssh/id_ed25519
  ServerAliveInterval 60

Host db
  HostName 10.0.0.15
  User ubuntu
  ProxyJump web
~~~

Now [[ssh web]] and [[scp file web:/srv/]] work, and [[ProxyJump]] reaches a private machine through a bastion without a manual second hop.

## Tunnels

Forward a remote port to your laptop — the safe way to look at a dev server on a VPS:

~~~sh
$ ssh -L 5432:localhost:5432 db      # localhost:5432 -> db's postgres
$ ssh -N -f -L 8000:localhost:8000 web   # background tunnel, no shell
$ ssh -R 9000:localhost:3000 web     # reverse: expose your laptop's 3000 on web:9000
~~~

[[-L]] is local forwarding, [[-R]] is remote forwarding, [[-D]] is a SOCKS proxy. [[-N]] means "do not run a command", [[-f]] means "go to background". Keep the tunnel in one terminal and watch its output; silent tunnels that stopped working are a common time sink.

:::warn
Keys are identities. Never copy a private key to another machine, never commit it, never paste it in chat. Generate a new key per device and remove the public key from [[authorized_keys]] when a device is retired.
:::

:::try
1. Generate an ed25519 key and inspect the public one.
2. Add a [[Host]] entry to [[~/.ssh/config]] and connect with the short name.
3. Open a tunnel from a local port to a service on a remote host.
4. Break permissions on [[authorized_keys]] (chmod 644) and read the server's complaint, then fix it.
:::`,
      },
      {
        id: "rsync",
        short: "scp and rsync",
        title: "Copy files to and from servers",
        minutes: 8,
        goal: "Move files reliably, understand rsync's trailing slash, and never delete the wrong directory.",
        body: `~~~sh
$ scp report.pdf web:/srv/reports/
$ scp -r src/ web:/srv/app/
$ scp web:/var/log/nginx/error.log ./
$ rsync -avz src/ web:/srv/app/
~~~

[[scp]] is fine for single files. For anything repeated, large or resumable, use [[rsync]]: it transfers only differences, survives interruptions, and can mirror deletions.

## The trailing slash

This is the rule that trips up everyone:

~~~text
rsync -av src/  dest/     -> dest/ gets the CONTENTS of src
rsync -av src   dest/     -> dest/ gets a directory named src
~~~

So [[rsync -a build/ web:/srv/app/]] publishes the build output, while [[rsync -a build web:/srv/app/]] creates [[/srv/app/build]]. With [[--delete]], the wrong one can remove your deployment.

## The flags that matter

~~~sh
$ rsync -avz --progress big.iso web:/data/
$ rsync -avz --dry-run --delete build/ web:/srv/app/    # rehearse first
$ rsync -avz --exclude node_modules --exclude .git . web:/srv/app/
$ rsync -avz --partial --append-verify big.iso web:/data/
$ rsync -avz -e "ssh -p 2222" src/ web:/srv/
$ rsync -avn src/ web:/srv/                              # -n = dry run shorthand
~~~

[[-a]] archive (recursive, preserve permissions, times, symlinks), [[-v]] verbose, [[-z]] compress in transit, [[--progress]] per-file progress. [[--dry-run]] prints what would happen without touching anything — use it every time before [[--delete]].

[[--delete]] makes the destination an exact mirror: files missing from the source are removed. That is correct for deployments and catastrophic for a backup where you deleted something locally by accident.

:::note
For one-off local copies [[cp -a]] is simpler; for syncing a working tree to a server, [[rsync]] with [[--exclude .git --exclude node_modules]] is the standard. Add [[--checksum]] when timestamps lie (some build systems rewrite them) and [[--itemize-changes]] ([[-i]]) when you want to know exactly what changed.
:::

:::try
1. Copy a directory to a remote path with and without a trailing slash, and compare the results with [[ssh host ls]].
2. Run [[rsync -avn]] against a local copy and read the dry-run output.
3. Sync a folder excluding [[.git]] and [[node_modules]].
4. Practise [[--delete]] on two scratch directories until you can predict the result.
:::`,
      },
      {
        id: "tmux",
        short: "tmux",
        title: "tmux: sessions that survive disconnects",
        minutes: 8,
        goal: "Keep work running on a server, split your terminal, and reattach from anywhere.",
        body: `SSH closes, laptops sleep, Wi-Fi drops. [[tmux]] runs a terminal session on the **server**, so your work does not care.

~~~sh
$ tmux new -s work          # new named session
$ tmux ls                   # list sessions
$ tmux attach -t work       # reconnect (or: tmux a -t work)
$ tmux kill-session -t work
$ tmux new -s logs -d       # create detached, run something, leave
~~~

Inside tmux, everything starts with the **prefix**, [[Ctrl+b]], then a key:

~~~text
Ctrl+b  d      detach (session keeps running)
Ctrl+b  c      new window        Ctrl+b n / p   next / previous window
Ctrl+b  0..9   jump to window
Ctrl+b  %      split vertically  Ctrl+b "       split horizontally
Ctrl+b  arrow  move between panes    Ctrl+b z   zoom a pane
Ctrl+b  [      scroll mode (q to exit)
Ctrl+b  x      kill pane        Ctrl+b ,   rename window
~~~

## The workflow it enables

~~~sh
$ ssh web
$ tmux new -s deploy
# start the migration, watch it, then:
Ctrl+b d
$ exit
# later, from anywhere:
$ ssh web -t 'tmux attach -t deploy'
~~~

That is the whole idea: the session lives on the server, independent of your connection. A two-hour data import, a training run, a long build — start it in tmux and stop worrying about your laptop lid.

[[nohup]] keeps a process alive but gives you no way back into its terminal. tmux gives you the terminal itself.

## Make it pleasant

~~~text
# ~/.tmux.conf
set -g mouse on
set -g history-limit 50000
set -g base-index 1
setw -g pane-base-index 1
set -g status-style "bg=#111111,fg=#cccccc"
bind | split-window -h
bind - split-window -v
~~~

Reload with [[tmux source-file ~/.tmux.conf]]. [[set -g mouse on]] alone converts most people: scrolling and pane selection with the mouse, no key chords to memorise first.

:::note
tmux sessions die with the machine, not with your connection. On a reboot they are gone — for work that must survive reboots, use a systemd service (module 06, lesson 4).
:::

:::try
1. Create a session, run [[sleep 600]], detach, list sessions, reattach.
2. From a second terminal, attach to the same session and watch both windows mirror it.
3. Split panes and run [[tail -f]] in one and commands in the other.
4. Add [[set -g mouse on]] to [[~/.tmux.conf]] and reload.
:::`,
      },
    ],
  },

  /* ------------------------------------------------------------------ */
  {
    id: "ops",
    title: "Everyday ops and data",
    blurb:
      "Packages, disks, archives, scheduled jobs, git and SQLite — the last mile between a laptop and a real system.",
    lessons: [
      {
        id: "packages",
        short: "Package managers",
        title: "Install software the right way",
        minutes: 7,
        goal: "Use apt with confidence, translate to other distros, and stop installing from random tarballs.",
        body: `~~~sh
$ sudo apt update                  # refresh the package index — do this first
$ sudo apt upgrade                 # upgrade installed packages
$ apt search ripgrep               # find packages
$ apt show ripgrep                 # details, dependencies, size
$ sudo apt install ripgrep         # install
$ sudo apt remove ripgrep          # remove, keep config
$ sudo apt purge ripgrep           # remove including config
$ sudo apt autoremove              # drop unused dependencies
$ apt list --installed | grep nginx
$ dpkg -L nginx                    # files installed by a package
$ dpkg -S /usr/bin/curl            # which package owns this file
~~~

[[update]] refreshes the list of what is available; [[upgrade]] installs newer versions. Running [[install]] on a stale index is how you get "package not found" for something that plainly exists.

## Other distros, same ideas

| task | Debian/Ubuntu | Fedora/RHEL | Arch |
|---|---|---|---|
| refresh index | [[apt update]] | [[dnf check-update]] | [[pacman -Sy]] |
| install | [[apt install pkg]] | [[dnf install pkg]] | [[pacman -S pkg]] |
| remove | [[apt remove pkg]] | [[dnf remove pkg]] | [[pacman -R pkg]] |
| search | [[apt search term]] | [[dnf search term]] | [[pacman -Ss term]] |
| upgrade all | [[apt upgrade]] | [[dnf upgrade]] | [[pacman -Syu]] |
| file owner | [[dpkg -S file]] | [[rpm -qf file]] | [[pacman -Qo file]] |

Two cross-distro packages deserve their own mention: [[snap]] and [[flatpak]] ship self-contained apps; [[pip]]/[[npm]]/[[cargo]] install language libraries into your user space. Prefer your distro's package when one exists — it gets security updates with everything else.

## When there is no package

Build from source only when you must, and install to [[/usr/local]] so it does not fight the package manager:

~~~sh
$ ./configure --prefix=/usr/local && make -j"$(nproc)" && sudo make install
~~~

Keep a note of what you installed this way. Six months later, "why is this binary here?" is answered only by that note — or by [[dpkg -S]] failing in a suspicious way.

:::warn
Avoid piping a download straight into a shell: [[curl ... | sudo bash]] executes whatever the server sends today. Download, read it, then run it. The same caution applies to adding third-party apt repositories — they become a trusted software source for the whole machine.
:::

:::try
1. Search for a tool you use, read [[apt show]], install it, then find its files with [[dpkg -L]].
2. Identify which package owns [[/usr/bin/ssh]].
3. Remove a package you installed and check that its config survived (then purge it).
4. Compare [[apt list --installed | wc -l]] before and after a small install.
:::`,
      },
      {
        id: "disks",
        short: "Disk space",
        title: "When the disk is full: df, du and friends",
        minutes: 7,
        goal: "Find what is eating the disk, free it safely, and notice inode exhaustion before it pages you.",
        body: `Two different problems look identical: the filesystem is full, or it has no inodes left (too many small files). Both make writes fail.

~~~sh
$ df -h                       # space per filesystem
Filesystem      Size  Used Avail Use% Mounted on
/dev/nvme0n1p2  468G  421G   24G  95% /
$ df -i                       # inodes per filesystem
$ du -sh /var/log             # total size of one directory
$ du -h --max-depth=1 /var | sort -h | tail -5
$ du -ah . | sort -h | tail -10    # biggest files here
$ ncdu /var                   # interactive, best tool for this job
~~~

[[df]] asks the kernel what is mounted and how full it is. [[du]] walks directories and adds up file sizes. They disagree legitimately: a deleted file still held open by a process counts in [[df]] but not in [[du]].

## The deleted-but-still-open file

~~~sh
$ sudo lsof +L1              # files with link count 0 = deleted, still open
$ sudo lsof +L1 | sort -k7 -n | tail
$ sudo kill -HUP <pid>        # or restart the process
~~~

This is the classic production mystery: you deleted a 40 GB log, [[df]] still says 95%, because the process writing it kept the file handle. Truncating a live log is kinder: [[sudo truncate -s 0 /var/log/app.log]] or [[: > file]] as root.

## Filesystems and mounts

~~~sh
$ lsblk                       # block devices and mount points
$ lsblk -f                    # with filesystem types and UUIDs
$ mount | column -t
$ findmnt /                    # what backs this path
$ sudo mount /dev/sdb1 /mnt/data
$ sudo umount /mnt/data
$ df -h /mnt/data
~~~

[[lsblk]] is the modern replacement for [[fdisk -l]] for inspection. Mounting is temporary; to persist it you edit [[/etc/fstab]] — and a mistake there can prevent boot, so always test with [[sudo mount -a]] before rebooting.

## Free space sensibly

~~~sh
$ sudo journalctl --vacuum-time=7d
$ sudo apt clean
$ docker system prune -af --volumes     # if you use Docker: read it first
$ find /tmp -type f -mtime +7 -delete
$ sudo du -xhd1 / | sort -h | tail
~~~

[[du -x]] stays on one filesystem, which is what you want when scanning [[/]] — otherwise it wanders into network mounts and containers. Check with [[df -h]] afterwards; if nothing changed, go back to [[lsof +L1]].

:::try
1. Run [[df -h]] and identify your fullest filesystem and its mount point.
2. Find the five largest directories under [[/var]] with [[du]] and [[sort]].
3. Check inode usage with [[df -i]].
4. Find deleted-but-open files with [[sudo lsof +L1]], if any exist.
:::`,
      },
      {
        id: "archives",
        short: "Archives and hashes",
        title: "tar, compression and checksums",
        minutes: 7,
        goal: "Pack and unpack archives without looking up the flags every time, and verify a download is intact.",
        body: `[[tar]] looks cryptic because its flags are old, but there is a pattern: one letter for the action, then modifiers.

~~~sh
$ tar -czf backup.tar.gz dir/       # c = create, z = gzip, f = file
$ tar -xzf backup.tar.gz            # x = extract
$ tar -tzf backup.tar.gz | head     # t = list, do this before extracting
$ tar -xzf archive.tar.gz -C /tmp   # extract somewhere else
$ tar -czf app.tar.gz --exclude='.git' --exclude='node_modules' .
~~~

[[f]] must come last because it takes the archive name. Many people prefer the long forms — [[tar --create --gzip --file backup.tar.gz dir/]] — which are impossible to misread.

## Modern compression

~~~sh
$ zstd -19 -T0 big.log                # much faster than gzip at similar sizes
$ tar --zstd -cf big.tar.zst dir/
$ zstd -d big.log.zst
$ gzip -k access.log                  # keep the original
$ unzip release.zip -d out/
$ zip -r release.zip dist/
~~~

Rule of thumb: [[.tar.gz]] for portability, [[.zst]] when both ends are modern, [[.zip]] when a non-Linux recipient needs it.

## Checksums

~~~sh
$ sha256sum big.iso
$ sha256sum -c SHA256SUMS             # verify every file listed
$ sha256sum file1 file2 > SHA256SUMS
$ md5sum old.iso                      # legacy; avoid for anything security-related
~~~

A checksum answers "did this arrive intact?" — compare it with the published value. A hash answering "who made this?" is a signature, which is a different, harder problem; checksums from the same server you downloaded from prove very little.

## Large files and splitting

~~~sh
$ split -b 1G big.iso part-
$ cat part-* > big.iso
$ sha256sum big.iso
$ du -h --apparent-size big.iso
~~~

[[split]] exists for upload limits and flaky transfers; [[cat]] concatenates byte-for-byte. Always verify the reassembled file against the original hash.

:::try
1. Create a tarball of [[~/lab]], list it with [[-t]], extract it into [[/tmp]].
2. Make a [[.tar.zst]] and compare sizes with the [[.tar.gz]].
3. Generate [[SHA256SUMS]] for two files and verify with [[-c]].
4. Split a file into 1 MB parts, reassemble and compare hashes.
:::`,
      },
      {
        id: "cron",
        short: "cron and timers",
        title: "Schedule work: cron and systemd timers",
        minutes: 8,
        goal: "Run a job on a schedule, debug why it did nothing, and know when a timer is the better tool.",
        body: `Cron runs commands on a schedule. The format is five fields, and the only trustworthy documentation is [[man 5 crontab]].

~~~text
* * * * *  command
│ │ │ │ │
│ │ │ │ └── day of week   0-7 (0 and 7 are Sunday)
│ │ │ └──── month         1-12
│ │ └────── day of month  1-31
│ └──────── hour          0-23
└────────── minute        0-59
~~~

~~~sh
$ crontab -l                  # list my jobs
$ crontab -e                  # edit (uses $EDITOR)
$ crontab -r                  # remove ALL my jobs — no confirmation
~~~

~~~text
0 3 * * *      /srv/app/backup.sh >> /var/log/backup.log 2>&1
*/15 * * * *   /srv/app/healthcheck.sh
0 9 * * 1-5    /srv/app/report.sh
@reboot        /srv/app/agent --daemon
@daily         /srv/app/cleanup.sh
~~~

[[*/15]] means every 15 minutes. Ranges ([[1-5]]), lists ([[1,15]]) and steps work in every field. Five asterisks means every minute, which is almost never what you meant.

## Why cron "does not work"

Cron runs with a **minimal environment**: no [[~/.bashrc]], a PATH like [[/usr/bin:/bin]], and a different working directory. Three fixes cover nearly every case:

1. Use absolute paths for commands and files.
2. Redirect output to a log — otherwise you have no idea what happened.
3. Test with a schedule of [[* * * * *]] for a minute, watch the log, then set the real schedule.

~~~sh
$ grep CRON /var/log/syslog | tail
$ systemctl status cron        # is the daemon running?
~~~

Cron mail goes to your local mailbox, which nobody reads. Redirecting to a file is not a workaround, it is the correct setup.

## systemd timers

A timer is a unit that starts a service. It is more verbose but gives you logs in the journal, dependencies, random delays and catch-up after downtime.

~~~ini
# /etc/systemd/system/backup.timer
[Unit]
Description=Daily backup

[Timer]
OnCalendar=*-*-* 03:00:00
Persistent=true

[Install]
WantedBy=timers.target
~~~

~~~sh
$ sudo systemctl enable --now backup.timer
$ systemctl list-timers --all
$ journalctl -u backup.service -n 30
~~~

[[Persistent=true]] runs the job on next boot if the machine was off at the scheduled time — cron cannot do that cleanly. [[systemd-analyze calendar "Mon *-*-* 09:00"]] validates and explains an expression before you deploy it.

:::try
1. Write a job that appends the date to [[/tmp/cron-test.log]] every minute, and watch it twice.
2. Break it deliberately by using a relative path, read the log, then fix it.
3. List timers with [[systemctl list-timers --all]].
4. Validate an OnCalendar expression with [[systemd-analyze calendar]].
:::`,
      },
      {
        id: "git",
        short: "git essentials",
        title: "git from the terminal, without fear",
        minutes: 8,
        goal: "Do the daily git loop confidently, read history, and undo the three mistakes everyone makes.",
        body: `Git is not part of Linux, but it is not optional either. These are the commands you will type every day.

~~~sh
$ git status                  # what changed, what is staged
$ git diff                    # unstaged changes
$ git diff --staged           # what you are about to commit
$ git add file.py             # stage one file
$ git add -p                  # stage hunk by hunk — the best habit in git
$ git commit -m "fix: handle empty response"
$ git log --oneline --graph --decorate -n 20
$ git show HEAD~1             # what changed in the previous commit
$ git switch -c feature/login # new branch
$ git switch main             # back to main
$ git pull --rebase           # fetch and replay your commits on top
$ git push -u origin feature/login
~~~

[[git status]] tells you what to do next; read it instead of guessing. [[git add -p]] lets you review each change as you stage it, which keeps commits small and honest.

## The three mistakes

**Committed to the wrong branch.** Move the commit, do not rewrite history:

~~~sh
$ git log --oneline -3
$ git branch feature/login       # save the work on a new branch
$ git reset --hard HEAD~1        # remove the commit from this branch
$ git switch feature/login
~~~

**Staged a secret.** Rotate the credential first — it is already in your history and on disk. Then remove it from tracking and add it to [[.gitignore]]:

~~~sh
$ git rm --cached .env
$ echo '.env' >> .gitignore
$ git commit -m "chore: stop tracking .env"
~~~

Removing it from history ([[git filter-repo]]) is a separate, destructive operation that requires coordination.

**Want to throw away local changes.**

~~~sh
$ git restore file.py            # discard unstaged changes to one file
$ git restore --staged file.py   # unstage, keep the edit
$ git stash push -m "wip"        # park everything, clean tree
$ git stash pop                  # bring it back
~~~

## Reading history

~~~sh
$ git log --oneline --since="2 weeks ago"
$ git log -p -- src/api.py       # changes to one file, with diffs
$ git log -S "function_name"     # commits that added or removed a string
$ git blame src/api.py           # who last touched each line
$ git remote -v
$ git fetch --prune
~~~

[[git log -S]] is the underrated one: it finds the commit that introduced a string, which is how you answer "why is this here?".

:::note
Set your identity once per machine: [[git config --global user.name "Your Name"]] and [[git config --global user.email you@example.com]]. Use [[git config --global init.defaultBranch main]] so new repos match GitHub. Everything else can wait until you need it.
:::

:::try
1. Create a repo in [[~/lab/git-practice]], make three commits, and read them with [[git log --oneline --graph]].
2. Stage part of a change with [[git add -p]].
3. Make an edit, then discard it with [[git restore]] and confirm with [[git status]].
4. Run [[git log -S]] on a string you added.
:::`,
      },
      {
        id: "sqlite-data",
        short: "sqlite3 and Python",
        title: "Query data without leaving the terminal",
        minutes: 8,
        goal: "Open a SQLite database, run SQL, and use Python one-liners to fill the gaps shell tools cannot.",
        body: `[[sqlite3]] is a complete SQL database in one file, and often the fastest way to interrogate a dataset.

~~~sh
$ sqlite3 app.db
sqlite> .tables
sqlite> .schema users
sqlite> SELECT count(*) FROM users;
sqlite> .mode column
sqlite> .headers on
sqlite> SELECT id, email FROM users LIMIT 5;
sqlite> .quit
~~~

Dot commands are sqlite's own: [[.tables]], [[.schema]], [[.mode csv]], [[.headers on]], [[.import data.csv table]], [[.output out.csv]], [[.read script.sql]], [[.databases]].

## Non-interactive, which is the point

~~~sh
$ sqlite3 -header -column app.db "SELECT status, count(*) FROM orders GROUP BY status;"
$ sqlite3 -csv app.db "SELECT * FROM orders WHERE total > 100;" > big-orders.csv
$ sqlite3 app.db < schema.sql
$ sqlite3 app.db ".backup backup.db"
~~~

That second line is a full ETL step: query the database, emit CSV, hand it to [[awk]] or a spreadsheet. No server, no driver, no notebook.

## Python for the rest

Shell and awk are great at lines and fields. The moment you need JSON nesting, real dates, or two files joined on a key, Python is shorter and correct.

~~~sh
$ python3 -m json.tool response.json            # validate and pretty-print
$ python3 -m http.server 8000                   # instant static server
$ python3 -m venv .venv && source .venv/bin/activate
$ python3 -c 'import csv,sys; rows=list(csv.DictReader(sys.stdin)); print(len(rows))' < data.csv
~~~

A realistic one-liner pipeline:

~~~sh
$ curl -s https://api.example.com/orders \\
  | jq -r '.items[] | [.id, .total, .status] | @csv' \\
  | sqlite3 orders.db ".import /dev/stdin orders"
~~~

Fetch JSON, shape it to CSV, load it into SQLite, query it with SQL. Every piece is a command you have already met.

:::warn
Do not run [[python3 -m venv]] inside a directory you sync with [[rsync --delete]] or inside a repo without a [[.gitignore]] entry. A virtualenv contains thousands of files and absolute paths; it is not portable and should never be committed.
:::

:::try
1. Create a SQLite database with one table, insert three rows, query them with [[.mode column]].
2. Export a query to CSV with [[-csv]] and inspect it with [[column -t -s,]].
3. Use [[jq]] to turn JSON into CSV and import it into SQLite.
4. Create a venv in [[~/lab]], activate it, check [[which python]], then deactivate.
:::`,
      },
    ],
  },
];

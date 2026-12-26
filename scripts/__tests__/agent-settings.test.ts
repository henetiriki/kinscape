import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { runJob } from '@ks/scripts/__tests__/run-job';

// The one file that the agent hooks let an agent write a PR or issue body to.
// eslint-disable-next-line sonarjs/publicly-writable-directories -- the agent hooks allow this fixed path
const BODY = '/tmp/agent-body.md';
// The one file that the review writes its findings with no line to.
// eslint-disable-next-line sonarjs/publicly-writable-directories -- the review hook allows this fixed path
const FINDINGS = '/tmp/agent-findings.json';

// An agent's settings in .github/agent/.
const denyOf = (file: string) =>
  (
    JSON.parse(
      readFileSync(join(process.cwd(), '.github/agent', file), 'utf8')
    ) as { permissions: { deny: string[] } }
  ).permissions.deny;

// Paths outside the workspace that hold credentials or the run's own files (plan C415, D2). The
// runner temp has checkout's credentials, the settings and the transcript.
const DENIED = [
  'Read(//proc/**)',
  'Read(//sys/**)',
  'Read(//etc/**)',
  'Read(//home/runner/work/_temp/**)',
  'Read(~/.gitconfig)',
  'Read(~/.config/**)',
];

// The build agent's, the code review's (the reviewer can post what it reads in a PR comment) and the
// refresh's (it reads Specs from outside and comments on them).
describe.each([
  'settings.json',
  'review-settings.json',
  'refresh-settings.json',
])('%s', file => {
  it.each(DENIED)('denies %s', rule => {
    expect(denyOf(file)).toContain(rule);
  });

  // Claude Code saves long tool output there, and reads it back with Read. A rule's `//` starts an
  // absolute path; `**` matches any depth and `*` one name.
  // eslint-disable-next-line sonarjs/publicly-writable-directories -- Claude Code writes tool output there
  it.each(['/tmp/claude-1/tool-results/a.txt', '~/.claude/projects/a.jsonl'])(
    'leaves %s readable',
    path => {
      const matches = (rule: string) => {
        const glob = rule.match(/^Read\((.+)\)$/)?.[1].replace(/^\/\//, '/');
        const pattern = glob
          ?.replace(/[.+?^${}()|[\]\\]/g, '\\$&')
          .replaceAll('**', '\u0000')
          .replaceAll('*', '[^/]*')
          .replaceAll('\u0000', '.*');

        return pattern !== undefined && new RegExp(`^${pattern}$`).test(path);
      };

      expect(denyOf(file).filter(matches)).toEqual([]);
    }
  );
});

const permissionsOf = (file: string, dir = '.github/agent') =>
  (
    JSON.parse(readFileSync(join(process.cwd(), dir, file), 'utf8')) as {
      permissions: { allow: string[]; deny: string[] };
    }
  ).permissions;

// The PreToolUse hooks of a settings file, by its path from the repo root.
const preToolUseOf = (path: string) =>
  (
    JSON.parse(readFileSync(join(process.cwd(), path), 'utf8')) as {
      hooks?: {
        PreToolUse?: {
          hooks: { command: string; type: string }[];
          matcher: string;
        }[];
      };
    }
  ).hooks?.PreToolUse;

// Runs a hook as Claude Code does: through the shell, with the call as JSON on stdin and the
// job's environment. No output means the hook lets the call go on.
const runHook = (
  path: string,
  matcher: string,
  input: object,
  env: Record<string, string | undefined>
) => {
  const entry = preToolUseOf(path)?.find(hook => hook.matcher === matcher);
  // eslint-disable-next-line sonarjs/no-os-command-from-path -- CI and each local machine keep bash in a different folder
  const output = execFileSync('bash', ['-c', entry?.hooks[0].command ?? ''], {
    encoding: 'utf8',
    env: { ...process.env, ...env },
    input: JSON.stringify(input),
  }).trim();

  return output === '' ? undefined : JSON.parse(output).hookSpecificOutput;
};

// A deny rule, as Claude Code reads one: `*` matches any text, the rule matches the whole command,
// and a rule ending in ` *` matches the bare command too.
const deniedBy = (deny: string[]) => (command: string) =>
  deny.some(rule => {
    const glob = rule.match(/^Bash\((.+)\)$/)?.[1];
    const pattern = (text: string) =>
      new RegExp(
        `^${text.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replaceAll('*', '.*')}$`,
        's'
      );

    return (
      glob !== undefined &&
      (pattern(glob).test(command) ||
        (glob.endsWith(' *') && pattern(glob.slice(0, -2)).test(command)))
    );
  });

// An allow rule, as Claude Code reads one: `Bash(prefix:*)` covers the prefix and any command that
// continues it after a space.
const allowedBy = (allow: string[]) => (command: string) =>
  allow.some(rule => {
    const prefix = rule.match(/^Bash\((.+):\*\)$/)?.[1];

    return (
      prefix !== undefined &&
      (command === prefix || command.startsWith(`${prefix} `))
    );
  });

// The build agent (plan, build, fix and @claude runs) pushes, comments and moves labels with the
// App token, so it needs no git configuration (the token sits in .git/config) and none of the
// GitHub calls below; `gh api` sends a POST as soon as a field or a method is given.
describe('settings.json', () => {
  const { allow, deny } = permissionsOf('settings.json');
  const denied = deniedBy(deny);

  it('installs from the lockfile only', () => {
    expect(allow).toContain('Bash(npm ci:*)');
    expect(allow.filter(rule => /^Bash\(npm i(nstall)?:/.test(rule))).toEqual(
      []
    );
  });

  it('keeps the checkout credentials unread', () => {
    expect(deny).toContain('Read(./.git/**)');
  });

  // A build runs `npm run e2e:seeded` in one call, which needs more than 10 minutes. A limit that
  // outlasts the `Run Claude Code` step kills the run before it pushes or comments.
  it('gives one Bash call more than 10 minutes and less than the Run Claude Code step', () => {
    const { env } = JSON.parse(
      readFileSync(join(process.cwd(), '.github/agent/settings.json'), 'utf8')
    ) as { env: Record<string, string | undefined> };
    const stepMinutes = runJob().steps.find(
      step => step.name === 'Run Claude Code'
    )?.['timeout-minutes'];
    const limit = Number(env.BASH_MAX_TIMEOUT_MS);

    expect(env.BASH_DEFAULT_TIMEOUT_MS).toBe(env.BASH_MAX_TIMEOUT_MS);
    expect(limit).toBeGreaterThan(10 * 60_000);
    expect(limit).toBeLessThan((stepMinutes ?? 0) * 60_000);
  });

  // The action's tool saves a CI log in the runner temp folder, which DENIED keeps unread;
  // rules.md gives `gh api … /logs` instead, which prints it.
  it('denies the download of a CI log into the runner temp', () => {
    expect(deny).toContain('mcp__github_ci__download_job_log');
  });

  it.each([
    'git config user.name x',
    'git config --get remote.origin.url',
    'git config',
    // Every leading option: `-c` and `--config-env` set any key, `-C`, `--git-dir` and `--work-tree`
    // point at another repo, `--exec-path` at other programs, and a harmless one (`--no-pager`, which
    // CI never needs) would put the subcommand past the rules below, which match from the start.
    'git -c core.fsmonitor=x status',
    'git -C /tmp status',
    'git --git-dir=x log',
    'git --work-tree=/tmp status',
    'git --exec-path=/tmp status',
    'git --config-env=core.fsmonitor=X status',
    'git --no-pager log -n 5',
    'git --no-pager config -l',
    // These print the origin URL, which carries the App token while Claude runs.
    'git remote -v',
    'git remote set-url origin x',
    'git ls-remote --get-url origin',
    'git ls-remote origin --get-url',
    'git var -l',
    'gh pr review 5 --approve',
    'gh pr merge 5',
    'gh pr close 5',
    'gh pr lock 5',
    'gh issue close 5',
    'gh issue delete 5',
    'gh issue lock 5',
    'gh issue transfer 5 o/r',
    // A person accepts a size or an edited test with a label: the agent must not pass the check alone.
    'gh pr edit 5 --add-label "tests: accepted"',
    'gh pr edit 5 --add-label "size: accepted"',
    'gh issue edit 5 --add-label "tests: accepted"',
    'gh pr edit 5 --add-label hand-back --add-label "tests: accepted"',
    'gh pr edit 5 --add-label="size: accepted"',
    // Every author's comments; the prompts filter by author (.claude/rules/topics/data.md).
    'gh pr view 5 --comments',
    'gh issue view 5 --comments',
    'gh api -X POST repos/o/r/issues/5/labels',
    'gh api -XPOST repos/o/r/issues/5/labels',
    'gh api --method PATCH repos/o/r/issues/5',
    'gh api repos/o/r/issues/5 --method=PATCH',
    'gh api repos/o/r/issues/5/comments -F body=@x',
    'gh api repos/o/r/issues/5/comments --field body=x',
    'gh api repos/o/r/issues/5/comments --raw-field body=x',
    'gh api repos/o/r/issues/5 --input -',
  ])('denies: %s', command => {
    expect(denied(command)).toBe(true);
  });

  it('allows gh repo view', () => {
    expect(allowedBy(allow)('gh repo view o/r')).toBe(true);
  });

  // Reads that the plan, build and respond runs make (plan C1078).
  it.each([
    'ls plans/chores',
    'gh run view 1 --json conclusion',
    'gh run list --limit 5',
    'gh label list --search status:',
    'gh search issues x --repo o/r',
  ])('allows: %s', command => {
    expect(allowedBy(allow)(command)).toBe(true);
  });

  // `cat`, `head`, `grep`, `jq` and `awk` read any file. The `Read(...)` deny rules bind only the
  // Read tool. A gh subcommand that writes is not allowed.
  it.each([
    'cat /proc/self/environ',
    'head -c 99 .git/config',
    'grep -r token /home/runner/work/_temp',
    'jq . /proc/self/environ',
    'awk 1 /proc/self/environ',
    'gh run rerun 1',
    'gh run cancel 1',
    'gh label create x',
    'gh label delete x',
  ])('does not allow: %s', command => {
    expect(allowedBy(allow)(command)).toBe(false);
  });

  it.each([
    'git status',
    'git log -n 5',
    'git push origin HEAD',
    'git ls-remote origin',
    'git add -A',
    'gh pr view 5',
    'gh pr ready 5',
    'gh pr edit 5 --add-label hand-back',
    'gh pr edit 5 --title "Sizes accepted"',
    'gh pr comment 5 --body-file /tmp/agent-body.md',
    'gh issue edit 5 --add-blocked-by 6',
    'gh issue edit 5 --remove-label "status: ready-for-agent" --add-label "status: blocked"',
    'gh api repos/o/r/issues/5/dependencies/blocked_by',
    'gh api "repos/o/r/contents/x?ref=chore/C1-from-main" --jq .sha',
    'gh api repos/o/r/pulls/5/files --paginate',
    // The hook guards -f: it passes a GraphQL read (see the Bash hook below).
    "gh api graphql -f query='query { x }'",
    'npm run review:threads -- list 5',
    "npm run review:threads -- reply 5 PRRT_1 <<'EOF'\nFixed in abc1234.\nEOF",
    'npm ci',
  ])('does not deny: %s', command => {
    expect(denied(command)).toBe(false);
  });
});

// A local session runs gh as an account that KINSCAPE_APPROVERS can list, so its approval starts
// a build. The flag can come in any position. Plan C1312 accepts a cluster such as `-ab`.
describe('.claude/settings.json', () => {
  const { deny } = permissionsOf('settings.json', '.claude');
  const denied = deniedBy(deny);

  it.each([
    'gh pr review 5 --approve',
    'gh pr review --approve 5',
    'gh pr review 5 --approve -b x',
    'gh pr review 5 -a',
    'gh pr review -a 5',
    'gh pr review 5 -a -b x',
    'gh pr review 5 -a=true',
  ])('denies: %s', command => {
    expect(denied(command)).toBe(true);
  });

  it.each([
    'gh pr review 5 --comment -b x',
    'gh pr review 5 -c -b x',
    'gh pr review 5 --request-changes --body-file body.md',
    'gh pr review 5 -r -b x',
    'gh pr view 5',
  ])('does not deny: %s', command => {
    expect(denied(command)).toBe(false);
  });
});

// The code review reads the PR with git and gh, and may comment. It never runs a project script: the
// PR can hold a hostile one. Which commands it may run is this allowlist; the hook below guards -f.
describe('review-settings.json', () => {
  const { allow, deny } = permissionsOf('review-settings.json');
  const allowed = allowedBy(allow);
  const denied = deniedBy(deny);

  // The review gets no Edit|Write hook (plan C1134): it may not edit. It writes /tmp/agent-body.md
  // only, which the Write hook below checks (plan C1239).
  it('denies Edit', () => {
    expect(deny).toContain('Edit');
    expect(deny).not.toContain('Write');
  });

  it.each([
    'gh pr comment 5 --body-file /tmp/agent-body.md',
    'git grep -n foo -- src',
    'git show HEAD~1:x.ts',
    'git diff origin/main...HEAD',
    'git log -n 5',
    'git status',
    'git rev-parse HEAD',
    'git ls-files -co --exclude-standard docs',
    'git fetch origin main',
    'git fetch origin',
    'git fetch -q origin 51cfa5a main',
    'gh api repos/o/r/pulls/5/files --paginate',
    "gh api graphql -f query='query { x }'",
    'gh pr view 5',
    'ls docs',
  ])('allows: %s', command => {
    expect(allowed(command)).toBe(true);
  });

  // `wc --files0-from=/proc/self/environ` prints each variable in its "cannot open" errors. The
  // review posts what it reads (plan C1078, D2). This file does not allow `git fetch <url>` (D1).
  it.each([
    'git push origin HEAD',
    'git fetch',
    'git fetch https://example.com/r.git',
    'git fetch -q https://example.com/r.git',
    'git fetch -q origin-x',
    'git fetch origin-x',
    'wc -l x',
    'wc --files0-from=/proc/self/environ',
    'cat /proc/self/environ',
    'head -c 99 .git/config',
    'grep -r token /home/runner/work/_temp',
    'jq . /proc/self/environ',
    'awk 1 /proc/self/environ',
    'gh run view 1',
    'gh label list',
    'git commit -m x',
    'git checkout x',
    'npm run lint',
    'npm test',
    'npm ci',
    'npx vitest run',
  ])('does not allow: %s', command => {
    expect(allowed(command)).toBe(false);
  });

  // `--output` writes a file, and `--no-index` reads one that `Read(//proc/**)` denies. Git does not
  // shorten either option: the longer options that start the same make a shorter form ambiguous.
  it.each([
    'git diff --output=x origin/main...HEAD',
    'git log --output x',
    'git show --output=x HEAD',
    'git diff --no-index /proc/self/environ /dev/null',
  ])('denies: %s', command => {
    expect(denied(command)).toBe(true);
  });

  it.each(['git diff origin/main...HEAD', 'git log --oneline -n 5'])(
    'does not deny: %s',
    command => {
      expect(denied(command)).toBe(false);
    }
  );

  // The review's token can write, and gh api sends a POST when the call has a field or a method.
  it.each([
    'gh api -X POST repos/o/r/issues/5/labels',
    'gh api --method PATCH repos/o/r/issues/5',
    'gh api repos/o/r/issues/5/comments -F body=@x',
    'gh api repos/o/r/issues/5/comments --field body=x',
    'gh api repos/o/r/issues/5/comments --raw-field body=x',
    'gh api repos/o/r/issues/5 --input -',
  ])('denies: %s', command => {
    expect(denied(command)).toBe(true);
  });
});

// The refresh (.github/agent/refresh.md) may edit an issue's body and comment; every other change
// is denied. It reads Specs written outside the team. Which issue it edits is the hook's job (below).
describe('refresh-settings.json', () => {
  const { allow, deny } = permissionsOf('refresh-settings.json');
  const denied = deniedBy(deny);

  it('allows reading the repo and issues, and editing and commenting on an issue', () => {
    expect(allow).toEqual([
      'Read',
      'Write',
      'Bash(git grep:*)',
      'Bash(git ls-files:*)',
      'Bash(gh issue view:*)',
      'Bash(gh issue edit:*)',
      'Bash(gh issue comment:*)',
      'Bash(gh pr view:*)',
      'Bash(gh pr diff:*)',
    ]);
    expect(deny).toEqual(expect.arrayContaining(['Edit', 'Agent', 'WebFetch']));
    expect(deny).not.toContain('Write');
  });

  // The unblock run must not set a label: only the tech lead starts a plan. Nor may it change an
  // issue's title, assignee, milestone or project, which `gh issue edit` also takes. The flag may
  // come before the issue number or be joined to its value with `=`.
  it.each([
    'gh issue edit 5 --add-label ready-for-agent',
    'gh issue edit --add-label ready-for-agent 5',
    'gh issue edit 5 --add-label=ready-for-agent',
    'gh issue edit 5 --remove-label blocked',
    'gh issue edit 5 --title new',
    'gh issue edit 5 --title=new',
    'gh issue edit 5 -t new',
    // A short flag takes its value after `=` or attached to it.
    'gh issue edit 5 -t=new',
    'gh issue edit 5 -tnew',
    'gh issue edit 5 --add-assignee someone',
    'gh issue edit 5 --remove-assignee someone',
    'gh issue edit 5 --milestone M1',
    'gh issue edit 5 -m M1',
    'gh issue edit 5 -m=M1',
    'gh issue edit 5 -mM1',
    'gh issue edit 5 --remove-milestone',
    'gh issue edit 5 --add-project P',
    'gh issue edit 5 --remove-project P',
    // The blocked-by links are what the plan and build gates read.
    'gh issue edit 5 --add-blocked-by 6',
    'gh issue edit 5 --remove-blocked-by 6',
    'gh issue edit 5 --add-blocking 6',
    'gh issue edit 5 --add-sub-issue 6',
    'gh issue edit 5 --parent 6',
    'gh issue edit 5 --remove-parent',
    'gh issue edit 5 --type Bug',
    'gh issue edit 5 --remove-type',
    // Uploads a file from the runner into the issue.
    "gh issue edit 5 --attach './file.png'",
  ])('denies: %s', command => {
    expect(denied(command)).toBe(true);
  });

  // The body goes in with --body-file, as rules.md says.
  it.each([
    'gh issue edit 5 --body text',
    'gh issue edit 5 --body=text',
    'gh issue edit 5 -b text',
    'gh issue edit 5 -b=text',
    'gh issue edit 5 -btext',
  ])('denies: %s', command => {
    expect(denied(command)).toBe(true);
  });

  // `git grep` can run a command: -O / --open-files-in-pager hands each file to one. A glob has
  // only `*`, so the rule takes -O at the start of a word; the hook takes it in a cluster (-nO).
  it.each([
    'git grep --open-files-in-pager=sh foo',
    'git grep -O sh foo',
    'git grep -Osh foo',
    "git grep -n --open-files-in-pager 'sh -c x' foo",
  ])('denies: %s', command => {
    expect(denied(command)).toBe(true);
  });

  it.each([
    "git grep -n 'old/path' -- ':!plans'",
    "git grep 'OWNER' -- ':!plans'",
    'git grep -n -A30 "## NOTE" -- docs',
    'git ls-files -co --exclude-standard docs',
    'gh issue edit 5 --body-file /tmp/agent-body.md',
    'gh issue comment 5 --body-file /tmp/agent-body.md',
    'gh issue view 5',
  ])('does not deny: %s', command => {
    expect(denied(command)).toBe(false);
  });
});

// The Bash hook (plan C480): a leading `cd` into the workspace is cut, and the shell commands
// rules.md warns against are denied with the alternative. The build and the review carry the same
// hook, so neither gets other behaviour.
describe('the Bash hook', () => {
  const agentHooksOf = (file: string) => preToolUseOf(`.github/agent/${file}`);

  const cwd = '/work/kin.x';

  // No output means the hook leaves the call to the allowlist.
  const hook = (
    command: string,
    file = 'settings.json',
    env: Record<string, string | undefined> = {}
  ) =>
    runHook(
      `.github/agent/${file}`,
      'Bash',
      { cwd, tool_input: { command } },
      { ISSUE: undefined, ...env }
    );

  it('is the same in settings.json and review-settings.json', () => {
    const bashOf = (file: string) =>
      agentHooksOf(file)?.filter(({ matcher }) => matcher === 'Bash');

    expect(bashOf('settings.json')).toHaveLength(1);
    expect(bashOf('review-settings.json')).toEqual(bashOf('settings.json'));
  });

  // The rest goes on to the allowlist, so there is no permissionDecision; the marker tells the agent.
  it.each([
    [`cd ${cwd}; gh pr view 1`, 'gh pr view 1'],
    [`cd ${cwd} && gh pr view 1`, 'gh pr view 1'],
    [`  cd "${cwd}"  ;git status`, 'git status'],
    [
      `cd ${cwd} && npm run review:threads -- reply 5 PRRT_1 <<'EOF'\ncat x\ncd /y\nEOF`,
      "npm run review:threads -- reply 5 PRRT_1 <<'EOF'\ncat x\ncd /y\nEOF",
    ],
  ])('cuts the leading cd of %j', (command, rest) => {
    const output = hook(command);

    expect(output.updatedInput.command).toBe(rest);
    expect(output.additionalContext).toContain('Dropped a leading cd');
    expect(output.permissionDecision).toBeUndefined();
  });

  it.each([
    ['cd app; ls', 'give paths'],
    [`cd ${cwd}`, 'give paths'],
    ['cd /work/kinZx && gh pr view 1', 'give paths'],
    ['ls && cd app', 'give paths'],
    ['cat x', 'Read'],
    ['git status; cat x', 'Read'],
    // A quoted `<<` is not a heredoc: what follows it is still checked.
    ["git grep -n '<<' -- x; cat x", 'Read'],
    ['false || cat x', 'Read'],
    ['(cat x)', 'Read'],
    ['cat < x', 'Read'],
    ['grep -rn foo src', 'git grep'],
    ['head -5 x', 'Read'],
    ['sed -n 1,5p x', 'Edit'],
    ['for f in a b; do ls $f; done', 'one command'],
    ['npx prettier x', 'npm run format'],
    ['python3 x.py', 'npm run format'],
    ['node -e "1"', 'npm run format'],
    // Cutting the cd does not excuse what follows it.
    [`cd ${cwd}; cat x`, 'Read'],
    // The shapes settings.json denies, which its rules match with one space between words: the
    // hook matches any blanks, so a double space or a tab is no way past them.
    ['git  remote -v', 'configuration'],
    ['git\tconfig --get remote.origin.url', 'configuration'],
    ['git -c core.fsmonitor=x status', 'configuration'],
    ['git --no-pager  config -l', 'configuration'],
    ['git var -l', 'configuration'],
    ['git ls-remote origin  --get-url', 'configuration'],
    ['git status; git  remote -v', 'configuration'],
    ['gh pr  merge 5', 'a person'],
    ['gh  issue close 5', 'a person'],
    ['gh pr view 5 && gh pr\treview 5 --approve', 'a person'],
    ['gh api  repos/o/r/issues/5/labels -XPOST', 'read only'],
    ['gh api repos/o/r/issues/5/comments -f body=x', 'read only'],
    ['gh api repos/o/r/issues/5/comments -F body=@x', 'read only'],
    ['gh api repos/o/r/issues/5 --input -', 'read only'],
    // Only a GraphQL read with the one field `query` goes through (below).
    ["gh api graphql -f query='mutation { x }'", 'read only'],
    ["gh api graphql -f query='query { x } mutation { y }'", 'read only'],
    ["gh api graphql -f query='Mutation { x }'", 'read only'],
    ['gh api graphql -f query=x -f owner=y', 'read only'],
    ['gh api graphql -f owner=y -f query=x', 'read only'],
    ['gh api graphql -f query=x -F owner=@y', 'read only'],
    ['gh api graphql --method POST -f query=x', 'read only'],
    ['gh api repos/o/r/issues -f query=x', 'read only'],
    [
      'gh api graphql -f query=x; gh api repos/o/r/issues/5 -f body=y',
      'read only',
    ],
    ["gh api graphql -f query='query { x }' --input -", 'read only'],
    // Quotes can split the word `mutation`, and bash joins the pieces again.
    ["gh api graphql -f query='mu''tation { x }'", 'read only'],
    ['gh api graphql -f query="mu""tation { x }"', 'read only'],
    ["gh api graphql -f query=$'\\x6dutation { x }'", 'read only'],
    ['gh api graphql -f query=mut\\ation{x}', 'read only'],
    // git takes a unique prefix of a long option, and bash joins `""` to the next word.
    ['git grep --open=sh foo', 'runs a command'],
    ['git grep --op=sh foo', 'runs a command'],
    ['git grep -n ""-Osh foo', 'runs a command'],
    // The option that opens each file in a program; -nO is a cluster, and the rule can't match it.
    ['git grep -O sh foo', 'runs a command'],
    ['git grep -nO foo', 'runs a command'],
    ['git grep -nOsh foo', 'runs a command'],
    ['git grep foo -nOsh', 'runs a command'],
    ['git grep --open-files-in-pager=sh foo', 'runs a command'],
    ["git grep -n --open-files-in-pager 'sh -c x' foo", 'runs a command'],
    ['git status; git grep -nO foo', 'runs a command'],
    [`cd ${cwd} && git grep -O foo`, 'runs a command'],
    ['gh api repos/o/r/issues/5\t--method=PATCH', 'read only'],
    // A file as the body would post its text, the checkout credentials included. Only the one
    // fixed file passes.
    ['gh pr comment 5 --body-file .git/config', BODY],
    ['gh pr comment 5 -F .git/config', BODY],
    ['gh pr comment 5 -F.git/config', BODY],
    ['gh issue create --title x --body-file=notes.md', BODY],
    ['gh pr edit 5 --body-file "notes.md"', BODY],
    ['gh pr view 1 | gh pr comment 1 --body-file x', BODY],
    ['gh pr comment 5 --body-file /tmp/x.md', BODY],
    ['gh pr comment 5 --body-file /tmp/agent-body.md.bak', BODY],
    ['gh pr comment 5 --body-file /tmp/../tmp/agent-body.md', BODY],
    ['gh pr comment 5 --body-file=/tmp/agent-body.md', BODY],
    // The heredoc form and every other way to read the body from input.
    ["gh pr comment 5 --body-file - <<'EOF'\nbody\nEOF", BODY],
    ["gh pr comment 5 --body-file - << 'EOF'\nbody\nEOF", BODY],
    ["gh pr comment 5 --body-file - <<-'EOF'\n\tbody\n\tEOF", BODY],
    ['gh issue comment 5 --body-file=-', BODY],
    ['gh pr comment 5 -F-', BODY],
    ['gh pr comment 5 -F=-', BODY],
    ['gh pr comment 5 -F -', BODY],
    ['gh pr comment 5 --body-file "-"', BODY],
    // A quoted word is still that word to bash; a line continuation is still one command.
    ["gh pr 'merge' 5", 'a person'],
    ['gh api repos/o/r/issues/5/comments "-f" body=x', 'read only'],
    ["git 'config' --get remote.origin.url", 'configuration'],
    ["'cat' x", 'Read'],
    ['gh api repos/o/r/issues/5/comments \\\n  -f body=x', 'read only'],
    // Only the lines between the heredoc line and its EOF are text: a command after the operator
    // on that line, or after the EOF, still runs.
    [
      "npm run review:threads -- reply 5 PRRT_1 <<'EOF'; git remote -v\nbody\nEOF",
      'configuration',
    ],
    [
      "npm run review:threads -- reply 5 PRRT_1 <<'EOF'\nbody\nEOF\ngit remote -v",
      'configuration',
    ],
    // A quoted <<EOF opens no heredoc, so the next line is a command.
    ["git grep '<<EOF'\ngit remote -v", 'configuration'],
    ['git commit -m "<<EOF\n"; cat x\nEOF', 'Read'],
    // A string ends at the first `"` that no `\` escapes: after `"a\\"` the `;` is outside it.
    ['echo "a\\\\"; cat x', 'Read'],
    // The pipe: the allowlist denies a filter such as head or grep and gives no reason. Each row
    // above keeps its own reason, so the pipe row comes last.
    ['git grep x | head -5', 'one command per Bash call'],
    ['gh pr diff 1 | head -50', 'one command per Bash call'],
    ['gh pr view 1 | grep x', 'one command per Bash call'],
    ['gh pr view 1 | cat -n', 'one command per Bash call'],
    ['git status | git log', '--jq'],
    ['git status|git log', '--jq'],
    ['git diff a b | grep x | head -40', 'git grep options'],
    ['git status 2>&1 | git log', '--jq'],
    ['git status\ngit log | git show', '--jq'],
    // The heredoc of a commit message is not skipped by the other rows: only the pipe row skips it.
    ['git commit -m "$(cat <<\'EOF\'\nDeny "a | b"\nEOF\n)"; cat x', 'Read'],
    // A GraphQL query with a mutation is a write, with or without `\"` inside it.
    ['gh api graphql -f query="mutation { x(a: \\"b\\") { c } }"', 'read only'],
  ])('denies %j, naming the alternative', (command, alternative) => {
    const output = hook(command);

    expect(output.permissionDecision).toBe('deny');
    expect(output.permissionDecisionReason).toContain(alternative);
    expect(output.updatedInput).toBeUndefined();
  });

  // Names inside quotes, arguments and a heredoc's text are not commands.
  it.each([
    'gh pr view 1',
    "git grep -n 'cat' -- ':!plans'",
    'git commit -m "fix; cat x"',
    "npm run review:threads -- reply 5 PRRT_1 <<'EOF'\ncd /y\ncat x\nEOF",
    // The one body file, as a gh call gives it.
    'gh issue edit 5 --body-file /tmp/agent-body.md',
    'gh issue comment 5 --body-file /tmp/agent-body.md',
    'gh pr comment 5 --body-file "/tmp/agent-body.md"',
    // Claude Code's usual commit form: the `cat` reads the heredoc, not a file.
    'git commit -m "$(cat <<\'EOF\'\nfix\nEOF\n)"',
    'git ls-files -co docs',
    // `ls` prints names, not content (plan C1078).
    'ls',
    'ls docs',
    'ls -la plans/chores',
    'git status; ls docs',
    // A `|` that is no pipe: in a quoted string, escaped, doubled, or in a heredoc's text.
    'git grep -E "a|b" -- x',
    "git grep -E 'a|b' -- x",
    "git grep -E 'a\\|b' -- x",
    'git grep -E a\\|b -- x',
    "gh issue view 1 --json x --jq '.a | .b'",
    'git status || git log',
    // Claude Code's commit form with a quoted `|` in the message: the quote step pairs the message's
    // `"` with the opener's, so the `|` shows. The pipe row skips a call that holds `$(cat <<`.
    'git commit -m "$(cat <<\'EOF\'\nDeny "a | b"\nEOF\n)"',
    'git commit -m "$(cat <<\'EOF\'\nFix\n\n"x" | "y"\nEOF\n)"',
    "npm run review:threads -- reply 5 PRRT_1 <<'EOF'\n| a | b |\n| - | - |\nEOF",
    'node scripts/run.mts',
    'npm run format',
    'echo concatenate',
    // Near the denied shapes, but not them.
    'git grep -F foo -- src',
    'git ls-remote origin',
    'git log -n 5',
    'gh issue edit 5 --add-label x-Foo',
    'gh pr create --title x --body-file /tmp/agent-body.md',
    'gh pr comment 5  --body-file  /tmp/agent-body.md',
    'gh api repos/o/r/pulls/5/files --paginate',
    'gh api "repos/o/r/contents/x?ref=chore/C1-from-main" --jq .sha',
    // A GraphQL read: -f query= directly after graphql, the only field, and no mutation.
    "gh api graphql -f query='query { viewer { login } }'",
    "gh api graphql -f query='query($n: Int!) { x }' --jq .data",
    'gh api graphql -f query=x',
    'gh api graphql -f query="query { x }"',
    // `\"` inside a double-quoted query is part of the query, not the end of the string.
    'gh api graphql -f query="{ repository(owner: \\"x\\", name: \\"y\\") { issueTypes(first: 25) { nodes { id name } } } }"',
    'gh api graphql -f query="query { x(a: \\"b|c\\") }" --jq .data',
    // A reply on a thread: the text is a heredoc of a project script, not a gh body.
    "npm run review:threads -- reply 5 PRRT_1 <<'EOF'\nFixed in abc1234.\nEOF",
    // -O in a word that is not an option, and options that are not -O.
    'git grep -n -A30 "## NOTE" -- docs',
    "git grep -n 'OWNER' -- ':!plans'",
    'git grep -n --no-index -e Foo -- src',
    'git grep --or -e a -e b',
    'git grep -n --only-matching foo',
    'git grep -ne foo',
    // The hook rewrites only a command at the start (below).
    'echo npx vitest run',
    '',
  ])('leaves %j to the allowlist', command => {
    expect(hook(command)).toBeUndefined();
  });

  // The coverage run aborts when a test fails and is slow; CI runs it (D2).
  it.each([
    [
      'npx vitest run a.test.ts',
      'npm test -- --coverage.enabled=false a.test.ts',
    ],
    ['npx vitest a.test.ts', 'npm test -- --coverage.enabled=false a.test.ts'],
    ['npx vitest run', 'npm test -- --coverage.enabled=false'],
    ['npx vitest', 'npm test -- --coverage.enabled=false'],
    [
      'npx  vitest  run a.test.ts -t "a b"',
      'npm test -- --coverage.enabled=false a.test.ts -t "a b"',
    ],
    [
      `cd ${cwd} && npx vitest run a.test.ts`,
      'npm test -- --coverage.enabled=false a.test.ts',
    ],
    [
      'npx vitest runner.test.ts',
      'npm test -- --coverage.enabled=false runner.test.ts',
    ],
  ])('rewrites %j to %j', (command, rewritten) => {
    const output = hook(command);

    expect(output.updatedInput.command).toBe(rewritten);
    expect(output.additionalContext).toContain('npm test');
    expect(output.permissionDecision).toBeUndefined();
  });

  it('says both when it cuts the cd and rewrites npx vitest', () => {
    const output = hook(`cd ${cwd} && npx vitest run a.test.ts`);

    expect(output.additionalContext).toContain('Dropped a leading cd');
    expect(output.additionalContext).toContain('npx vitest');
  });

  // The rewrite is for a command that starts with it; anything else meets the npx row.
  it.each([
    'git status; npx vitest run a.test.ts',
    'npx vitest-ui',
    'npx vitest run a.test.ts && npx prettier x',
  ])('denies %j, naming the alternative', command => {
    expect(hook(command).permissionDecision).toBe('deny');
  });

  it('gives the review the same answers', () => {
    expect(hook('cat x', 'review-settings.json')).toEqual(hook('cat x'));
    expect(hook('git status | git log', 'review-settings.json')).toEqual(
      hook('git status | git log')
    );
    expect(hook(`cd ${cwd}; gh pr view 1`, 'review-settings.json')).toEqual(
      hook(`cd ${cwd}; gh pr view 1`)
    );
    expect(
      hook(
        'gh pr comment 5 --body-file /tmp/agent-body.md',
        'review-settings.json'
      )
    ).toBeUndefined();
    expect(
      hook(
        "gh pr comment 5 --body-file - <<'EOF'\nbody\nEOF",
        'review-settings.json'
      )
    ).toEqual(hook("gh pr comment 5 --body-file - <<'EOF'\nbody\nEOF"));
  });

  // The refresh may rewrite one issue: the one its job names in ISSUE (claude-unblock.yml). A
  // call that says `gh issue edit` or `gh issue comment` anywhere outside quotes passes only
  // in the one form refresh.md gives, with the body file and nothing else, so a second command
  // can't join the same call.
  describe('in refresh-settings.json', () => {
    const file = 'refresh-settings.json';
    const edit = (issue: string) =>
      `gh issue edit ${issue} --body-file /tmp/agent-body.md`;
    const comment = (issue: string) =>
      `gh issue comment ${issue} --body-file /tmp/agent-body.md`;

    it('has the Bash hook and the Write hook of the file', () => {
      expect(agentHooksOf(file)?.map(({ matcher }) => matcher)).toEqual([
        'Bash',
        'Write',
      ]);
    });

    it.each([
      [edit('5'), 'an edit of the issue the job names'],
      [comment('5'), 'a comment on the issue the job names'],
      [`${edit('5')}\n`, 'a trailing newline'],
    ])('leaves %j to the allowlist: %s', command => {
      expect(hook(command, file, { ISSUE: '5' })).toBeUndefined();
    });

    it.each([
      [edit('7'), 'another issue'],
      [comment('7'), 'a comment on another issue'],
      [edit('5 7'), 'two issues'],
      ['gh issue edit 5 --title x', 'a flag that is not the body'],
      ['gh issue edit 5 --body-file body.md', 'another file'],
      [`${edit('5')} --title x`, 'a flag after the file'],
      [`${edit('5')}.bak`, 'a longer file name'],
      ['gh issue edit 5 --body-file=/tmp/agent-body.md', 'the = form'],
      [
        "gh issue edit 5 --body-file - <<'EOF'\n# Spec\nEOF",
        'the heredoc form',
      ],
      [`${edit('5')}\n${edit('7')}`, 'a second command after the edit'],
      [`${edit('5')}\ngh issue view 7`, 'any command after the edit'],
      [`${comment('5')}; ${edit('7')}`, 'an edit after a comment'],
      // The allowlist would pass each part of a compound command on its own.
      [`gh issue view 5; ${edit('7')}`, 'an edit after another command'],
      [`gh issue view 5; ${comment('7')}`, 'a comment after another command'],
      [`gh issue view 5 && ${edit('7')}`, 'an edit after &&'],
      [`gh issue view 5 | ${edit('7')}`, 'an edit after a pipe'],
      ['echo $(gh issue edit 7 --title x)', 'an edit in a substitution'],
      ['echo `gh issue edit 7 --title x`', 'an edit in backticks'],
      [
        'if true; then gh issue edit 7 --title x; fi',
        'an edit after a keyword',
      ],
      ['! gh issue edit 7 --title x', 'an edit after a bang'],
      ['env gh issue edit 7 --title x', 'an edit after env'],
      [
        `git grep -n '<<' -- ':!plans'; ${edit('7')}`,
        'an edit after a quoted <<',
      ],
      ['gh issue edit 5', 'no body'],
      ['gh issue comment 5', 'no body in a comment'],
    ])('denies %j: %s', command => {
      const output = hook(command, file, { ISSUE: '5' });

      expect(output.permissionDecision).toBe('deny');
      expect(output.permissionDecisionReason).toContain(
        'Edit or comment on only issue #5'
      );
      expect(output.permissionDecisionReason).toContain(edit('5'));
      expect(output.permissionDecisionReason).toContain(comment('5'));
    });

    it('denies every edit when the job names no issue', () => {
      expect(hook(edit('5'), file).permissionDecision).toBe('deny');
      expect(hook(comment('5'), file).permissionDecision).toBe('deny');
      expect(hook(edit('5'), file, { ISSUE: '' }).permissionDecision).toBe(
        'deny'
      );
    });

    // The same -O rule as the shared hook: a cluster like -nO is past the deny rule's glob (D3).
    it.each([
      'git grep -nOsh foo',
      'git grep foo -nOsh',
      'git grep -nO foo',
      'git grep -n --open-files-in-pager=sh foo',
      'git grep --open=sh foo',
      'git grep -n ""-Osh foo',
    ])('denies %j: it runs a command', command => {
      const output = hook(command, file, { ISSUE: '5' });

      expect(output.permissionDecision).toBe('deny');
      expect(output.permissionDecisionReason).toContain('runs a command');
    });

    it.each([
      'gh issue view 5',
      'git grep -n -A30 "## NOTE" -- docs',
      "git grep -n 'OWNER' -- ':!plans'",
      // The words inside quotes are text, not a command.
      "git grep -n 'gh issue edit' -- ':!plans'",
      "git grep -n 'x' -- ':!plans'",
      'gh pr diff 1',
    ])('leaves %j to the allowlist', command => {
      expect(hook(command, file, { ISSUE: '5' })).toBeUndefined();
    });
  });
});

// The refresh and the review write one file: the body of the gh call that posts it (plan C1239).
describe('the Write hook of the refresh and the review', () => {
  const writeHook = (file: string, path: string) =>
    runHook(
      `.github/agent/${file}`,
      'Write',
      { tool_input: { content: 'x', file_path: path }, tool_name: 'Write' },
      {}
    );
  const hooksOf = (file: string) =>
    preToolUseOf(`.github/agent/${file}`)?.filter(
      ({ matcher }) => matcher === 'Write'
    );

  it.each(['refresh-settings.json', 'review-settings.json'])(
    '%s has one Write hook',
    file => {
      expect(hooksOf(file)).toHaveLength(1);
    }
  );

  it.each(['refresh-settings.json', 'review-settings.json'])(
    '%s allows /tmp/agent-body.md',
    file => {
      expect(writeHook(file, BODY)).toBeUndefined();
    }
  );

  // The review also writes the findings that have no line (plan C1406).
  it('allows the review to write the findings file', () => {
    expect(writeHook('review-settings.json', FINDINGS)).toBeUndefined();
  });

  it('denies the refresh a write of the findings file', () => {
    const output = writeHook('refresh-settings.json', FINDINGS);

    expect(output.permissionDecision).toBe('deny');
    expect(output.permissionDecisionReason).toContain(BODY);
  });

  it.each([
    `${dirname(BODY)}/x.md`,
    'notes.md',
    '.git/config',
    `${BODY}.bak`,
    `${dirname(BODY)}/../tmp/agent-body.md`,
    `${FINDINGS}.bak`,
    `${dirname(BODY)}/../tmp/agent-findings.json`,
    '',
  ])('%j is denied, and the reason names the file', path => {
    for (const file of ['refresh-settings.json', 'review-settings.json']) {
      const output = writeHook(file, path);

      expect(output.permissionDecision).toBe('deny');
      expect(output.permissionDecisionReason).toContain(BODY);
    }
    expect(
      writeHook('review-settings.json', path).permissionDecisionReason
    ).toContain(FINDINGS);
  });
});

// The Edit|Write hooks (plan C1134) deny an edit of a file that the workflow Design: Render
// snapshots makes, and name the fix. The CI hook also denies design/canvas/.
describe('the Edit|Write hook', () => {
  const main = '/work/kin.x';
  const workspace = '/work/ci.y';
  const reasonOf = (output: { permissionDecisionReason?: string }) =>
    output.permissionDecisionReason;

  const hookOf =
    (settings: string) =>
    (
      path: string,
      env: Record<string, string | undefined> = {},
      tool = 'Edit'
    ) =>
      runHook(
        settings,
        'Edit|Write',
        { tool_input: { file_path: path }, tool_name: tool },
        {
          CLAUDE_PROJECT_DIR: main,
          GITHUB_ACTIONS: undefined,
          GITHUB_WORKSPACE: workspace,
          ...env,
        }
      );

  const ci = hookOf('.github/agent/settings.json');
  const local = hookOf('.claude/settings.json');

  const page = 'design/source/map-desktop.html';
  const jpg = 'design/map-desktop.jpg';
  const card = 'design/cards/Alert-1440.png';
  // The reasons are in the active voice (plan C1134, D3).
  const writes = (path: string) =>
    `The workflow Design: Render snapshots writes \`${path}\``;
  const canvasReason =
    'Only the tech lead, or a local session that the tech lead starts, edits `design/canvas/`. To change a file under `design/canvas/project/ds/kinscape/`, run `npm run design-system`, then `npm run design-system:copy`. For each other path, ask in the PR.';

  const localReason = (path: string) =>
    path.startsWith('design/cards/')
      ? `${writes(path)} (design/CANVAS.md#making-the-snapshots-and-jpgs). Change its component or its states in \`lib/design/states.mts\`, then run the workflow. If a card image looks wrong, raise a Bug that names the component.`
      : `${writes(path)} (design/CANVAS.md#making-the-snapshots-and-jpgs). Change its board in \`design/canvas/\`, then run the workflow. If a snapshot looks wrong, raise a Bug that names the screen.`;

  const ciReason = (path: string) =>
    `${writes(path)}. Never edit it. In a merge conflict, run \`git checkout --theirs -- ${path}\`, then ask in the PR for a run of the workflow. If a snapshot looks wrong or the app can't match it, say so in the PR and raise a Bug that names the screen.`;

  it('has one entry in settings.json and none in review-settings.json', () => {
    const matchers = (file: string) =>
      preToolUseOf(`.github/agent/${file}`)?.map(({ matcher }) => matcher);

    expect(matchers('settings.json')).toEqual(['Bash', 'Edit|Write']);
    expect(matchers('review-settings.json')).toEqual(['Bash', 'Write']);
  });

  // A 20,000-character body is a Write, not a command, so the command parser never sees it.
  it('allows a Write of /tmp/agent-body.md with a body of 20,000 characters', () => {
    expect(
      runHook(
        '.github/agent/settings.json',
        'Edit|Write',
        {
          tool_input: {
            content: 'x'.repeat(20_000),
            file_path: BODY,
          },
          tool_name: 'Write',
        },
        { CLAUDE_PROJECT_DIR: main, GITHUB_WORKSPACE: workspace }
      )
    ).toBeUndefined();
  });

  it.each([page, jpg, card])('the CI hook denies %s', path => {
    const output = ci(path);

    expect(output.permissionDecision).toBe('deny');
    expect(reasonOf(output)).toBe(ciReason(path));
  });

  it.each([page, jpg, card])('the local hook denies %s', path => {
    const output = local(path);

    expect(output.permissionDecision).toBe('deny');
    expect(reasonOf(output)).toBe(localReason(path));
  });

  it('gives the card image reason for a card image and not for a snapshot', () => {
    expect(reasonOf(local(card))).toContain('lib/design/states.mts');
    expect(reasonOf(local(page))).not.toContain('lib/design/states.mts');
  });

  it('denies design/canvas/ in the CI hook only', () => {
    const output = ci('design/canvas/project/index.html');

    expect(output.permissionDecision).toBe('deny');
    expect(reasonOf(output)).toBe(canvasReason);
    expect(local('design/canvas/project/index.html')).toBeUndefined();
  });

  it.each([
    'design/source/kse-birth.svg',
    'design/source/fonts.css',
    'design/DESIGN.md',
    'app/page.tsx',
  ])('allows %s', path => {
    expect(ci(path)).toBeUndefined();
    expect(local(path)).toBeUndefined();
  });

  it.each([
    [`${main}/${page}`, page],
    [`${main}/.claude/worktrees/feat-x/${page}`, page],
    [`${workspace}/${page}`, page],
    [`${main}/${card}`, card],
    [`${workspace}/.claude/worktrees/feat-x/${jpg}`, jpg],
  ])('treats %s as %s', (absolute, relative) => {
    expect(reasonOf(ci(absolute))).toBe(ciReason(relative));
    expect(reasonOf(local(absolute))).toBe(localReason(relative));
  });

  it('treats an absolute path to an allowed file as the relative path', () => {
    expect(ci(`${main}/app/page.tsx`)).toBeUndefined();
    expect(local(`${workspace}/design/source/kse-birth.svg`)).toBeUndefined();
    expect(ci(`${workspace}/design/canvas/project/index.html`)).toMatchObject({
      permissionDecision: 'deny',
    });
  });

  it('does not match a path that only ends like a generated one', () => {
    expect(ci('app/design/source/map-desktop.html')).toBeUndefined();
    expect(ci('design/source/sub/map-desktop.html')).toBeUndefined();
    expect(ci('design/cards/Alert-1440.jpg')).toBeUndefined();
  });

  it('denies a Write as an Edit', () => {
    expect(ci(page, {}, 'Write').permissionDecision).toBe('deny');
  });

  it('makes the local hook silent when GITHUB_ACTIONS is true', () => {
    const env = { GITHUB_ACTIONS: 'true' };

    expect(local(page, env)).toBeUndefined();
    expect(local(card, env)).toBeUndefined();
    expect(ci(page, env).permissionDecision).toBe('deny');
  });
});

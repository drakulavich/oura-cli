import { describe, it, expect } from 'bun:test';
import { join } from 'path';
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { formatFromArgv } from './lib/format-resolve.js';

const ENTRY = join(import.meta.dir, 'index.ts');

// End-to-end through src/index.ts: everything here is piped (no TTY), so errors must be
// a single JSON envelope on stderr with nothing on stdout.
async function run(...argv: string[]) {
  const proc = Bun.spawn(['bun', 'run', ENTRY, '--db', ':memory:', ...argv], {
    stdout: 'pipe',
    stderr: 'pipe',
    env: { ...process.env, FORCE_COLOR: undefined },
    cwd: join(import.meta.dir, '..'),
  });
  const [stdout, stderr] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text()]);
  const code = await proc.exited;
  return { stdout, stderr, code };
}

function envelope(stderr: string) {
  const lines = stderr.trim().split('\n');
  expect(lines).toHaveLength(1);
  return JSON.parse(lines[0]!).error as { code: string; message: string; hint?: string };
}

describe('errors raised before a command runs', () => {
  it('unknown command → BAD_ARGS envelope, empty stdout, exit 1, no ANSI', async () => {
    const { stdout, stderr, code } = await run('bogus-cmd', '--format', 'json');
    expect(stdout).toBe('');
    expect(stderr).not.toContain('\u001b');
    const e = envelope(stderr);
    expect(e.code).toBe('BAD_ARGS');
    expect(e.message).toBe('Unknown command "bogus-cmd".');
    expect(code).toBe(1);
  });

  it.each([
    [['db', 'reset'], 'sync'],
    [['db', 'import'], 'sync'],
    [['hr', 'today'], 'fetch <collection>'],
    [['sleep', 'week'], 'fetch <collection>'],
  ])('removed command %j points at its replacement', async (argv, expected) => {
    const { stdout, stderr, code } = await run(...argv);
    expect(stdout).toBe('');
    expect(envelope(stderr).hint).toContain(expected);
    expect(code).toBe(1);
  });

  it('missing positional → BAD_ARGS naming the argument', async () => {
    const { stdout, stderr, code } = await run('fetch');
    expect(stdout).toBe('');
    expect(envelope(stderr).message).toContain('COLLECTION');
    expect(code).toBe(1);
  });

  it('no command on a pipe → BAD_ARGS with a --help hint', async () => {
    const { stdout, stderr, code } = await run();
    expect(stdout).toBe('');
    expect(envelope(stderr).hint).toContain('--help');
    expect(code).toBe(1);
  });

  // #61: both used to say "Run `oura-cli --help`", and a bare `db` listed nothing.
  it('bare db and a misspelt db subcommand point at `oura-cli db --help` with the subcommand list', async () => {
    const bare = await run('db'); // run() adds `--db :memory:`, which citty used to report as the unknown command ":memory:"
    expect(bare.stdout).toBe('');
    expect(envelope(bare.stderr).message).toBe('"db" needs a subcommand.');
    expect(envelope(bare.stderr).hint).toBe('`oura-cli db` takes one of: today, date, week, trends, stats, rows. Run `oura-cli db --help` for details.');
    expect(bare.code).toBe(1);

    const typo = await run('db', 'toady');
    expect(envelope(typo.stderr).message).toBe('Unknown command "toady".');
    expect(envelope(typo.stderr).hint).toContain('oura-cli db --help');
  });

  it('--help and --version still render through citty', async () => {
    const help = await run('--help');
    expect(help.code).toBe(0);
    expect(help.stdout).toContain('fetch');
    // run() prepends --db, so this also proves --version works next to other flags.
    const version = await run('--version');
    expect(version.code).toBe(0);
    expect(version.stdout.trim()).toMatch(/^\d+\.\d+\.\d+$/);
  });
});

describe('undeclared arguments end to end', () => {
  it("fetch sleep --dayz 7 → BAD_ARGS instead of today's data", async () => {
    const { stdout, stderr, code } = await run('fetch', 'sleep', '--dayz', '7');
    expect(stdout).toBe('');
    expect(envelope(stderr).message).toContain('--dayz');
    expect(code).toBe(1);
  });

  it('db trends -5 → BAD_ARGS instead of the 30-day default', async () => {
    const { stdout, stderr, code } = await run('db', 'trends', '-5');
    expect(stdout).toBe('');
    expect(envelope(stderr).message).toContain('-5');
    expect(code).toBe(1);
  });

  it('--version in a value position is a bad value, not a version request', async () => {
    const { stdout, stderr, code } = await run('fetch', 'sleep', '--day', '--version');
    expect(stdout).toBe('');
    expect(envelope(stderr).code).toBe('BAD_ARGS');
    expect(code).toBe(1);
  });

  it.each([[['healthcheck', '--bogus', 'extra']], [['describe', '--bogus']], [['manifest', 'extra']]])(
    'commands outside the runner reject undeclared arguments too: %j',
    async (argv) => {
      const { stdout, stderr, code } = await run(...argv);
      expect(stdout).toBe('');
      expect(envelope(stderr).code).toBe('BAD_ARGS');
      expect(code).toBe(1);
    },
  );

  it('describe and manifest still accept the global flags the normaliser hoists onto them', async () => {
    const { stdout, code } = await run('--format', 'json', 'describe');
    expect(code).toBe(0);
    expect(JSON.parse(stdout).commands.length).toBeGreaterThan(5);
  });

  it('a prototype member is an unknown command, not a silent exit 0', async () => {
    const { stdout, stderr, code } = await run('constructor');
    expect(stdout).toBe('');
    expect(envelope(stderr).message).toBe('Unknown command "constructor".');
    expect(code).toBe(1);
  });

  it('positionals after `--` are reported as typed, without the hoisted global flags', async () => {
    const { stderr } = await run('db', 'today', '--', 'foo');
    const e = envelope(stderr);
    expect(e.message).toContain('foo');
    expect(e.message).not.toContain('--db');
  });

  it('a global flag after the subcommand is still accepted', async () => {
    const { stdout, code } = await run('db', 'today', '--format', 'json', '--no-color');
    expect(code).toBe(0);
    expect(JSON.parse(stdout).day).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe('a global flag between a command and its subcommand', () => {
  // #79: the flag's value was read as a sub-subcommand name, so `db --format json today`
  // failed with Unknown command "json" — and with --db it echoed the whole path back.
  it.each([[['db', '--format', 'json', 'today']], [['db', '--tz', 'UTC', 'today', '--format', 'json']], [['db', '--no-color', 'today', '--format', 'json']]])(
    'accepts %j',
    async (argv) => {
      const { stdout, stderr, code } = await run(...argv);
      expect(stderr).toBe('');
      expect(code).toBe(0);
      expect(JSON.parse(stdout).day).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    },
  );
});

describe('a global flag whose value is missing swallows the next flag', () => {
  it('reads `--token --format json` as a token, the way citty parses it', async () => {
    // Documented, not fixed: mri gives the value slot to the next token whatever it looks like,
    // so `--token` with no value takes `--format` and leaves `json` as the command. Changing this
    // would mean second-guessing which values are "really" flags.
    const { stderr, code } = await run('db', '--token', '--format', 'json', 'today');
    const e = envelope(stderr);
    expect(e.code).toBe('BAD_ARGS');
    expect(e.message).toContain('json');
    expect(code).toBe(1);
  });
});

describe('a --format with no value (#121)', () => {
  it.each([[['db', 'today', '--format']], [['db', 'today', '--format=']], [['db', 'today', '--format', '']]])(
    'is reported as missing, with a hint, on the JSON envelope: %j',
    async (argv) => {
      const { stdout, stderr, code } = await run(...argv);
      expect(stdout).toBe('');
      const e = envelope(stderr);
      expect(e.message).toBe('--format has no value');
      expect(e.hint).toContain('json');
      expect(code).toBe(1);
    },
  );
});

describe('--format validation across every command', () => {
  // #81: the enum lives in the format resolver, which the JSON-only commands never reach, so
  // `--format xml` exited 0 for describe, manifest and healthcheck and 1 everywhere else.
  it.each([[['describe']], [['manifest']], [['healthcheck']], [['doctor', '--offline']], [['db', 'today']]])(
    'rejects an unknown --format for %j',
    async (argv) => {
      const { stdout, stderr, code } = await run(...argv, '--format', 'xml');
      expect(stdout).toBe('');
      const e = envelope(stderr);
      expect(e.code).toBe('BAD_ARGS');
      expect(e.message).toContain('xml');
      expect(code).toBe(1);
    },
  );

  // #154: the JSON-only commands printed JSON with exit 0 for --format table, so the flag vanished.
  it.each([[['describe']], [['manifest']], [['healthcheck']], [['fetch', 'sleep']]])('refuses --format table for the JSON-only %j', async (argv) => {
    const { stdout, stderr, code } = await runWithoutToken(...argv, '--format', 'table');
    // --format table also asks for the text error, as for any other command; exit 1 is BAD_ARGS.
    expect(stdout).toBe('');
    expect(stderr.trim().split('\n')).toEqual([
      'error: This command prints JSON only; --format table is not available.',
      '  hint: Pass --format json, or leave --format out.',
    ]);
    expect(code).toBe(1);
  });

  it('still prints JSON for a JSON-only command given --format json (#154)', async () => {
    const { stdout, code } = await run('healthcheck', '--format', 'json');
    expect(JSON.parse(stdout).ok).toBe(true);
    expect(code).toBe(0);
  });

  it('rejects an unknown --format for login too, in its own text envelope', async () => {
    // login is the one interactive command: CLAUDE.md keeps it on text errors, so it never
    // produces the JSON envelope the cases above assert. The rejection itself is the same.
    const { stdout, stderr, code } = await run('login', '--format', 'xml');
    expect(stdout).toBe('');
    expect(stderr).toContain('Unknown --format value: "xml"');
    expect(code).toBe(1);
  });

  it('reports the same error for a bad format whichever path validates it', async () => {
    // execute() resolves the format before checking flag names; the JSON-only commands call
    // assertKnownArgs directly. Both now name the format first.
    const viaRunner = envelope((await run('db', 'today', '--format', 'xml', '--bogus', '1')).stderr);
    const viaAssert = envelope((await run('describe', '--format', 'xml', '--bogus', '1')).stderr);
    expect(viaRunner.message).toBe(viaAssert.message);
    expect(viaRunner.message).toContain('xml');
  });

  it('still accepts json and table where they are meaningful', async () => {
    expect((await run('describe', '--format', 'json')).code).toBe(0);
    expect((await run('db', 'today', '--format', 'table')).code).toBe(0);
  });
});

describe('formatFromArgv', () => {
  it('honours a valid explicit --format in either spelling', () => {
    expect(formatFromArgv(['db', '--format', 'json'], true)).toBe('json');
    expect(formatFromArgv(['--format=table', 'db'], false)).toBe('table');
  });
  it('falls back to the TTY default when --format is missing or invalid', () => {
    expect(formatFromArgv(['db'], true)).toBe('table');
    expect(formatFromArgv(['db'], false)).toBe('json');
    expect(formatFromArgv(['--format', 'yaml'], false)).toBe('json');
  });
  it("does not read --format out of another flag's value position", () => {
    expect(formatFromArgv(['--token', '--format', 'db'], true)).toBe('table');
  });
});

describe('help fits an 80-column terminal (#130)', () => {
  const ANSI = new RegExp(String.fromCharCode(27) + '\\[[0-9;]*m', 'g');
  const COMMANDS = [
    [],
    ['login'],
    ['describe'],
    ['healthcheck'],
    ['doctor'],
    ['manifest'],
    ['fetch'],
    ['sync'],
    ['report'],
    ['db'],
    ['db', 'today'],
    ['db', 'date'],
    ['db', 'week'],
    ['db', 'trends'],
    ['db', 'stats'],
    ['db', 'rows'],
  ];

  it('keeps every line of every --help within 80 columns, bar the root USAGE line that lists all commands', async () => {
    for (const cmd of COMMANDS) {
      const { stdout, code } = await run(...cmd, '--help');
      expect(code).toBe(0);
      const over = stdout
        .split('\n')
        .map((l) => l.replace(ANSI, '').trimEnd())
        .filter((l) => l.length > 80 && !l.startsWith('USAGE'));
      expect(over).toEqual([]);
    }
  }, 60_000);

  it('ends no help line in spaces, which wrap an 80-column terminal though the text fits (#147)', async () => {
    for (const cmd of COMMANDS) {
      const { stdout } = await run(...cmd, '--help');
      expect({ cmd, padded: stdout.split('\n').filter((l) => / $/.test(l.replace(ANSI, ''))) }).toEqual({
        cmd,
        padded: [],
      });
    }
  }, 60_000);

  it('ends no help line in spaces when citty colours it, the padding sitting before the closing colour code (#147, #180)', async () => {
    // citty 0.2.2 colours nothing under CI or TEST, whatever FORCE_COLOR says.
    const env: Record<string, string | undefined> = { ...process.env, FORCE_COLOR: '1', TERM: 'xterm-256color' };
    for (const k of ['NO_COLOR', 'CI', 'TEST']) delete env[k];
    const proc = Bun.spawn(['bun', 'run', ENTRY, '--db', ':memory:', 'sync', '--help'], { stdout: 'pipe', env, cwd: join(import.meta.dir, '..') });
    const stdout = await new Response(proc.stdout).text();
    expect(await proc.exited).toBe(0);
    expect(ANSI.test(stdout)).toBe(true);
    expect(stdout.split('\n').filter((l) => / $/.test(l.replace(ANSI, '')))).toEqual([]);
  });

  it('names a db subcommand in full on its USAGE line (#147)', async () => {
    const { stdout } = await run('db', 'rows', '--help');
    expect(
      stdout
        .split('\n')
        .map((l) => l.replace(ANSI, ''))
        .find((l) => l.startsWith('USAGE')),
    ).toBe('USAGE oura-cli db rows [OPTIONS] <COLLECTION>');
  });

  it('lists the collections when fetch or db rows is given none, since the help line no longer can', async () => {
    for (const cmd of [['fetch'], ['db', 'rows']]) {
      const e = envelope((await run(...cmd)).stderr);
      expect(e.message).toBe('Missing required positional argument: COLLECTION.');
      expect(e.hint).toMatch(/^Valid collections: sleep, readiness, .*, ring\b/);
    }
  });
});

describe('colour mode is decided before citty loads', () => {
  // citty reads NO_COLOR when its module is evaluated, so the import that applies --no-color must
  // come first; a later position silently coloured `--help` (#80). Pinned here because a re-sort
  // of the import block is exactly the edit that breaks it.
  it('the first import of src/index.ts is ./lib/apply-color-mode.js', async () => {
    const text = await Bun.file(ENTRY).text();
    const firstImport = text.split('\n').find((l) => l.startsWith('import '));
    expect(firstImport).toBe("import './lib/apply-color-mode.js';");
  });
});

// A temp home with no token and its own cache, so nothing here reads the user's token or database.
async function runWithoutToken(...argv: string[]) {
  const home = mkdtempSync(join(tmpdir(), 'oura-no-token-'));
  const env: Record<string, string | undefined> = {
    ...process.env,
    HOME: home,
    OURA_TOKEN_PATH: join(home, '.oura-token'),
    OURA_DB_PATH: join(home, 'oura.db'),
  };
  delete env.OURA_TOKEN;
  delete env.FORCE_COLOR;
  const proc = Bun.spawn(['bun', 'run', ENTRY, ...argv], {
    stdout: 'pipe',
    stderr: 'pipe',
    env,
    cwd: join(import.meta.dir, '..'),
  });
  const [stdout, stderr] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text()]);
  const code = await proc.exited;
  rmSync(home, { recursive: true, force: true });
  return { stdout, stderr, code };
}

describe('sync checks its own flags before it looks for a token (#145)', () => {
  it.each([
    [['sync', '--to', '2026-09-01'], '--to requires --from.'],
    [['sync', '--from', '2026-02-30'], '--from must be a real YYYY-MM-DD date, got "2026-02-30".'],
    [['sync', '--prune=bogus'], '--prune: unknown collection: bogus.'],
  ])('%j → BAD_ARGS, not TOKEN_MISSING', async (argv, message) => {
    const { stdout, stderr, code } = await runWithoutToken(...argv);
    expect(stdout).toBe('');
    expect(envelope(stderr)).toMatchObject({ code: 'BAD_ARGS', message });
    expect(code).toBe(1);
  });
});

describe('a flag given without a value says so (#148)', () => {
  it.each([
    [['db', 'today', '--tz'], '--tz', 'OURA_TZ or the system timezone'],
    [['report', '--period'], '--period', 'week'],
    [['fetch', 'sleep', '--token'], '--token', 'the token file'],
    [['sync', '--token', ''], '--token', 'the token file'],
    [['db', 'today', '--token'], '--token', 'the token file'],
  ])('%j → BAD_ARGS naming the flag', async (argv, flag, fallback) => {
    const { stdout, stderr, code } = await runWithoutToken(...argv);
    expect(stdout).toBe('');
    expect(envelope(stderr)).toEqual({
      code: 'BAD_ARGS',
      message: `${flag} has no value`,
      hint: `Pass a value, or remove ${flag} to fall back to ${fallback}.`,
    });
    expect(code).toBe(1);
  });

  it('login --token "" refuses instead of falling through to the prompt', async () => {
    const { stdout, stderr, code } = await runWithoutToken('login', '--token', '');
    expect(stdout).toBe('');
    expect(stderr).toBe('error: --token has no value\n  hint: Pass a value, or remove --token to fall back to the interactive prompt.\n');
    expect(code).toBe(1);
  });
});

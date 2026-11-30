#!/usr/bin/env node
// Pre-tool-use hook: blocks edits and destructive shell commands on existing tracked tests
// and on guardrail files. New test files are allowed. The CI Test guard is the real check;
// this hook only gives the agent an early answer. Exit code 2 blocks the tool call.
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const TEST_FILE = /(^|\/)(__tests__|tests?|e2e)\/|\.(test|spec)\.[cm]?[jt]sx?$|(^|\/)test_[^/]+\.py$|_test\.py$/;
const GUARDRAIL = /^(\.github\/|\.claude\/|CLAUDE\.md$|CODEOWNERS$|docs\/workflow-rules\.md$)|(^|\/)((vitest|playwright|jest)\.config\.|pytest\.ini$|conftest\.py$|pyproject\.toml$)/;
const DESTRUCTIVE = /(^|[\s;&|(])(rm|mv|cp|truncate|unlink|tee|sed\s+-i|perl\s+-[a-z]*i|git\s+(checkout|restore|rm|mv|reset|stash|clean))\b|>{1,2}/;

const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();
let tracked = [];
try { tracked = execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean); } catch { /* not a repo */ }
const trackedSet = new Set(tracked);
const isProtected = rel => GUARDRAIL.test(rel) || (TEST_FILE.test(rel) && trackedSet.has(rel));

function block(reason) {
  process.stderr.write(`Blocked by protect-tests hook: ${reason}\nExisting tests and guardrail files are owner-only. Add new tests in a new file, or ask the owner.\n`);
  process.exit(2);
}

let raw = '';
process.stdin.on('data', d => { raw += d; });
process.stdin.on('end', () => {
  let input;
  try { input = JSON.parse(raw); } catch { block('could not parse hook input (fail closed)'); }
  const { tool_name: tool, tool_input: args = {} } = input;

  if (tool === 'Bash') {
    const cmd = String(args.command || '');
    if (!DESTRUCTIVE.test(cmd)) process.exit(0);
    const hit = tracked.filter(isProtected).find(f => cmd.includes(f) || cmd.includes(path.basename(f)));
    const dirHit = /(\.github|\.claude|CLAUDE\.md|__tests__|e2e\/)/.test(cmd);
    if (hit || dirHit) block(`destructive command touches a protected path (${hit || 'guardrail/test folder'})`);
    process.exit(0);
  }

  const file = args.file_path || args.notebook_path;
  if (!file) process.exit(0);
  const rel = path.relative(root, path.resolve(root, file)).split(path.sep).join('/');
  if (isProtected(rel)) block(`${rel} is protected`);
  process.exit(0);
});

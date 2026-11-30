// Test guard: fails a PR that deletes, renames, modifies or skips existing tests,
// or changes CI / agent guardrails, unless the owner approved this exact head commit with the label.
// Runs from the base branch; reads the PR head only through `git diff`.

const TEST_FILE = /(^|\/)(__tests__|tests?|e2e)\/|\.(test|spec)\.[cm]?[jt]sx?$|(^|\/)test_[^/]+\.py$|_test\.py$/;
const GUARDRAIL = /^(\.github\/|\.claude\/|CLAUDE\.md$|CODEOWNERS$|docs\/workflow-rules\.md$|(vitest|playwright|jest)\.config\.|pytest\.ini$|conftest\.py$)/;
const SKIP_PATTERN = /\b(describe|it|test)\.(skip|only|todo)\b|\b(xit|xdescribe|xtest|fit|fdescribe)\s*\(|@pytest\.mark\.(skip|skipif|xfail)|pytest\.skip\(/;

async function run(exec, args) {
  let out = '';
  await exec.exec('git', args, { silent: true, listeners: { stdout: d => { out += d.toString(); } } });
  return out;
}

export default async function guard({ github, context, core, exec }) {
  const { BASE_SHA, HEAD_SHA, OWNER_LOGIN, APPROVAL_LABEL } = process.env;
  const range = `${BASE_SHA}...${HEAD_SHA}`;
  const problems = [];

  const status = await run(exec, ['diff', '--name-status', '-M', range]);
  for (const line of status.split('\n').filter(Boolean)) {
    const [code, ...paths] = line.split('\t');
    const oldPath = paths[0];
    const kind = code[0];
    if (GUARDRAIL.test(oldPath) || (paths[1] && GUARDRAIL.test(paths[1]))) problems.push(`guardrail file changed: ${paths.join(' -> ')}`);
    if (TEST_FILE.test(oldPath) && kind !== 'A') problems.push(`existing test ${kind === 'D' ? 'deleted' : kind === 'R' ? 'renamed' : 'modified'}: ${paths.join(' -> ')}`);
  }

  const diff = await run(exec, ['diff', '-U0', range]);
  let file = '';
  for (const line of diff.split('\n')) {
    if (line.startsWith('+++ ')) { file = line.replace(/^\+\+\+ b\//, ''); continue; }
    if (line.startsWith('+') && TEST_FILE.test(file) && SKIP_PATTERN.test(line)) problems.push(`skip/only added in ${file}: ${line.slice(1).trim().slice(0, 120)}`);
  }

  if (problems.length === 0) { core.info('Test guard: no protected changes.'); return; }

  const pr = context.payload.pull_request;
  const labelled = pr.labels.some(l => l.name === APPROVAL_LABEL);
  let approved = false;
  if (labelled) {
    const events = await github.paginate(github.rest.issues.listEvents, { ...context.repo, issue_number: pr.number, per_page: 100 });
    const last = events.filter(e => e.event === 'labeled' && e.label?.name === APPROVAL_LABEL).pop();
    const head = await github.rest.repos.getCommit({ ...context.repo, ref: HEAD_SHA });
    const headTime = new Date(head.data.commit.committer.date);
    approved = last?.actor?.login === OWNER_LOGIN && new Date(last.created_at) >= headTime;
  }

  const summary = problems.map(p => `- ${p}`).join('\n');
  if (approved) { core.notice(`Protected changes approved by ${OWNER_LOGIN} for ${HEAD_SHA}:\n${summary}`); return; }
  core.setFailed(`Protected changes need the owner's "${APPROVAL_LABEL}" label on this exact commit:\n${summary}`);
}

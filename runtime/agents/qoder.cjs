// Qoder CN's CLI (`qoderclicn`) as an agent runtime. It is a Claude
// Code-shaped CLI: stream-json out, the same event and transcript shapes,
// so it runs on claude.cjs's loop with a profile of its own. Where it
// differs, each verified against qoderclicn 1.1.112 (its --help, its
// bundled source, and probe turns):
//   - approvals: with `--input-format stream-json` the CLI has no approval
//     channel at all (anything that needs approval is denied with "this
//     session has no approval surface"), and it refuses
//     `--permission-prompt-tool stdio` beside stream-json input. With the
//     prompt on the command line, `--permission-prompt-tool stdio` turns
//     stdin into the approval channel: `control_request` / `can_use_tool`
//     out, `control_response` in, the same shapes as Claude Code's. So the
//     prompt is the last argument, images ride as `--attachment` files
//     (repeatable), and the CLI exits on its own after the result.
//   - no --verbose; --include-partial-messages and --resume-session-at are
//     accepted though --help does not list them
//   - permission modes are spelled default / auto / bypass_permissions
//   - effort is `--reasoning-effort`; --help lists no levels, the CLI's
//     error for an unknown level does ("Valid values are: ...")
//   - sessions live under ~/.qoder-cn/projects, same slug rule
//   - there is no model-list command (the CLI fetches its catalog from the
//     server at startup), so the picker offers `auto` plus every model the
//     person's own ~/.qoder-cn/settings.json names, each with the effort set
//     there; a name the CLI does not know falls back to `auto` inside it
'use strict';

const path = require('node:path');
const os = require('node:os');
const fsp = require('node:fs').promises;
const { childEnv: envWith, execAgentFile } = require('./where.cjs');
const { createStreamJsonRuntime } = require('./claude.cjs');

const QODER_HOME = process.env.QODERCN_CONFIG_DIR || path.join(os.homedir(), '.qoder-cn');

async function qoderModels() {
  const names = ['auto'];
  const effortOf = new Map();
  let configured = null;
  try {
    const s = JSON.parse(await fsp.readFile(path.join(QODER_HOME, 'settings.json'), 'utf8'));
    if (typeof s?.model?.name === 'string' && s.model.name) configured = s.model.name;
    for (const [key, pref] of Object.entries(s?.model?.preferences ?? {})) {
      const name = key.startsWith('qoder/') ? key.slice('qoder/'.length) : key;
      if (!name) continue;
      if (!names.includes(name)) names.push(name);
      if (typeof pref?.reasoning?.effort === 'string') effortOf.set(name, pref.reasoning.effort);
    }
  } catch { /* no settings yet: auto only */ }
  if (configured && !names.includes(configured)) names.push(configured);
  return {
    models: names.map((n) => ({ provider: 'qoder', id: n, name: n, reasoning: true, vision: true, ...(effortOf.has(n) ? { defaultEffort: effortOf.get(n) } : {}) })),
    default: `qoder/qoder/${configured ?? 'auto'}`,
  };
}

/** The effort levels the CLI accepts, in its own words, from its error for
 *  an unknown level; the CLI refuses before reading any input, so no turn
 *  runs. Empty when the wording changes. */
function readEfforts(bin, profile) {
  return new Promise((resolve) => {
    const child = execAgentFile(bin, ['-p', '--output-format', 'stream-json', '--input-format', 'stream-json', '--no-session-persistence', '--reasoning-effort', '__thoughtdag_probe__'],
      { env: envWith(profile.extraHomes), timeout: 8000, maxBuffer: 1 << 20 }, (_err, stdout, stderr) => {
        const m = `${stdout}\n${stderr}`.match(/Valid values are:\s*([a-z0-9_, -]+)\./i);
        resolve(m ? m[1].split(',').map((s) => s.trim()).filter(Boolean) : []);
      });
    try { child.stdin?.end(); } catch { /* gone */ }
  });
}

const QODER_PROFILE = {
  provider: 'qoder',
  bin: 'qoderclicn',
  extraHomes: [],
  projectsDir: path.join(QODER_HOME, 'projects'),
  rulePrefix: 'qoder:',
  effortFlag: '--reasoning-effort',
  readEfforts,
  modes: { ask: 'default', auto: 'auto', allow: 'bypass_permissions' },
  baseArgs: ['-p', '--output-format', 'stream-json', '--include-partial-messages'],
  promptArgs: ['--permission-prompt-tool', 'stdio'],
  promptVia: 'argv',
  attachFlag: '--attachment',
  models: qoderModels,
  configuredEffort: async () => null,
};

const createQoderRuntime = (opts) => createStreamJsonRuntime(QODER_PROFILE, opts);

module.exports = { createQoderRuntime };

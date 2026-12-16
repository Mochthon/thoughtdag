// Qoder CN's CLI (`qoderclicn`) as an agent runtime. It is a Claude
// Code-shaped CLI: the same stream-json protocol both ways and the same
// transcript shapes, so it runs on claude.cjs's loop with a profile of its
// own. Where it differs, each verified against `qoderclicn --help` (1.1.112)
// and a probe turn:
//   - no --verbose; --include-partial-messages and --resume-session-at are
//     accepted though --help does not list them
//   - --permission-prompt-tool stdio cannot be combined with
//     --input-format stream-json, so it is not passed: approvals follow the
//     CLI's own print-mode rules, and a control request it does send is
//     still answered on stdin by the shared loop
//   - permission modes are spelled default / auto / bypass_permissions
//   - --reasoning-effort lists no levels in --help, so none are offered and
//     the CLI's own setting stands
//   - sessions live under ~/.qoder-cn/projects, same slug rule
//   - there is no model-list command (the CLI fetches its catalog from the
//     server at startup), so the picker offers `auto` plus every model the
//     person's own ~/.qoder-cn/settings.json names; a name the CLI does not
//     know falls back to `auto` inside the CLI, with a notice
'use strict';

const path = require('node:path');
const os = require('node:os');
const fsp = require('node:fs').promises;
const { createStreamJsonRuntime } = require('./claude.cjs');

const QODER_HOME = process.env.QODERCN_CONFIG_DIR || path.join(os.homedir(), '.qoder-cn');

async function qoderModels() {
  const names = ['auto'];
  let configured = null;
  try {
    const s = JSON.parse(await fsp.readFile(path.join(QODER_HOME, 'settings.json'), 'utf8'));
    if (typeof s?.model?.name === 'string' && s.model.name) configured = s.model.name;
    for (const key of Object.keys(s?.model?.preferences ?? {})) {
      const name = key.startsWith('qoder/') ? key.slice('qoder/'.length) : key;
      if (name && !names.includes(name)) names.push(name);
    }
  } catch { /* no settings yet: auto only */ }
  if (configured && !names.includes(configured)) names.push(configured);
  return {
    models: names.map((n) => ({ provider: 'qoder', id: n, name: n, reasoning: true, vision: true })),
    default: `qoder/qoder/${configured ?? 'auto'}`,
  };
}

const QODER_PROFILE = {
  provider: 'qoder',
  bin: 'qoderclicn',
  extraHomes: [],
  projectsDir: path.join(QODER_HOME, 'projects'),
  rulePrefix: 'qoder:',
  effortFlag: '--reasoning-effort',
  modes: { ask: 'default', auto: 'auto', allow: 'bypass_permissions' },
  baseArgs: ['-p', '--output-format', 'stream-json', '--input-format', 'stream-json', '--include-partial-messages'],
  promptArgs: [],
  models: qoderModels,
  configuredEffort: async () => null,
};

const createQoderRuntime = (opts) => createStreamJsonRuntime(QODER_PROFILE, opts);

module.exports = { createQoderRuntime };

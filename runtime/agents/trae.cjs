// Trae CLI (`traecli`) as an agent runtime. It is a Codex fork: its
// `app-server` speaks Codex's JSON-RPC over stdio (initialize and model/list
// verified against traecli 0.219.0: the same result shapes, 28 models with
// their reasoning efforts), and its rollouts are Codex-shaped. So it runs on
// codex.cjs's loop with a profile of its own:
//   - the binary is `traecli` (also installed as `trae-cli`), under
//     ~/.local/share/trae-cli-dns/bin by its installer
//   - its home is ~/.trae (the app-server reports it as `codexHome`), its
//     config ~/.trae/traecli.toml, its rollouts ~/.trae/cli/sessions
//   - the model id is the list's `model` field, the same name
//     `traecli models` prints
//   - Codex's `auto_review` approvals reviewer is not assumed: auto mode asks
//     the person, as ask mode does
'use strict';

const path = require('node:path');
const os = require('node:os');
const { createAppServerRuntime } = require('./codex.cjs');

const TRAE_PROFILE = {
  provider: 'trae',
  prefix: 'trae/',
  bin: 'traecli',
  extraHomes: [path.join(os.homedir(), '.local', 'share', 'trae-cli-dns', 'bin')],
  home: () => path.join(os.homedir(), '.trae'),
  configFile: 'traecli.toml',
  rulePrefix: 'trae:',
  autoReview: false,
};

const createTraeRuntime = (opts) => createAppServerRuntime(TRAE_PROFILE, opts);

module.exports = { createTraeRuntime };

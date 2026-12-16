import type { ImportableConversation } from '../import-chat';

// Runner session dispatch: each adapter probes the text and answers null
// when the shape isn't its own. Order is by strictness of the signature
// (both look for distinctive line shapes, so misfires don't happen — but
// the contract is: first recognizer wins).
//
// Qoder writes Claude Code's line shapes and Trae's CLI writes Codex's.
// Their recognizers are gated on a signature the look-alike never writes
// (Qoder's `workspace-directories` opening event; Trae's session_meta
// provider) and run BEFORE the look-alike — otherwise it claims the file.
export async function anyRunnerSessionConversation(text: string): Promise<ImportableConversation | null> {
  const { qoderSessionConversation, claudeCodeSessionConversation } = await import('./claude-code-session');
  const qoder = qoderSessionConversation(text);
  if (qoder) return qoder;
  const cc = claudeCodeSessionConversation(text);
  if (cc) return cc;
  const { traeSessionConversation, codexSessionConversation } = await import('./codex-session');
  const trae = traeSessionConversation(text);
  if (trae) return trae;
  const codex = codexSessionConversation(text);
  if (codex) return codex;
  const { dshSessionConversation } = await import('./dsh-session');
  const dsh = dshSessionConversation(text);
  if (dsh) return dsh;
  const { piSessionConversation } = await import('./pi-session');
  return piSessionConversation(text);
}

/** Streaming dispatch: chunks of line-aligned text flow through EVERY
 *  collector (their per-line cost is one JSON.parse and their state stays
 *  small); whichever recognizes the session wins, in the same precedence
 *  as the string path. This is the ONLY road for sessions too big for one
 *  V8 string (a 619MB rollout is a real file). */
export async function streamRunnerConversation(
  read: () => Promise<string | null>,
): Promise<ImportableConversation | null> {
  const { ClaudeSessionCollector } = await import('./claude-code-session');
  const { CodexSessionCollector } = await import('./codex-session');
  const { DshSessionCollector } = await import('./dsh-session');
  const { PiSessionCollector } = await import('./pi-session');
  const qoder = new ClaudeSessionCollector('qoder');
  const cc = new ClaudeSessionCollector();
  const trae = new CodexSessionCollector('trae');
  const codex = new CodexSessionCollector();
  const dsh = new DshSessionCollector();
  const pi = new PiSessionCollector();
  const all = [qoder, cc, trae, codex, dsh, pi];
  let carry = '';
  for (let chunk = await read(); chunk !== null; chunk = await read()) {
    if (!chunk) continue;
    const text = carry + chunk;
    const lines = text.split('\n');
    carry = lines.pop() ?? '';
    for (const ln of lines) for (const c of all) c.feedLine(ln);
  }
  if (carry) for (const c of all) c.feedLine(carry);
  return qoder.toConversation() ?? cc.toConversation() ?? trae.toConversation() ?? codex.toConversation() ?? dsh.toConversation() ?? pi.toConversation();
}

/** Harvest dispatch: whichever adapter recognizes the session builds the
 *  branch that hangs off the experiment's departure node. */
export async function anyRunnerSessionAsBranch(
  text: string,
  anchorNode: { id: string; x: number; y: number },
): Promise<{ nodes: import('../../types').ThoughtNode[]; edges: import('../../types').ThoughtEdge[]; turnCount: number } | null> {
  const { qoderSessionAsBranch, claudeCodeSessionAsBranch } = await import('./claude-code-session');
  const qoder = qoderSessionAsBranch(text, anchorNode);
  if (qoder) return qoder;
  const cc = claudeCodeSessionAsBranch(text, anchorNode);
  if (cc) return cc;
  const { traeSessionAsBranch, codexSessionAsBranch } = await import('./codex-session');
  const trae = traeSessionAsBranch(text, anchorNode);
  if (trae) return trae;
  const codex = codexSessionAsBranch(text, anchorNode);
  if (codex) return codex;
  const { dshSessionAsBranch } = await import('./dsh-session');
  const dsh = dshSessionAsBranch(text, anchorNode);
  if (dsh) return dsh;
  const { piSessionAsBranch } = await import('./pi-session');
  return piSessionAsBranch(text, anchorNode);
}

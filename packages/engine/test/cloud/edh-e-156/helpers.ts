/** edh-e-156: the answer-everything scenario runner of edh-next-140's tests (copied, so a test file is not imported). */
import { type DecisionAnswer, type GameState, type ObjectId, type PlayerId } from '../../../src/index';
import { answer as manswer, pass as mpass } from '../../m12/rules/helpers';

export interface Script { optionIds?: (options: { id: string; label: string }[], prompt: string, min: number, max: number) => string[]; colors?: string[]; stopAt?: (s: GameState) => boolean; number?: number; targets?: ObjectId[]; yes?: (prompt: string) => boolean; option?: (options: { id: string; label: string }[], prompt: string) => string; objects?: (options: ObjectId[], prompt: string, s: GameState) => ObjectId[]; until?: (s: GameState) => boolean }
/** Answers whatever is asked, from the script, and passes priority until the stack is empty (or `until` holds). */
export function run(s0: GameState, sc: Script = {}): GameState {
  let s = s0;
  const targets = [...(sc.targets ?? [])];
  for (let i = 0; i < 400; i++) {
    const p = s.pending;
    if (p === null || p === undefined || s.result) break;
    let a: DecisionAnswer | undefined;
    const d = p as unknown as { min?: number; max?: number; prompt: string; player: PlayerId };
    if (p.kind === 'chooseTargets') {
      const t = p as unknown as { objects?: ObjectId[]; min?: number };
      const next = targets.shift();
      a = { kind: 'chooseTargets', targets: next !== undefined ? [/^p\d$/.test(next) ? { kind: 'player', id: next } : { kind: 'object', id: next }] : (t.objects ?? []).slice(0, t.min ?? 0).map((id) => ({ kind: 'object' as const, id })) } as DecisionAnswer;
    } else if (p.kind === 'payCost') a = { kind: 'payCost', auto: true };
    else if (p.kind === 'yesNo') a = { kind: 'yesNo', yes: sc.yes ? sc.yes(d.prompt) : true };
    else if (p.kind === 'chooseObjects') {
      const o = (p as unknown as { options: ObjectId[] }).options;
      a = { kind: 'chooseObjects', ids: sc.objects ? sc.objects(o, d.prompt, s) : o.slice(0, d.min ?? 0) };
    } else if (p.kind === 'chooseOption') {
      const o = (p as unknown as { options: { id: string; label: string }[] }).options;
      a = { kind: 'chooseOption', ids: sc.optionIds ? sc.optionIds(o, d.prompt, d.min ?? 1, d.max ?? 1) : [sc.option ? sc.option(o, d.prompt) : o[0]!.id] };
    } else if (p.kind === 'chooseNumber') a = { kind: 'chooseNumber', n: sc.number ?? d.min ?? 0 } as DecisionAnswer;
    else if (p.kind === 'order') a = { kind: 'order', ids: (p as unknown as { items: { id: string }[] }).items.map((x) => x.id) };
    else if (p.kind === 'chooseColor') { const o = (p as unknown as { options: string[] }).options; const c = o.includes('U') ? 'U' : o[0]!; sc.colors?.push(c); a = { kind: 'chooseColor', color: c } as DecisionAnswer; }
    else if (p.kind === 'declareAttackers') a = { kind: 'declareAttackers', attacks: [] } as DecisionAnswer;
    else if (p.kind === 'declareBlockers') a = { kind: 'declareBlockers', blocks: [] };
    else if (p.kind === 'priority') { if (sc.stopAt?.(s) === true) break; if (s.zones.stack.length === 0 && (sc.until === undefined || sc.until(s))) break; s = mpass(s); continue; }
    else throw new Error(`unexpected ${p.kind}: ${p.prompt}`);
    s = manswer(s, a);
  }
  return s;
}

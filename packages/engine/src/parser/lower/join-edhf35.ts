/**
 * edh-f-35 sentence join (parser/lower/ability.ts#buildProgram; Once and Future; CR 608.2c, 614.15): "Put up to one other target card from your graveyard on top of your library. Exile ~."
 * + "If at least three green mana was spent to cast ~, instead return those cards to your hand and exile ~.": the last sentence replaces what the sentences before it do with the
 * targets, so the three are joined and one template reads them (eff.edhf35.putOnTop.exileSelf.ifCond.insteadReturnThose). Only this exact shape.
 */
import type { Tok } from '../holes/tok';

const norms = (t: readonly Tok[]): string => t.map((x) => x.norm).join(' ');

export function joinEdhF35<P extends { tokens: Tok[] }>(pieces: readonly P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < pieces.length; i++) {
    const [p, b, c] = [pieces[i]!, pieces[i + 1], pieces[i + 2]];
    if (b !== undefined && c !== undefined && norms(p.tokens).startsWith('put ') && norms(p.tokens).endsWith(' on top of your library .') && norms(b.tokens) === 'exile ~ .'
      && norms(c.tokens).startsWith('if ') && norms(c.tokens).endsWith(' , instead return those cards to your hand and exile ~ .')) {
      out.push({ ...p, tokens: [...p.tokens, ...b.tokens, ...c.tokens] });
      i += 2;
      continue;
    }
    out.push(p);
  }
  return out;
}

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * The lowered steps of eff.edhf35.putOnTop.exileSelf.ifCond.insteadReturnThose: "those cards" are the ability's targets; the ones the sentences before returned are in your hand
 * already, so what the branch still returns is the target the guarded instruction would have put on top of your library. The template's pronoun hole cannot say that target (it
 * is announced in the same sentence), so the branch's object is written here: only for the exact shape the template builds (a guarded move of ONE target onto the library, the
 * `if` on the same condition with one move to hand, the exile of the object itself).
 */
export function insteadReturnThoseEdhF35(steps: unknown): void {
  if (!Array.isArray(steps)) return;
  for (let i = 0; i + 2 < steps.length; i++) {
    const [m, f, x] = [steps[i], steps[i + 1], steps[i + 2]];
    if (!isRec(m) || !isRec(f) || !isRec(x) || m['op'] !== 'move' || f['op'] !== 'if' || !isRec(m['guard']) || m['guard']['cond'] !== 'not' || !isRec(m['what']) || m['what']['ref'] !== 'target') continue;
    if (!same(m['to'], { zone: 'library', position: 'top' }) || !same(f['cond'], m['guard']['of']) || f['else'] !== undefined || !Array.isArray(f['then']) || f['then'].length !== 1) continue;
    const t = f['then'][0];
    if (!isRec(t) || t['op'] !== 'move' || !same(t['to'], { zone: 'hand' }) || Object.keys(t).length !== 3 || !same(x, { op: 'move', what: { ref: 'self' }, to: { zone: 'exile' } })) continue;
    // (review) only right after the return of ANOTHER target to its owner's hand ("those cards" are that one and this one); anything else keeps what the pronoun gave and the
    // renderer's fold refuses it (manual)
    const before = steps[i - 1];
    if (!isRec(before) || before['op'] !== 'move' || before['guard'] !== undefined || !same(before['to'], { zone: 'hand' }) || !isRec(before['what']) || before['what']['ref'] !== 'target' || before['what']['id'] === m['what']['id']) continue;
    t['what'] = { ...m['what'] };
  }
}

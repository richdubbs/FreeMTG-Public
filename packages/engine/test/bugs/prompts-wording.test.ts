/**
 * The words of the questions and log lines a player reads name the card, say what each option does in the card's words, show chosen numbers instead
 * of letters, name the face that is up, never show the template's "~" or an empty name, and log what was chosen (CR 608.2d, 701.38a, 701.55a, 708.2a,
 * 712.8a).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, viewFor, type GameState, type OracleCard } from '../../src/index';
import { act, answer, find, pass, scenario } from '../m3/scenario';
import { mpScenario } from '../m12/rules/helpers';

const prompt = (s: GameState, p = 'p1'): string => String((viewFor(s, p as 'p1').pending as any)?.prompt ?? '');
const logText = (s: GameState, from = 0): string => s.log.slice(from).map((l) => l.text).join('\n');
const payAll = (s: GameState): GameState => { while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true }); return s; };
const activation = (s: GameState, name: string, re?: RegExp) =>
  legalActions(s, 'p1').find((x) => x.kind === 'activate' && x.object === find(s, name, 'battlefield') && (!re || re.test(x.label)))!;

describe('optional steps name what the player may do', () => {
  it('70,000 Light-Years from Home: the "may" question has the search, not "the optional part of the effect"', () => {
    let s = scenario(['70,000 Light-Years from Home', 'Plains', 'Hill Giant', 'Mountain'], { p1: { hand: ['70,000 Light-Years from Home'], battlefield: ['Plains', 'Plains'] }, p2: { battlefield: ['Hill Giant'], library: ['Mountain'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, '70,000 Light-Years from Home', 'hand', 'p1') });
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Hill Giant', 'battlefield') }] });
    s = payAll(s); s = pass(s); s = pass(s);
    expect(s.pending?.kind).toBe('yesNo');
    expect(prompt(s, 'p2')).not.toMatch(/optional part of the effect/);
    expect(prompt(s, 'p2')).toMatch(/search/i);
    const n = s.log.length;
    s = answer(s, { kind: 'yesNo', yes: false });
    expect(logText(s, n)).not.toMatch(/optional part of the effect/);
  });

  it('Clockspinning: the two instructions are the options, not "first" / "second"', () => {
    let s = scenario(['Clockspinning', 'Island', 'Mind Stone'], { p1: { hand: ['Clockspinning'], battlefield: ['Island', 'Island', { name: 'Mind Stone', counters: { charge: 2, '+1/+1': 1 } }] }, p2: {} });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Clockspinning', 'hand', 'p1') });
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Mind Stone', 'battlefield') }] });
    s = payAll(s); s = pass(s); s = pass(s);
    if ((s.pending as any)?.options?.some((o: any) => /charge/.test(o.label))) s = answer(s, { kind: 'chooseOption', ids: [(s.pending as any).options.find((o: any) => /charge/.test(o.label)).id] });
    const labels = (viewFor(s, 'p1').pending as any).options.map((o: any) => o.label);
    expect(labels).not.toEqual(['first', 'second']);
    expect(labels.join('\n')).toMatch(/[Rr]emove/);
    const n = s.log.length;
    s = answer(s, { kind: 'chooseOption', ids: [(s.pending as any).options[1].id] });
    expect(logText(s, n)).not.toMatch(/chooses second/);
  });

  it('endure: the number of counters is the value of X and no rule number is in the sentence', () => {
    let s = scenario(['Krumar Initiate', 'Swamp'], { p1: { battlefield: ['Krumar Initiate', 'Swamp', 'Swamp', 'Swamp', 'Swamp'] }, p2: {} });
    s = act(s, activation(s, 'Krumar Initiate').action);
    if (s.pending?.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: 2 });
    s = payAll(s); s = pass(s); s = pass(s);
    expect(prompt(s)).toMatch(/put 2 \+1\/\+1 counters/);
    expect(prompt(s)).toMatch(/a 2\/2 white Spirit/);
    expect(prompt(s)).not.toMatch(/CR 701/);
  });

  it('a villainous choice gives the two options as the answers, with the card name for "~"', () => {
    let s = scenario(['Sycorax Commander', 'Mountain', 'Swamp', 'Lightning Bolt'], { p1: { hand: ['Sycorax Commander'], battlefield: ['Swamp', 'Mountain', 'Mountain', 'Mountain'] }, p2: { hand: ['Lightning Bolt', 'Mountain'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Sycorax Commander', 'hand', 'p1') });
    s = payAll(s); s = pass(s); s = pass(s); s = pass(s); s = pass(s);
    const v: any = viewFor(s, 'p2').pending;
    expect(v.prompt).not.toMatch(/~|--|First option: Yes/);
    expect(v.yesLabel).toMatch(/discard/i);
    expect(v.noLabel).toMatch(/Sycorax Commander deals/);
    const n = s.log.length;
    s = answer(s, { kind: 'yesNo', yes: false });
    expect(logText(s, n)).toMatch(/Sycorax Commander deals/);
  });

  it('an optional replacement effect says what it does', () => {
    let s = scenario(['Obstinate Familiar'], { p1: {}, p2: { battlefield: ['Obstinate Familiar'] } });
    for (let i = 0; i < 60 && s.pending?.kind !== 'yesNo'; i++) {
      if (s.pending?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] }); else s = pass(s);
    }
    expect(prompt(s, 'p2')).toMatch(/draw/);
    expect(prompt(s, 'p2')).not.toMatch(/apply this effect/);
  });

  it('skipping a draw step is logged as that, not "it would happen"', () => {
    let s = scenario(['Fasting'], { p1: { battlefield: ['Fasting'] }, p2: {} });
    for (let i = 0; i < 120 && !(s.turn.number === 3 && s.pending?.kind === 'yesNo'); i++) {
      if (s.pending?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] }); else s = pass(s);
    }
    expect(prompt(s)).toMatch(/draw step/);
    const n = s.log.length;
    s = answer(s, { kind: 'yesNo', yes: true });
    expect(logText(s, n)).not.toMatch(/it would happen/);
    expect(logText(s, n)).toMatch(/skips/);
  });
});

describe('template text and letters', () => {
  it('an activation log line names the card for "~" and does not glue the targets after a full stop', () => {
    let s = scenario(['Acorn Catapult', 'Plains', 'Hill Giant'], { p1: { battlefield: ['Acorn Catapult', 'Plains'] }, p2: { battlefield: ['Hill Giant'] } });
    s = act(s, activation(s, 'Acorn Catapult').action);
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Hill Giant', 'battlefield') }] });
    s = payAll(s);
    const line = viewFor(s, 'p2').log.map((e: any) => e.text).find((t: string) => t.startsWith('Alice activates'))!;
    expect(line).not.toMatch(/~|\. targeting/);
    expect(line).toMatch(/Acorn Catapult deals 1 damage/);
    expect(line).toMatch(/Hill Giant/);
  });

  it('mode labels name the card for "~"', () => {
    let s = scenario(["Megaton's Fate", 'Mountain', 'Mind Stone'], { p1: { hand: ["Megaton's Fate"], battlefield: Array(6).fill('Mountain') }, p2: { battlefield: ['Mind Stone'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, "Megaton's Fate", 'hand', 'p1') });
    const labels = (viewFor(s, 'p1').pending as any).options.map((o: any) => o.label);
    expect(labels.join('\n')).not.toMatch(/~/);
    expect(labels.join('\n')).toMatch(/Megaton's Fate deals 8 damage/);
  });

  it('"X target artifacts" shows the number chosen', () => {
    let s = scenario(["Builder's Bane", 'Mountain', 'Mind Stone'], { p1: { hand: ["Builder's Bane"], battlefield: Array(5).fill('Mountain') }, p2: { battlefield: ['Mind Stone', 'Mind Stone'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, "Builder's Bane", 'hand', 'p1') });
    s = answer(s, { kind: 'chooseNumber', n: 2 });
    expect(prompt(s)).not.toMatch(/\b[xX] target/);
    expect(prompt(s)).toMatch(/2 target artifacts/);
  });

  it('"Add {R} or {G}" asks without "(unit 1)"', () => {
    let s = scenario(['Karplusan Forest'], { p1: { battlefield: ['Karplusan Forest'] }, p2: {} });
    s = act(s, activation(s, 'Karplusan Forest', /\{R\} or \{G\}/).action);
    expect(prompt(s)).not.toMatch(/unit 1/);
    expect(prompt(s)).toMatch(/\{R\} or \{G\}/);
  });

  it('a blight cost asks without the count glued after "on"', () => {
    let s = scenario(['Dawnhand Dissident', 'Grizzly Bears'], { p1: { battlefield: ['Dawnhand Dissident', 'Grizzly Bears'] }, p2: {} });
    s = act(s, activation(s, 'Dawnhand Dissident', /Surveil/).action);
    expect(prompt(s)).not.toMatch(/counter on 1 to pay/);
    expect(prompt(s)).toMatch(/a -1\/-1 counter on/);
  });
});

describe('questions name the card and the kind', () => {
  it('"Choose an artifact", not "a artifact"', () => {
    let s = scenario(['Rite of Ruin', 'Mountain', 'Mind Stone', 'Ornithopter'], { p1: { hand: ['Rite of Ruin'], battlefield: [...Array(7).fill('Mountain'), 'Mind Stone', 'Ornithopter'] }, p2: { battlefield: ['Mind Stone', 'Ornithopter'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Rite of Ruin', 'hand', 'p1') });
    s = payAll(s); s = pass(s); s = pass(s);
    s = answer(s, { kind: 'chooseOption', ids: [(s.pending as any).options.find((o: any) => o.label === 'artifacts').id] });
    s = answer(s, { kind: 'chooseOption', ids: [(s.pending as any).options[0].id] });
    expect(prompt(s)).not.toMatch(/a artifact/);
    expect(prompt(s)).toMatch(/an artifact/);
  });

  it('a vote names the card', () => {
    let s = scenario(['Capital Punishment', 'Swamp', 'Hill Giant'], { p1: { hand: ['Capital Punishment'], battlefield: Array(6).fill('Swamp') }, p2: { battlefield: ['Hill Giant'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Capital Punishment', 'hand', 'p1') });
    s = payAll(s); s = pass(s); s = pass(s);
    expect(prompt(s)).toMatch(/Capital Punishment/);
    expect(prompt(s)).not.toMatch(/\(vote\)/);
  });

  it('"each player sacrifices" names the card and the kind', () => {
    let s = scenario(['Deadly Brew', 'Swamp', 'Forest', 'Hill Giant', 'Grizzly Bears', 'Mind Stone'], { p1: { hand: ['Deadly Brew'], battlefield: ['Swamp', 'Forest', 'Grizzly Bears', 'Mind Stone'] }, p2: { battlefield: ['Hill Giant', 'Grizzly Bears', 'Mind Stone'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Deadly Brew', 'hand', 'p1') });
    s = payAll(s); s = pass(s); s = pass(s);
    const p = s.pending!.player;
    expect(prompt(s, p)).toMatch(/Deadly Brew/);
    expect(prompt(s, p)).toMatch(/creature/);
  });

  it('Global Ruin writes the land type with a capital', () => {
    let s = scenario(['Global Ruin', 'Plains', 'Island'], { p1: { hand: ['Global Ruin'], battlefield: Array(5).fill('Plains') }, p2: { battlefield: ['Island', 'Island'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Global Ruin', 'hand', 'p1') });
    s = payAll(s); s = pass(s); s = pass(s);
    expect(prompt(s)).not.toMatch(/a plains/);
    expect(prompt(s)).toMatch(/a Plains/);
  });

  it('proliferate names the card', () => {
    let s = scenario(['Ripples of Potential', 'Island', 'Mind Stone'], { p1: { hand: ['Ripples of Potential'], battlefield: ['Island', 'Island', { name: 'Mind Stone', counters: { charge: 1 } }] }, p2: {} });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Ripples of Potential', 'hand', 'p1') });
    s = payAll(s); s = pass(s); s = pass(s);
    expect(prompt(s)).not.toMatch(/Proliferate \(Proliferate\.\)/);
    expect(prompt(s)).toMatch(/Ripples of Potential/);
  });

  it('"search your graveyard and/or library" asks in words', () => {
    let s = scenario(['Arachnus Spinner', 'Hill Giant'], { p1: { battlefield: ['Arachnus Spinner'] }, p2: { battlefield: ['Hill Giant'] } });
    s = act(s, activation(s, 'Arachnus Spinner').action);
    if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Hill Giant', 'battlefield') }] });
    s = payAll(s); s = pass(s); s = pass(s);
    expect(prompt(s)).not.toMatch(/which of your graveyard, library/);
    expect(prompt(s)).toMatch(/Arachnus Spinner/);
  });

  it('"an opponent of your choice" names the card and logs the choice', () => {
    let s = mpScenario({ players: 3, cards: ['Xantcha, Sleeper Agent', 'Swamp', 'Mountain'], zones: { p1: { hand: ['Xantcha, Sleeper Agent'], battlefield: ['Swamp', 'Swamp', 'Mountain'] } } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Xantcha, Sleeper Agent', 'hand', 'p1') });
    s = payAll(s); s = pass(s); s = pass(s); s = pass(s);
    expect(prompt(s)).toMatch(/Xantcha/);
    const n = s.log.length;
    const carol = (s.pending as any).options.find((o: any) => /Carol/.test(o.label));
    s = answer(s, { kind: 'chooseOption', ids: [carol.id] });
    expect(logText(s, n)).toMatch(/Alice chooses Carol/);
  });

  it('the attack tax of a creature with no counter is not asked, and Leviathan says "two Islands" once', () => {
    let s = scenario(['Myr Prototype'], { p1: { battlefield: ['Myr Prototype'] }, p2: {} });
    for (let i = 0; i < 20 && s.pending?.kind !== 'declareAttackers'; i++) s = pass(s);
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: find(s, 'Myr Prototype', 'battlefield'), defender: 'p2' }] });
    expect(prompt(s)).not.toMatch(/costs \{0\}/);
    let l = scenario(['Leviathan', 'Island'], { p1: { battlefield: ['Leviathan', 'Island', 'Island', 'Island'] }, p2: {} });
    for (let i = 0; i < 20 && l.pending?.kind !== 'declareAttackers'; i++) l = pass(l);
    l = answer(l, { kind: 'declareAttackers', attacks: [{ attacker: find(l, 'Leviathan', 'battlefield'), defender: 'p2' }] });
    expect(prompt(l)).not.toMatch(/2 permanents|Leviathan: Leviathan/);
    expect(prompt(l)).toMatch(/Island/);
  });
});

describe('log lines', () => {
  it('tribute is not logged as "unpaid chosen"', () => {
    let s = scenario(['Pharagax Giant', 'Mountain'], { p1: { hand: ['Pharagax Giant'], battlefield: Array(5).fill('Mountain') }, p2: {} });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Pharagax Giant', 'hand', 'p1') });
    s = payAll(s); s = pass(s); s = pass(s);
    s = answer(s, { kind: 'yesNo', yes: false });
    expect(logText(s)).not.toMatch(/paid chosen/);
  });

  it('tribute paid is not logged as "paid chosen" either', () => {
    let s = scenario(['Pharagax Giant', 'Mountain'], { p1: { hand: ['Pharagax Giant'], battlefield: Array(5).fill('Mountain') }, p2: {} });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Pharagax Giant', 'hand', 'p1') });
    s = payAll(s); s = pass(s); s = pass(s);
    s = answer(s, { kind: 'yesNo', yes: true });
    expect(logText(s)).not.toMatch(/paid chosen|chosen\./);
    expect(logText(s)).toMatch(/Pharagax Giant/);
  });

  it('a cost reduction that takes nothing off is not logged', () => {
    let s = scenario(['Boseiju, Who Endures', 'Ward of Bones', 'Forest'], { p1: { hand: ['Boseiju, Who Endures'], battlefield: ['Forest', 'Forest'] }, p2: { battlefield: ['Ward of Bones'] } });
    const n = s.log.length;
    s = act(s, legalActions(s, 'p1').find((a) => a.label.startsWith('Boseiju, Who Endures:'))!.action);
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Ward of Bones', 'battlefield') }] });
    s = payAll(s);
    expect(logText(s, n)).not.toMatch(/-\{0\}/);
  });

  it('ward of a face-down creature never shows an empty name', () => {
    let s = scenario(['Alley Assailant', 'Lightning Bolt', 'Swamp', 'Mountain'], { p1: { hand: ['Alley Assailant'], battlefield: ['Swamp', 'Swamp', 'Swamp'] }, p2: { hand: ['Lightning Bolt'], battlefield: ['Mountain', 'Mountain', 'Mountain'] } });
    s = act(s, legalActions(s, 'p1').find((a) => a.label === 'Cast face down (disguise)')!.action);
    s = payAll(s); s = pass(s); s = pass(s);
    s = pass(s);
    s = act(s, legalActions(s, 'p2').find((a) => a.label.includes('Lightning Bolt'))!.action);
    const fd = s.zones.battlefield.find((id) => s.objects[id]!.faceDown)!;
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: fd }] });
    s = payAll(s); s = pass(s); s = pass(s);
    expect(prompt(s, 'p2')).not.toMatch(/^:/);
    expect(prompt(s, 'p2')).toMatch(/A face-down creature: pay \{2\}\? (?:If you don't, Lightning Bolt is countered\. )?\(Whenever a face-down creature becomes the target .* counter that spell or ability unless/);
    const log = viewFor(s, 'p2').log.map((e: any) => e.text).join('\n');
    expect(log).not.toMatch(/^ triggers|puts 's |ability of  resolves|Whenever  becomes/m);
    expect(log).not.toMatch(/Alley Assailant/);
  });
});

describe('double-faced lands name the face that enters', () => {
  it('Sink into Stupor // Soporific Springs', () => {
    const m = 'Sink into Stupor // Soporific Springs';
    let s = scenario([m, 'Island'], { p1: { hand: [m], battlefield: ['Island'] } });
    s = act(s, (legalActions(s, 'p1') as any[]).find((x) => /Soporific/.test(x.label)).action);
    expect(prompt(s)).toContain('As Soporific Springs enters');
    s = answer(s, { kind: 'yesNo', yes: true });
    expect(logText(s)).toMatch(/paying the cost of Soporific Springs/);
  });

  it("Agadeem's Awakening // Agadeem, the Undercrypt", () => {
    const N = "Agadeem's Awakening // Agadeem, the Undercrypt";
    let s = scenario([N], { p1: { hand: [N] } });
    s = act(s, { type: 'playLand', player: 'p1', card: find(s, N, 'hand'), face: 1 } as any);
    expect(prompt(s)).toContain('Agadeem, the Undercrypt enters');
  });
});

describe('more of the same roots', () => {
  it('Razorgrass Field: the question and the life line name the land face', () => {
    const def = compileCard({
      name: 'Razorgrass Ambush // Razorgrass Field', layout: 'modal_dfc', type_line: 'Instant // Land', colors: [], keywords: [],
      card_faces: [
        { name: 'Razorgrass Ambush', mana_cost: '{1}{W}', type_line: 'Instant', oracle_text: 'Razorgrass Ambush deals 3 damage to target attacking or blocking creature.', colors: ['W'] },
        { name: 'Razorgrass Field', mana_cost: '', type_line: 'Land', oracle_text: "As this land enters, you may pay 3 life. If you don't, it enters tapped.\n{T}: Add {W}.", colors: [] },
      ],
    } as unknown as OracleCard);
    let s = scenario(['Plains'], { defs: [def], p1: { hand: ['Razorgrass Ambush // Razorgrass Field'] } } as any);
    s = act(s, legalActions(s, 'p1').find((a) => a.label === 'Play Razorgrass Field')!.action);
    expect(prompt(s)).toBe("As Razorgrass Field enters, you may pay 3 life. If you don't, it enters tapped.");
    s = answer(s, { kind: 'yesNo', yes: true });
    expect(logText(s)).toContain('Alice loses 3 life (paying the cost of Razorgrass Field). Life: 17.');
  });

  it('a triggered ability whose first target has no candidate gives that reason, not "must differ"', () => {
    const def = compileCard({
      name: 'The Super Hero Civil War', layout: 'saga', mana_cost: '{3}{R}{W}', type_line: 'Enchantment — Saga', colors: ['R', 'W'], keywords: ['Fight'],
      oracle_text: '(As this Saga enters and after your draw step, add a lore counter. Sacrifice after III.)\nI — Gain control of up to two target creatures with total mana value 6 or less for as long as this Saga remains on the battlefield.\nII — Creatures you control get +1/+1 and gain vigilance until end of turn.\nIII — Target creature you control fights up to one other target creature.',
    } as unknown as OracleCard);
    let s = scenario(['Hill Giant'], { defs: [def], p1: { battlefield: [{ name: 'The Super Hero Civil War', counters: { lore: 2 } }] }, p2: { battlefield: ['Hill Giant'] } } as any);
    for (let i = 0; i < 40 && !s.log.some((l) => /removed from the stack/.test(l.text)); i++) {
      if (s.pending?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] }); else s = pass(s);
    }
    const line = s.log.map((l) => l.text).find((t) => /removed from the stack/.test(t));
    expect(line).toBeDefined();
    expect(line).not.toMatch(/must differ/);
    expect(line).toMatch(/no legal target for "target creature you control"/);
  });

  it('a nameless copy of a face-down creature is never logged with an empty name', () => {
    let s = scenario(['Callidus Assassin', 'Exalted Angel', 'Island', 'Swamp'], { p1: { hand: ['Exalted Angel'], battlefield: ['Island', 'Island', 'Island'] }, p2: { hand: ['Callidus Assassin'], battlefield: [...Array(3).fill('Swamp'), ...Array(3).fill('Island')] } });
    s = act(s, legalActions(s, 'p1').find((a) => /face down/i.test(a.label) && /Exalted Angel/.test(a.label))?.action ?? { type: 'cast', player: 'p1', card: find(s, 'Exalted Angel', 'hand', 'p1'), method: 'morph' } as any);
    s = payAll(s); s = pass(s); s = pass(s);
    for (let i = 0; i < 40 && !(s.turn.activePlayer === 'p2' && s.turn.step === 'main1' && s.pending?.kind === 'priority'); i++) {
      if (s.pending?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] }); else s = pass(s);
    }
    s = act(s, { type: 'cast', player: 'p2', card: find(s, 'Callidus Assassin', 'hand', 'p2') });
    s = payAll(s); s = pass(s); s = pass(s);
    for (let i = 0; i < 20 && s.pending && s.pending.kind !== 'priority'; i++) {
      const d: any = s.pending;
      if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
      else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: d.options.filter((id: string) => s.objects[id]?.faceDown).slice(0, Math.max(1, d.min)) });
      else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [] });
      else break;
    }
    for (let i = 0; i < 6 && s.zones.stack.length > 0; i++) { s = pass(s); if ((s.pending as any)?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [] }); }
    const log = viewFor(s, 'p2').log.map((e: any) => e.text).join('\n');
    expect(log).toMatch(/a creature with no name|a face-down creature/);
    expect(log).not.toMatch(/^ triggers|puts 's |ability of  resolves/m);
  });

  it('the other "A or B" instructions are named in the card\'s words', () => {
    const labelsOf = (name: string, lands: string, extra: (s: GameState) => GameState = (x) => x): string[] => {
      let s = scenario([name, lands, 'Grizzly Bears'], { p1: { hand: [name], battlefield: Array(6).fill(lands) }, p2: { battlefield: ['Grizzly Bears'] } });
      s = act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') });
      if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
      s = payAll(s); s = pass(s); s = pass(s);
      s = extra(s);
      return (viewFor(s, 'p1').pending as any).options.map((o: any) => o.label);
    };
    expect(labelsOf('Reign of Terror', 'Swamp')).toEqual(['Destroy all green creatures', 'Destroy all white creatures']);
    expect(labelsOf('Essence Filter', 'Forest')).toEqual(['Destroy all enchantments', 'Destroy all nonwhite enchantments']);
    expect(labelsOf('Turnabout', 'Island', (s) => answer(s, { kind: 'chooseName', name: 'Creature' } as any))).toEqual(['Tap all untapped permanents of the chosen type target player controls', 'Untap all tapped permanents of that type that player controls']);
  });

  it('Devastating Dreams asks for lands, by the card', () => {
    let s = scenario(['Devastating Dreams', 'Mountain'], { p1: { hand: ['Devastating Dreams', 'Mountain', 'Mountain'], battlefield: Array(6).fill('Mountain') }, p2: { battlefield: Array(4).fill('Mountain') } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Devastating Dreams', 'hand', 'p1') });
    if (s.pending?.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: 2 });
    for (let i = 0; i < 6 && s.pending?.kind !== 'chooseObjects'; i++) {
      if (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true }); else s = pass(s);
    }
    expect(prompt(s, s.pending!.player)).toMatch(/^Devastating Dreams: choose 2 lands to sacrifice\.$/);
  });
});

describe('review follow-ups', () => {
  it('a villainous choice is cut at the first ", or" after the dash, so a list in the second option stays whole', () => {
    const def = compileCard({
      name: 'Dr. Eggman', layout: 'normal', mana_cost: '{2}{U}{B}{R}', type_line: 'Legendary Creature — Human Scientist', colors: ['B', 'R', 'U'], keywords: ['Flying'], power: '3', toughness: '6',
      oracle_text: 'Flying\nAt the beginning of your end step, draw a card. Then each opponent faces a villainous choice — That player discards a card, or you may put a Construct, Robot, or Vehicle card from your hand onto the battlefield.',
    } as unknown as OracleCard);
    let s = scenario(['Mountain'], { defs: [def], p1: { battlefield: ['Dr. Eggman'] }, p2: { hand: ['Mountain'] } } as any);
    for (let i = 0; i < 40 && !(s.pending?.kind === 'yesNo' && s.pending.player === 'p2'); i++) {
      if (s.pending?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] }); else s = pass(s);
    }
    const v: any = viewFor(s, 'p2').pending;
    expect(v.yesLabel).toBe('That player discards a card');
    expect(v.noLabel).toBe('You may put a Construct, Robot, or Vehicle card from your hand onto the battlefield');
  });

  it('"X target" keeps the card\'s target text for the computer opponent, the number only in the question', () => {
    let s = scenario(["Builder's Bane", 'Mountain', 'Mind Stone'], { p1: { hand: ["Builder's Bane"], battlefield: Array(5).fill('Mountain') }, p2: { battlefield: ['Mind Stone', 'Mind Stone'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, "Builder's Bane", 'hand', 'p1') });
    s = answer(s, { kind: 'chooseNumber', n: 2 });
    expect((s.pending as any).targetText).toBe('x target artifacts');
    expect(prompt(s)).toMatch(/2 target artifacts/);
  });

  it('the log of a "may" choice names the action, not "you may ..."', () => {
    let s = scenario(['70,000 Light-Years from Home', 'Plains', 'Hill Giant', 'Mountain'], { p1: { hand: ['70,000 Light-Years from Home'], battlefield: ['Plains', 'Plains'] }, p2: { battlefield: ['Hill Giant'], library: ['Mountain'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, '70,000 Light-Years from Home', 'hand', 'p1') });
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Hill Giant', 'battlefield') }] });
    s = payAll(s); s = pass(s); s = pass(s);
    const n = s.log.length;
    s = answer(s, { kind: 'yesNo', yes: false });
    expect(logText(s, n)).toMatch(/^Bob chooses not to: search their library for a basic land card, reveal it, put it into their hand, then shuffle \(70,000 Light-Years from Home\)\./m);
  });
});

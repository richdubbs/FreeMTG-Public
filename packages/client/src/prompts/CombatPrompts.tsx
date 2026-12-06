/**
 * Declaring attackers (CR 508.1: click creatures; when one may attack several players, planeswalkers or battles, choose which, CR 508.1b) and blockers
 * (CR 509.1: click a blocker, then the attacker it blocks). Only the creatures and attackers the engine offers can be chosen; a declaration that is illegal
 * as a whole (menace with one blocker, CR 702.111b) is rejected by the engine with its explanation.
 *
 * Sound: arming an attacker (or taking it back, or Attack with all) is combat.arm; picking a blocker or the attacker it blocks is combat.assign. The
 * declaration itself is heard on the board (combat.attack, combat.block); its button keeps the page's generic confirm.
 */
import { useState } from 'react';
import type { DeclareAttackersDecision, DeclareBlockersDecision, GameView } from '@openmtg/engine';
import { gameSfx } from '../game/sound';
import { Chips } from './Chips';
import {
  aimAt, aimable, allAt, allAtPlayers, armAll, attackSplit, attackersOf, defaultDefender, initialAttacks, initialBlocks, initialMultiAttacks, isMultiplayerView,
  requiredDefender, requirementObeyed, obeysTooFew, mustAttackNow, requiredInBlocks, defenderTaxNote, taxedDefendersLine, toggleAttacker, attackProblem, blockProblem, toggleBlock, underBlocked, untargeted, withPlaceholders, type Block,
} from './combat';
import { attackTaxLines, attackTaxMark, blockTaxLines, taxSummary } from './combat';
import { attackRefusal, blockRefusal, unofferedCreatures, cantAttackLine, heldBackLine } from './combatWhy';
import { useEscape, usePrimary } from './keys';
import { defenderLabels, defenderName, distinctLabels, entityName, isPlayer, objectLabel, objectName, playerName } from './names';
import { usePublishSelection } from './selection';
import type { PromptProps } from './types';
import { PromptActions } from './PromptActions';
import { charsOf } from '../board/model';
import { blockWithGroup, groupCan, groupDefenders, groupTarget, nameGroups, sendGroup } from './nameGroups';

type Requirement = NonNullable<DeclareAttackersDecision['requirements']>[number];

/**
 * The rows of the requirements list: requirements that read the same (one creature, the same words, sources of the same name, obeyed alike: several
 * Goblin Rabblemasters) are one row with how many there are, the first of them standing for the others; every other requirement is its own row.
 */
export function requirementRows(reqs: readonly Requirement[], obeyed: readonly Requirement[]): { r: Requirement; ok: boolean; n: number }[] {
  const rows = new Map<string, { r: Requirement; ok: boolean; n: number }>();
  for (const r of reqs) {
    const ok = obeyed.includes(r);
    const key = JSON.stringify([r.creature, r.kind, r.text, r.sourceName, ok]);
    const row = rows.get(key);
    if (row) row.n++;
    else rows.set(key, { r, ok, n: 1 });
  }
  return [...rows.values()];
}

/**
 * M6-11 (M6-7, CR 508.1d, 509.1c): the attack or block requirements that apply, each marked obeyed or not by the declaration as it stands, how many a legal
 * declaration must obey (the most that can be obeyed without breaking a restriction), and what the engine does not check (said before the choice, never a
 * silent pass). Nothing is shown when no requirement applies.
 */
export function RequirementHint({ d, decl, names }: { d: DeclareAttackersDecision | DeclareBlockersDecision; decl: Parameters<typeof requirementObeyed>[1]; names?: Readonly<Record<string, string>> }) {
  const reqs = d.requirements ?? [];
  // a text shared by several requirements (one ability, one requirement per creature), or a requirement on one of several creatures that read alike (encore's
  // token copies, each attacking another player), is led by the creature's label (the prompt's, the same "#1" / "#2" as its chips), so the lines can be told apart
  const labels = names ?? {};
  const numbered = (id: string): boolean => /#\d+(?:,|$)/.test(labels[id] ?? '');
  const shared = reqs.filter((r) => reqs.some((o) => o !== r && (o.text === r.text || (o.creature !== r.creature && numbered(r.creature)))));
  const unchecked = d.unchecked ?? [];
  if (reqs.length === 0 && unchecked.length === 0) return null;
  const obeyed = reqs.filter((r) => requirementObeyed(r, decl));
  const short = d.mustObey !== undefined && obeyed.length < d.mustObey;
  return (
    <div className="prompt-requirements" role="group" aria-label="Requirements">
      {reqs.length > 0 && (
        <>
          <p className="prompt-hint">
            {d.mustObey !== undefined
              ? `Requirements: obey ${d.mustObey} of ${reqs.length}, the most that can be obeyed without breaking a restriction. Obeyed now: ${obeyed.length}.`
              : `Requirements: the engine can't tell how many can be obeyed here, so it does not enforce them; obey as many as you can.`}
          </p>
          <ul>
            {requirementRows(reqs, obeyed).map(({ r, ok, n }) => (
              <li key={r.id} className={ok ? 'is-obeyed' : 'is-not-obeyed'}>
                {ok ? '✓ ' : '○ '}
                {labels[r.creature] !== undefined && shared.includes(r) ? `${labels[r.creature]}: ` : ''}
                {r.text} <span className="prompt-rules">({n > 1 ? `${r.sourceName} ×${n}` : r.sourceName}{ok ? ', obeyed' : ', not obeyed'})</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {short && (
        <p className="prompt-warning" role="status">
          This declaration obeys {obeyed.length} of the {d.mustObey} requirements it must obey: the engine will refuse it.
        </p>
      )}
      {unchecked.length > 0 && (
        <div className="prompt-hint">
          Not checked by the engine (check these yourself):
          <ul>
            {unchecked.map((u, i) => (
              <li key={i}>
                {u.sourceName}: {u.text}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** CR 702.22c: the bands still possible with these attackers: members that no longer attack are dropped, and a band left with fewer than two goes. */
export function liveBands(bands: readonly string[][], attacking: readonly string[]): string[][] {
  return bands.map((b) => b.filter((id) => attacking.includes(id))).filter((b) => b.length >= 2);
}

/**
 * CR 702.22c-d (unverified): forming attacking bands. Shown only when a creature that can attack has banding or "bands with other"; tick two or more attacking
 * creatures and press "Band these"; the engine checks the band (one or more with banding and at most one without, all attacking the same player,
 * planeswalker or battle) and refuses a wrong one with its reason.
 */
function BandPicker({ d, attacking, bands, setBands, names, busy }: {
  d: DeclareAttackersDecision; attacking: readonly string[]; bands: string[][]; setBands: (f: (b: string[][]) => string[][]) => void; names: Record<string, string>; busy: boolean;
}) {
  const [ticked, setTicked] = useState<string[]>([]);
  if (!d.candidates.some((c) => c.banding === true) || attacking.length < 2) return null;
  const banded = new Set(bands.flat());
  const free = attacking.filter((id) => !banded.has(id));
  const chosen = ticked.filter((id) => free.includes(id));
  return (
    <div className="prompt-bands" role="group" aria-label="Attacking bands">
      <p className="prompt-hint">Bands: creatures with banding and up to one without can attack as a band, attacking the same player, planeswalker or battle; a band is blocked as a whole.</p>
      {bands.map((b) => (
        <p key={b.join(',')} className="prompt-band">
          Band: {b.map((id) => names[id] ?? id).join(' + ')}{' '}
          <button type="button" disabled={busy} onClick={() => setBands((all) => all.filter((x) => !x.some((id) => b.includes(id))))}>
            Break up
          </button>
        </p>
      ))}
      {free.length >= 2 && (
        <>
          {free.map((id) => (
            <label key={id} className="prompt-field">
              <input
                type="checkbox"
                checked={chosen.includes(id)}
                disabled={busy}
                onChange={(e) => {
                  const on = e.target.checked;
                  setTicked((t) => (on ? [...t, id] : t.filter((x) => x !== id)));
                }}
              />
              {names[id] ?? id} in a band
            </label>
          ))}
          <button
            type="button"
            disabled={busy || chosen.length < 2}
            onClick={() => {
              setBands((all) => [...all, chosen]);
              setTicked([]);
            }}
          >
            Band these
          </button>
        </>
      )}
    </div>
  );
}

/**
 * Declaring attackers. M12-4b (m12 design D15, 5.3 item 2): a multiplayer game (`options.multiplayer`) has its own prompt with no default target
 * (MultiplayerAttackersPrompt); a two-player game keeps this one exactly as before (the one opponent preselected, CR 508.1b).
 */
export function DeclareAttackersPrompt(props: PromptProps<'declareAttackers'>) {
  return isMultiplayerView(props.view) ? <MultiplayerAttackersPrompt {...props} /> : <DuelAttackersPrompt {...props} />;
}

/**
 * M12-4b (m12 design D15, 5.3 item 2): attacks with several possible defenders. Clicking a creature declares it "needs a target" (unless it
 * has only one); clicking a player's life disc or name plate, a planeswalker or a battle then aims every attacker without a target that can attack it
 * there. Each attacker's line in the prompt shows its target and can change it; "All at <player>" sends every creature that can attack that player. The
 * declare button stays disabled ("Pick a target for 2 attackers") until every attacker has one, then names the split ("Attack: Bianca (2), Carol (1)"). The
 * targets are published for the board's arrows (BoardInteraction.attackTargets).
 */
function MultiplayerAttackersPrompt({ d, view, answer, busy }: PromptProps<'declareAttackers'>) {
  const [attacks, setAttacks] = useState<Record<string, string | null>>(() => initialMultiAttacks(d));
  const [bands0, setBands] = useState<string[][]>([]);
  const ids = d.candidates.map((c) => c.id);
  const candidate = (id: string) => d.candidates.find((c) => c.id === id);
  const groupOnly = d.groupOnly === true; // Master Warcraft: only the creatures are chosen here; their controller chooses what each attacks (CR 508.1b)
  const waiting = groupOnly ? [] : untargeted(attacks, d);
  const targets = groupOnly ? [] : aimable(attacks, d);
  const [why, setWhy] = useState<string | null>(null);
  const explainable = unofferedCreatures(view, d.player, ids);
  const click = (id: string) => {
    setWhy(explainable.includes(id) ? `${objectName(view, id)}: ${attackRefusal(view, id)}` : null);
    if (ids.includes(id)) {
      gameSfx('combat.arm');
      setAttacks((a) => toggleAttacker(a, d, id));
    } else if (targets.includes(id)) {
      gameSfx('combat.assign');
      setAttacks((a) => aimAt(a, d, id));
    }
  };
  const declared = ids.filter((id) => attacks[id] !== undefined);
  const sent = withPlaceholders(attacks, d);
  const list = declared.flatMap((id) => (sent[id] ? [{ attacker: id, defender: sent[id]! }] : []));
  const names = distinctLabels(view, ids); // the same "#1" / "#2" as the chips, so each target line says which creature it is for
  const groups = groupOnly ? [] : nameGroups(view, ids, true);
  // a group whose creatures all attack the same target shows one line ("Every Spirit Token (12) attacks Bianca"); its creatures' own lines fold away
  const folded = new Set(groups.filter((g) => groupTarget(attacks, g.ids) !== 'mixed').flatMap((g) => g.ids));
  const restricted = attackProblem(d, declared, (id) => names[id] ?? objectName(view, id));
  const short = !groupOnly && obeysTooFew(d, { attacks: list }); // CR 508.1d: the engine refuses it (the requirements hint says why)
  const ready = waiting.length === 0 && restricted === null && !short;
  const bands = liveBands(bands0, declared);
  const submit = () => {
    if (ready) answer({ kind: 'declareAttackers', attacks: list, ...(bands.length > 0 ? { bands } : {}) });
  };
  const defenderLabel = defenderLabels(view, [...new Set(d.candidates.flatMap((c) => c.defenders))]); // two battles of one name read apart (CR 508.1b)
  const targetName = (id: string) => defenderLabel[id] ?? defenderName(view, id);
  const marks: Record<string, string> = {};
  for (const c of d.candidates) {
    const t = attacks[c.id];
    if (groupOnly && t !== undefined) marks[c.id] = 'attacks';
    else if (t) marks[c.id] = `attacking ${targetName(t)}`;
    else if (t === null) marks[c.id] = 'needs a target';
    else if (mustAttackNow(d, c.id)) marks[c.id] = 'must attack';
  }
  // CR 508.1h: what attacking with each creature costs, and the total
  const taxLines = groupOnly ? [] : attackTaxLines(d, declared.map((id) => ({ attacker: id, defender: attacks[id] ?? null })));
  for (const l of taxLines) marks[l.id] = `${marks[l.id]}, costs ${l.cost ?? 'a cost settled by hand'}`;
  for (const c of d.candidates) if (marks[c.id] === undefined && attackTaxMark(d, c.id) !== undefined) marks[c.id] = attackTaxMark(d, c.id)!;
  const taxText = taxSummary(taxLines, 'attacking', (id) => names[id] ?? objectName(view, id));
  const attackTargets: Record<string, string> = groupOnly ? {} : Object.fromEntries(list.map((x) => [x.attacker, x.defender])); // placeholders get no arrow
  usePrimary(submit, ready, restricted ?? (waiting.length > 0 ? `choose what ${waiting.map((id) => names[id] ?? objectName(view, id)).join(', ')} attacks first.` : short ? "your attacks don't yet obey enough of the attack requirements listed above." : null));
  usePublishSelection({ selectable: [...ids, ...targets], selected: declared, marks, click, attackTargets, explainable });
  const everyone = allAtPlayers(view, d);
  const split = attackSplit(view, attacks, targetName);
  const s = (n: number) => (n === 1 ? '' : 's');
  return (
    <>
      <p className="prompt-detail">
        {groupOnly
          ? `Click the creatures that attack. ${playerName(view, d.player)} then chooses what each of them attacks.`
          : waiting.length > 0
          ? `Now click whom ${waiting.length === 1 ? `${names[waiting[0]!]} attacks` : `these ${waiting.length} attackers attack`}: a player's life, a planeswalker or a battle.`
          : 'Click creatures to attack with; each one picks its own target: a player, a planeswalker or a battle.'}
      </p>
      {groups.length > 0 && (
        <div className="prompt-name-groups prompt-group-targets" role="group" aria-label="Attack with every creature of one name">
          {groups.map((g) => {
            const now = groupTarget(attacks, g.ids);
            return (
              <label key={g.name} className="prompt-field" data-needs-target={now === null || undefined}>
                Every {g.name} ({g.ids.length}) attacks
                <select
                  value={now === null ? '' : now}
                  disabled={busy}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === 'mixed') return;
                    gameSfx(v === 'none' ? 'combat.arm' : 'combat.assign');
                    setAttacks((x) => sendGroup(x, d, g.ids, v === '' ? null : v));
                  }}
                >
                  <option value="none">Not attacking</option>
                  {now === 'mixed' && (
                    <option value="mixed" disabled>
                      Different targets (each one below)
                    </option>
                  )}
                  <option value="" disabled={now !== null}>
                    Pick a target…
                  </option>
                  {groupDefenders(d, g.ids).map((def) => {
                    const n = groupCan(d, g.ids, def);
                    return (
                      <option key={def} value={def}>
                        {targetName(def)}
                        {defenderTaxNote(d, g.ids.find((id) => candidate(id)?.defenders.includes(def)) ?? g.ids[0]!, def)}
                        {n < g.ids.length ? ` (only ${n} of them can)` : ''}
                      </option>
                    );
                  })}
                </select>
              </label>
            );
          })}
        </div>
      )}
      <Chips view={view} ids={ids} selected={declared} marks={marks} onClick={click} disabled={busy} label="Creatures that can attack" />
      {cantAttackLine(view, d.player, ids) !== null && <p className="prompt-detail prompt-cant-attack">{cantAttackLine(view, d.player, ids)}</p>}
      <WhyNot text={why} />
      <HeldBack text={heldBackLine(view, d.player, ids)} />
      {declared
        .filter((id) => !groupOnly && (candidate(id)?.defenders.length ?? 0) > 1)
        .filter((id) => !folded.has(id))
        .map((id) => (
          <label key={id} className="prompt-field" data-needs-target={attacks[id] === null || undefined}>
            {names[id]} attacks
            <select
              value={attacks[id] ?? ''}
              disabled={busy}
              onChange={(e) => {
                const v = e.target.value;
                setAttacks((a) => ({ ...a, [id]: v === '' ? null : v }));
              }}
            >
              <option value="">Pick a target…</option>
              {candidate(id)!.defenders.map((def) => (
                <option key={def} value={def}>
                  {targetName(def)}
                  {defenderTaxNote(d, id, def)}
                </option>
              ))}
            </select>
          </label>
        ))}
      {groups
        .filter((g) => g.ids.some((id) => folded.has(id) && attacks[id] !== undefined && (candidate(id)?.defenders.length ?? 0) > 1))
        .map((g) => (
          <details key={g.name} className="prompt-group-each">
            <summary>
              Choose for each {g.name} on its own ({g.ids.length})
            </summary>
            {g.ids
              .filter((id) => attacks[id] !== undefined && (candidate(id)?.defenders.length ?? 0) > 1)
              .map((id) => (
                <label key={id} className="prompt-field">
                  {names[id]} attacks
                  <select
                    value={attacks[id] ?? ''}
                    disabled={busy}
                    onChange={(e) => {
                      const v = e.target.value;
                      setAttacks((a) => ({ ...a, [id]: v === '' ? null : v }));
                    }}
                  >
                    <option value="">Pick a target…</option>
                    {candidate(id)!.defenders.map((def) => (
                      <option key={def} value={def}>
                        {targetName(def)}
                        {defenderTaxNote(d, id, def)}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
          </details>
        ))}
      {everyone.length > 1 && !groupOnly && (
        <div className="prompt-chips" role="group" aria-label="Attack with all at one player">
          {everyone.map((p) => (
            <button
              key={p}
              type="button"
              className="prompt-chip"
              disabled={busy}
              onClick={() => {
                gameSfx('combat.arm');
                setAttacks((a) => allAt(a, d, p));
              }}
            >
              All at {playerName(view, p)}
            </button>
          ))}
        </div>
      )}
      <BandPicker d={d} attacking={declared} bands={bands} setBands={setBands} names={names} busy={busy} />
      {!groupOnly && <RequirementHint d={d} decl={{ attacks: list }} names={names} />}
      {!groupOnly && <TaxHint text={taxedDefendersLine(d, targetName)} />}
      <TaxHint text={taxText} />
      {restricted !== null && (
        <p className="prompt-warning" role="status">
          {restricted}
        </p>
      )}
      <PromptActions>
        <button
          type="button"
          disabled={busy || declared.length === ids.length}
          onClick={() => {
            gameSfx('combat.arm');
            setAttacks((a) => armAll(a, d));
          }}
        >
          Attack with all
        </button>
        <button type="button" className="button-primary" disabled={busy || !ready} onClick={submit}>
          {waiting.length > 0 ? `Pick a target for ${waiting.length} attacker${s(waiting.length)}` : restricted !== null ? 'Attack' : list.length === 0 ? 'No attacks' : groupOnly ? `Attack with ${list.length}` : `Attack: ${split}`}
        </button>
        <button
          type="button"
          disabled={busy || declared.length === 0}
          onClick={() => {
            setAttacks({});
            setBands([]);
          }}
        >
          Clear
        </button>
      </PromptActions>
    </>
  );
}

function DuelAttackersPrompt({ d, view, answer, busy }: PromptProps<'declareAttackers'>) {
  const [attacks, setAttacks] = useState<Record<string, string>>(() => initialAttacks(view, d));
  const [bands0, setBands] = useState<string[][]>([]);
  const ids = d.candidates.map((c) => c.id);
  const candidate = (id: string) => d.candidates.find((c) => c.id === id);
  const [why, setWhy] = useState<string | null>(null);
  const explainable = unofferedCreatures(view, d.player, ids);
  const click = (id: string) => {
    if (explainable.includes(id)) {
      setWhy(`${objectName(view, id)}: ${attackRefusal(view, id)}`);
      return;
    }
    setWhy(null);
    gameSfx('combat.arm');
    setAttacks((a) => {
      if (a[id] !== undefined) {
        const { [id]: _gone, ...rest } = a;
        return rest;
      }
      const def = requiredDefender(d, id) ?? defaultDefender(view, candidate(id)?.defenders ?? []); // CR 508.1d: what a requirement names first
      return def === undefined ? a : { ...a, [id]: def };
    });
  };
  const all = (only?: readonly string[]) => {
    gameSfx('combat.arm');
    setAttacks((a) => {
      const next = { ...a };
      for (const c of d.candidates) {
        if (only && !only.includes(c.id)) continue;
        const def = requiredDefender(d, c.id) ?? defaultDefender(view, c.defenders); // CR 508.1d: what a requirement names first
        if (next[c.id] === undefined && def !== undefined) next[c.id] = def;
      }
      return next;
    });
  };
  const list = ids.filter((id) => attacks[id] !== undefined).map((id) => ({ attacker: id, defender: attacks[id]! }));
  const names = distinctLabels(view, ids); // the same "#1" / "#2" as the chips, so each defender choice says which creature it is for
  const groups = nameGroups(view, ids);
  const restricted = attackProblem(d, list.map((x) => x.attacker), (id) => names[id] ?? objectName(view, id));
  const short = obeysTooFew(d, { attacks: list }); // CR 508.1d: the engine refuses it, so it is not offered (the requirements hint says why)
  const ready = restricted === null && !short;
  const bands = liveBands(bands0, list.map((x) => x.attacker));
  const submit = () => {
    if (ready) answer({ kind: 'declareAttackers', attacks: list, ...(bands.length > 0 ? { bands } : {}) });
  };
  const defenderLabel = defenderLabels(view, [...new Set(d.candidates.flatMap((c) => c.defenders))]); // two battles of one name read apart (CR 508.1b)
  const targetName = (id: string) => defenderLabel[id] ?? defenderName(view, id);
  const marks: Record<string, string> = {};
  for (const c of d.candidates) {
    if (attacks[c.id] !== undefined) marks[c.id] = `attacking ${targetName(attacks[c.id]!)}`;
    else if (mustAttackNow(d, c.id)) marks[c.id] = 'must attack';
  }
  // CR 508.1h: what attacking with each creature costs, and the total
  const taxLines = attackTaxLines(d, list);
  for (const l of taxLines) marks[l.id] = `${marks[l.id]}, costs ${l.cost ?? 'a cost settled by hand'}`;
  for (const c of d.candidates) if (marks[c.id] === undefined && attackTaxMark(d, c.id) !== undefined) marks[c.id] = attackTaxMark(d, c.id)!;
  const taxText = taxSummary(taxLines, 'attacking', (id) => names[id] ?? objectName(view, id));
  usePrimary(submit, ready, restricted ?? (short ? "your attacks don't yet obey enough of the attack requirements listed above." : null));
  // each attacker's defender for the board's arrows: one set to attack a planeswalker or battle points at it, not at the player (CR 508.1b)
  const attackTargets: Record<string, string> = Object.fromEntries(list.map((x) => [x.attacker, x.defender]));
  usePublishSelection({ selectable: ids, selected: list.map((x) => x.attacker), marks, click, attackTargets, explainable });
  return (
    <>
      <p className="prompt-detail prompt-attack-next">
        Click the creatures that attack, on the table or here (click one again to take it back), then press Attack. {opponentWord(view, d.player)} then chooses blockers, and combat damage is dealt. No attacks skips combat this turn.
      </p>
      {groups.length > 0 && (
        <div className="prompt-chips prompt-name-groups" role="group" aria-label="Attack with every creature of one name">
          {groups.map((g) => (
            <button key={g.name} type="button" className="prompt-chip" disabled={busy || g.ids.every((id) => attacks[id] !== undefined)} onClick={() => all(g.ids)}>
              Every {g.name} ({g.ids.length})
            </button>
          ))}
        </div>
      )}
      <Chips view={view} ids={ids} selected={list.map((x) => x.attacker)} marks={marks} onClick={click} disabled={busy} label="Creatures that can attack" />
      {cantAttackLine(view, d.player, ids) !== null && <p className="prompt-detail prompt-cant-attack">{cantAttackLine(view, d.player, ids)}</p>}
      <WhyNot text={why} />
      <HeldBack text={heldBackLine(view, d.player, ids)} />
      {list
        .filter((x) => (candidate(x.attacker)?.defenders.length ?? 0) > 1)
        .map((x) => (
          <label key={x.attacker} className="prompt-field">
            {names[x.attacker]} attacks
            <select value={x.defender} disabled={busy} onChange={(e) => setAttacks((a) => ({ ...a, [x.attacker]: e.target.value }))}>
              {candidate(x.attacker)!.defenders.map((def) => (
                <option key={def} value={def}>
                  {targetName(def)}
                  {defenderTaxNote(d, x.attacker, def)}
                </option>
              ))}
            </select>
          </label>
        ))}
      <BandPicker d={d} attacking={list.map((x) => x.attacker)} bands={bands} setBands={setBands} names={names} busy={busy} />
      <RequirementHint d={d} decl={{ attacks: list }} names={names} />
      <TaxHint text={taxedDefendersLine(d, targetName)} />
      <TaxHint text={taxText} />
      {restricted !== null && (
        <p className="prompt-warning" role="status">
          {restricted}
        </p>
      )}
      {/* Attack with all comes first, then the submit button. */}
      <PromptActions>
        <button type="button" disabled={busy || list.length === ids.length} onClick={() => all()}>
          Attack with all
        </button>
        <button type="button" className="button-primary" disabled={busy || !ready} onClick={submit}>
          {list.length === 0 ? 'No attacks' : `Attack with ${list.length}`}
        </button>
        <button
          type="button"
          disabled={busy || list.length === 0}
          onClick={() => {
            setAttacks({});
            setBands([]);
          }}
        >
          Clear
        </button>
      </PromptActions>
    </>
  );
}

export function DeclareBlockersPrompt({ d, view, answer, busy }: PromptProps<'declareBlockers'>) {
  const [blocks, setBlocks] = useState<Block[]>(() => initialBlocks(d)); // M6-11: the engine's obeying declaration when it enforces requirements (CR 509.1c)
  const [picked, setPicked] = useState<string | null>(null);
  const [kind, setKind] = useState<{ name: string; ids: string[] } | null>(null); // "Block with every Soldier Token (5)": the group waiting for its attacker
  const blockers = d.candidates.map((c) => c.id);
  const attackers = attackersOf(view, d);
  const canBlock = picked ? (d.candidates.find((c) => c.id === picked)?.attackers ?? []) : [];
  const [why, setWhy] = useState<string | null>(null);
  // a click on a creature that can't block, or (a blocker picked) on an attacker it can't block, says why (CR 509.1a-b)
  const unoffered = unofferedCreatures(view, d.player, blockers);
  const explainable = [...unoffered, ...(picked ? attackers.filter((a) => !canBlock.includes(a)) : [])];
  const block = (attacker: string) => {
    if (kind) {
      const r = blockWithGroup(blocks, d, kind.ids, attacker);
      const who = `Every ${kind.name} (${kind.ids.length})`;
      const them = objectName(view, attacker);
      setWhy(r.refused === 0 ? null : r.refused === kind.ids.length ? `${who}: none of them can block ${them}.` : `${who}: ${r.refused} of them can't block ${them}, so ${kind.ids.length - r.refused} block it.`);
      gameSfx('combat.assign');
      setBlocks(r.blocks);
      setKind(null);
      return;
    }
    if (!picked) return;
    if (!canBlock.includes(attacker)) {
      setWhy(`${objectName(view, picked)} can't block ${objectName(view, attacker)}: ${blockRefusal(view, picked, [attacker])}`);
      return;
    }
    setWhy(null);
    gameSfx('combat.assign');
    setBlocks((b) => toggleBlock(b, d, picked, attacker));
    if ((d.candidates.find((c) => c.id === picked)?.maxBlocks ?? 1) <= 1) setPicked(null);
  };
  const click = (id: string) => {
    if (unoffered.includes(id)) {
      setWhy(`${objectName(view, id)}: ${blockRefusal(view, id, attackers)}`);
      return;
    }
    setWhy(null);
    if (blockers.includes(id)) {
      gameSfx('combat.assign');
      setKind(null);
      setPicked((p) => (p === id ? null : id));
    } else if ((picked !== null || kind !== null) && attackers.includes(id)) block(id);
  };
  // Numbered labels ("Grizzly Bears #2") wherever a blocker or an attacker is named, so two creatures with the same name can be told apart.
  const names: Record<string, string> = { ...distinctLabels(view, blockers), ...distinctLabels({ ...view, combat: null } as unknown as typeof view, attackers) }; // this screen says what each attacker attacks itself
  const name = (id: string) => names[id] ?? objectName(view, id);
  const groups = nameGroups(view, blockers, true);
  const kindAttackers = kind ? attackers.filter((a) => kind.ids.some((id) => d.candidates.find((c) => c.id === id)?.attackers.includes(a))) : [];
  // CR 509.1c: a declaration that obeys fewer requirements than it must is refused by the engine, so it can't be submitted (the hint says why)
  const short = obeysTooFew(d, { blocks });
  const restricted = blockProblem(d, blocks, name);
  const ready = restricted === null && !short;
  const submit = () => {
    if (ready) answer({ kind: 'declareBlockers', blocks });
  };
  const marks: Record<string, string> = {};
  for (const b of blockers) {
    const mine = blocks.filter((x) => x.blocker === b).map((x) => name(x.attacker));
    if (mine.length) marks[b] = `blocking ${mine.join(', ')}`;
  }
  for (const a of attackers) {
    const n = blocks.filter((x) => x.attacker === a).length;
    if (n) marks[a] = `${n} blocker${n === 1 ? '' : 's'}`;
  }
  // M6-11 (M6-7, CR 509.1c): what a requirement asks of a creature that does not do it yet
  for (const r of d.requirements ?? []) {
    if (marks[r.creature] !== undefined || requirementObeyed(r, { blocks }) || !requiredInBlocks(d, r)) continue;
    if (r.kind === 'block') marks[r.creature] = 'must block';
    else if (r.kind === 'beBlocked') marks[r.creature] = 'must be blocked';
  }
  const warn = underBlocked(d, blocks);
  const incoming = incomingLine(view, d.player, attackers, blocks);
  // CR 509.1d: what blocking with each creature costs, and the total
  for (const c of d.candidates) if (c.taxCost !== undefined) marks[c.id] = `${marks[c.id] ? `${marks[c.id]}, ` : ''}costs ${c.taxCost.cost ?? 'a cost settled by hand'} to block`;
  const taxText = taxSummary(blockTaxLines(d, blocks.map((b) => b.blocker)), 'blocking', name);
  usePrimary(submit, ready, restricted ?? (short ? "your blocks don't yet obey enough of the blocking requirements listed above." : null));
  useEscape(() => {
    if (kind !== null) {
      setKind(null);
      return true;
    }
    if (picked === null) return false;
    setPicked(null);
    return true;
  });
  usePublishSelection({ selectable: [...blockers, ...canBlock, ...kindAttackers], selected: [...(picked ? [picked] : []), ...(kind ? kind.ids : []), ...blocks.map((b) => b.blocker)], marks, click, explainable, pendingBlocks: blocks.map((b) => [b.blocker, b.attacker] as const) });
  return (
    <>
      {/* aria-live: a screen reader hears the next step after a blocker is pressed, and each block as it is added to the list below. */}
      <p className="prompt-detail" aria-live="polite">
        {kind ? `Now click the attacker every ${kind.name} (${kind.ids.length}) blocks.` : picked ? `Now click the attacker ${name(picked)} blocks.` : 'Click a creature to block with, then the attacker it blocks.'}
      </p>
      {incoming !== null && <p className="prompt-detail prompt-incoming">{incoming}</p>}
      <h4 className="prompt-heading">{d.player === view.viewer ? 'Your blockers' : `${playerName(view, d.player)}'s blockers`}</h4>
      {groups.length > 0 && (
        <div className="prompt-chips prompt-name-groups" role="group" aria-label="Block with every creature of one name">
          {groups.map((g) => (
            <button
              key={g.name}
              type="button"
              className={kind?.name === g.name ? 'prompt-chip is-selected' : 'prompt-chip'}
              aria-pressed={kind?.name === g.name}
              disabled={busy}
              onClick={() => {
                gameSfx('combat.assign');
                setPicked(null);
                setKind((k) => (k?.name === g.name ? null : g));
              }}
            >
              Block with every {g.name} ({g.ids.length})
            </button>
          ))}
        </div>
      )}
      <Chips view={view} ids={blockers} selected={picked ? [picked] : []} marks={marks} onClick={click} disabled={busy} label={d.player === view.viewer ? 'Your creatures that can block' : `${playerName(view, d.player)}'s creatures that can block`} />
      <WhyNot text={why} />
      <h4 className="prompt-heading">Attackers</h4>
      <div className="prompt-chips" role="group" aria-label="Attackers">
        {attackers.map((a) => (
          <button key={a} type="button" className="prompt-chip" disabled={busy || (picked === null && kind === null)} onClick={() => block(a)}>
            {name(a)}
            {attackingWords(view, a, d.player)}
            {bandWords(view, a, name)}
            {d.needsMultiple.includes(a) ? ` (needs ${blockerFloor(d, a)} or more blockers)` : ''}
            {blockerCap(d, a)}
            {marks[a] ? <span className="prompt-chip-mark"> · {marks[a]}</span> : null}
          </button>
        ))}
      </div>
      <div aria-live="polite">
        {blocks.length > 0 && (
          <ul className="prompt-list" aria-label="Blocks">
            {blocks.map((b) => {
              const text = `${name(b.blocker)} blocks ${name(b.attacker)}`;
              return (
                <li key={`${b.blocker}>${b.attacker}`}>
                  {text}
                  <button type="button" className="prompt-button-small" aria-label={`Remove: ${text}`} disabled={busy} onClick={() => setBlocks((l) => l.filter((x) => x !== b))}>
                    Remove
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      {warn.length > 0 && (
        <p className="prompt-warning" role="status">
          {warn.map((a) => name(a)).join(', ')} can't be blocked except by two or more creatures.
        </p>
      )}
      <RequirementHint d={d} decl={{ blocks }} names={names} />
      <TaxHint text={taxText} />
      {restricted !== null && (
        <p className="prompt-warning" role="status">
          {restricted}
        </p>
      )}
      <PromptActions>
        <button type="button" className="button-primary" disabled={busy || !ready} onClick={submit}>
          {blocks.length === 0 ? 'No blocks' : 'Confirm blocks'}
        </button>
        <button
          type="button"
          disabled={busy || (blocks.length === 0 && picked === null && kind === null)}
          onClick={() => {
            setBlocks([]);
            setPicked(null);
            setKind(null);
          }}
        >
          Clear
        </button>
      </PromptActions>
    </>
  );
}

/** CR 702.22c, 702.22h: the other creatures of an attacker's band, for the player who blocks: blocking one of them blocks them all. */
function bandWords(view: GameView, attacker: string, name: (id: string) => string): string {
  const attackers = view.combat?.attackers ?? [];
  const band = attackers.find((x) => x.id === attacker)?.band;
  if (band === undefined) return '';
  const others = attackers.filter((x) => x.band === band && x.id !== attacker).map((x) => name(x.id));
  return others.length > 0 ? ` · in a band with ${others.join(', ')} (blocking one blocks the whole band)` : '';
}

/**
 * A wide attack at a player, in one line (CR 508.1, 509.1h): how many creatures attack that player and their total power, and how many of them have no blocker yet
 * and their power: "Attacking you: 22 creatures, total power 46. Not blocked yet: 15, power 31." Shown from three attackers on, when the row of attackers may
 * be wider than the screen. Power, not damage: trample, prevention and double strike are left to the damage step.
 */
export function incomingLine(view: GameView, defender: string, attackers: readonly string[], blocks: readonly Block[]): string | null {
  const at = attackers.filter((a) => view.combat?.attackers.find((x) => x.id === a)?.defender === defender);
  if (at.length < 3) return null;
  const power = (ids: readonly string[]) => ids.reduce((n, id) => { const o = view.objects[id]; const p = o ? Number(charsOf(view, o)?.power) : NaN; return n + (Number.isFinite(p) && p > 0 ? p : 0); }, 0);
  const open = at.filter((a) => !blocks.some((b) => b.attacker === a));
  const who = defender === view.viewer ? 'you' : playerName(view, defender);
  return `Attacking ${who}: ${at.length} creatures, total power ${power(at)}. Not blocked yet: ${open.length}, power ${power(open)}.`;
}

/** What an attacker attacks, for the player who blocks (CR 508.1b): " · attacking you", " · attacking Jace, the Mind Sculptor", " · attacking Bob". */
function attackingWords(view: GameView, attacker: string, blocker: string): string {
  const def = view.combat?.attackers.find((x) => x.id === attacker)?.defender;
  if (def === undefined || def === null) return '';
  if (def === blocker) return blocker === view.viewer ? ' · attacking you' : ` · attacking ${playerName(view, def)}`;
  return ` · attacking ${defenderName(view, def)}`;
}

/** The fewest blockers that block an attacker needing several: "two" (menace, CR 702.111b) or the number of "can't be blocked except by three or more creatures". */
function blockerFloor(d: DeclareBlockersDecision, a: string): string {
  const min = d.minBlockers?.find((x) => x.attacker === a)?.min;
  return min === undefined ? 'two' : ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][min] ?? String(min);
}

/** CR 509.1b: "can't be blocked by more than N creatures", said on the attacker's chip. */
function blockerCap(d: DeclareBlockersDecision, a: string): string {
  const max = d.maxBlockers?.find((x) => x.attacker === a)?.max;
  return max === undefined ? '' : max === 1 ? ' (at most one blocker)' : ` (at most ${max} blockers)`;
}

/** Why the creature just clicked can't attack or block (or can't block that attacker), in the engine's words; nothing until such a click. */
function WhyNot({ text }: { text: string | null }) {
  return text === null ? null : (
    <p className="prompt-warning" role="status" data-testid="combat-why-not">
      {text}
    </p>
  );
}

/** CR 508.1h, 509.1d: what the declaration costs, per creature and in total, and which cards ask for it; nothing when it is free. */
function TaxHint({ text }: { text: string | null }) {
  return text === null ? null : (
    <p className="prompt-detail" role="status" data-testid="combat-tax">
      {text}
    </p>
  );
}

/** The one opponent's name in a two-player game, for "Bob then chooses blockers" (CR 509.1); "The defending player" otherwise. */
function opponentWord(view: GameView, me: string): string {
  const others = view.players.filter((p) => p.id !== me);
  return others.length === 1 ? playerName(view, others[0]!.id) : 'The defending player';
}

/** CR 508.1c: which of the player's creatures another card keeps from attacking, and the card's words; shown without a click. */
function HeldBack({ text }: { text: string | null }) {
  return text === null ? null : (
    <p className="prompt-detail" role="status" data-testid="combat-held-back">
      {text}
    </p>
  );
}

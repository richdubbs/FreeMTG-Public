/**
 * Dividing an amount: combat damage among blockers or blocked creatures, and with trample the player or permanent attacked (CR 510.1c-d, 702.19b; lethal
 * damage shown as a hint, deathtouch makes it 1, CR 702.2c), and damage or counters divided among targets as a spell is cast (CR 601.2d).
 */
import { useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import type { AssignDamageDecision, GameView } from '@openmtg/engine';
import { charsOf } from '../board/model';
import { gameSfx } from '../game/sound';
import { allocateInOrder, assignmentProblem, defaultAssignment, defaultDivision } from './combat';
import { usePrimary } from './keys';
import { usePublishSelection } from './selection';
import { distinctLabels, objectName } from './names';
import type { PromptProps } from './types';
import { PromptActions } from './PromptActions';
import { PromptStage, StageCard } from './stage';

function Amount({ label, value, min, max, busy, onChange }: { label: string; value: number; min: number; max: number; busy: boolean; onChange: (n: number) => void }) {
  return (
    <>
      <input type="number" aria-label={label} min={min} max={max} step={1} disabled={busy} value={Number.isNaN(value) ? '' : value} onChange={(e) => onChange(e.target.value === '' ? NaN : Number(e.target.value))} />
      <input type="range" aria-label={`${label} slider`} min={min} max={max} step={1} disabled={busy} value={Number.isNaN(value) ? min : value} onChange={(e) => onChange(Number(e.target.value))} />
    </>
  );
}

export function AssignDamagePrompt({ d, view, answer, busy }: PromptProps<'assignDamage'>) {
  const [amounts, setAmounts] = useState<Record<string, number>>(() => defaultAssignment(d));
  // The damage screen (Arena style): the creatures First ... Last in the order Auto allocate gives them lethal damage.
  const [order, setOrder] = useState<string[]>(() => d.recipients.filter((r) => !r.trampleTarget).map((r) => r.id));
  const [auto, setAuto] = useState(true);
  const names = distinctLabels(view, d.recipients.map((r) => r.id));
  const problem = assignmentProblem(d, amounts, (id) => names[id] ?? id);
  const total = d.recipients.reduce((n, r) => n + (Number.isNaN(amounts[r.id]) ? 0 : (amounts[r.id] ?? 0)), 0);
  const submit = () => answer({ kind: 'assignDamage', amounts: d.recipients.map((r) => ({ id: r.id, amount: amounts[r.id] ?? 0 })) });
  usePrimary(submit, problem === null);
  // Changing an amount by hand turns Auto allocate off; reordering with it on allocates again.
  const setByHand = (next: Record<string, number>) => {
    setAuto(false);
    setAmounts(next);
  };
  const reorder = (next: string[]) => {
    setOrder(next);
    if (auto) setAmounts(allocateInOrder(d, next));
  };
  const setAutoOn = (on: boolean) => {
    setAuto(on);
    if (on) setAmounts(allocateInOrder(d, order));
  };
  // CR 702.19c: the trample target is the attacked planeswalker's controller (the planeswalker is a row of its own, or one of the blockers when it blocks)
  const attacked = view.combat?.attackers.find((a) => a.id === d.attacker)?.defender;
  const overPlaneswalker = d.recipients.some((r) => r.attacked === true) || (attacked !== undefined && attacked !== null && !view.players.some((p) => p.id === attacked) && d.recipients.some((r) => r.trampleTarget && r.id !== attacked));
  // CR 510.1a (Butcher Orgg): damage divided freely among the defending player and their creatures: no lethal damage to assign first, and the player is a row of the list
  const free = freeDivision(d, view);
  // CR 702.2c: any nonzero damage from a source with deathtouch is lethal, so every creature's lethal damage is at most 1
  const source = view.objects[d.attacker];
  const deathtouch = !free && source !== undefined && (charsOf(view, source)?.keywords.some((k) => k.keyword === 'deathtouch') ?? false);
  const stage = { d, view, amounts, order, auto, busy, problem, names, free, onAmounts: setByHand, onOrder: reorder, onAuto: setAutoOn };
  // CR 702.22j-k: with banding, the player whose banding creature fights this creature divides its damage, not the creature's controller
  const banding = source !== undefined && source.controller !== d.player;
  const sourceAttacks = view.combat?.attackers.some((a) => a.id === d.attacker) === true;
  return (
    <>
      <p className="prompt-detail">
        {objectName(view, d.attacker)} assigns {d.amount} combat damage ({total} assigned).{d.canTrample ? ' It has trample.' : ''}
        {deathtouch ? ' It has deathtouch: 1 damage is lethal damage.' : ''}
        {free ? ' Divide it as you choose: no creature needs lethal damage first.' : ''}
        {banding
          ? ` Banding: you divide this damage, not its controller, among the creatures it is ${sourceAttacks ? 'blocked by' : 'blocking'}, as you choose.`
          : ''}
      </p>
      <table className="prompt-table">
        <tbody>
          {d.recipients.map((r) => {
            const name = names[r.id] ?? r.id;
            return (
              <tr key={r.id}>
                <th scope="row">
                  {name}
                  {free ? (view.players.some((p) => p.id === r.id) ? ' (the defending player)' : '') : r.trampleTarget ? (overPlaneswalker ? " (the planeswalker's controller: trample over planeswalkers)" : ' (attacked: trample damage)') : <span className="prompt-hint"> {r.attacked === true ? 'loyalty' : 'lethal'}: {r.lethal}</span>}
                </th>
                <td>
                  <Amount label={`Damage to ${name}`} value={amounts[r.id] ?? 0} min={0} max={d.amount} busy={busy} onChange={(n) => setByHand({ ...amounts, [r.id]: n })} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {problem && <p className="prompt-warning" role="status">{problem}</p>}
      <DamageStage {...stage} />
      <PromptActions>
        <button type="button" className="button-primary" disabled={busy || problem !== null} onClick={submit}>
          Assign damage
        </button>
        <button type="button" disabled={busy} onClick={() => setAmounts(allocateInOrder(d, order))}>
          Lethal first
        </button>
      </PromptActions>
    </>
  );
}

/**
 * One more damage to `id`: from what is still unassigned, else taken from the trample target, else from the last creature in `order` that has some (never
 * from `id` itself). Unchanged when there is nothing to take.
 */
export function addDamage(d: AssignDamageDecision, amounts: Readonly<Record<string, number>>, order: readonly string[], id: string): Record<string, number> {
  const out = { ...amounts };
  const total = d.recipients.reduce((n, r) => n + (out[r.id] || 0), 0);
  if (total < d.amount) {
    out[id] = (out[id] || 0) + 1;
    return out;
  }
  const tramples = d.recipients.find((r) => r.trampleTarget)?.id;
  const from = [...(tramples ? [tramples] : []), ...[...order].reverse()].find((x) => x !== id && (out[x] || 0) > 0);
  if (!from) return out;
  out[from] = (out[from] || 0) - 1;
  out[id] = (out[id] || 0) + 1;
  return out;
}

/**
 * What `n` combat damage from `source` leaves a player with: damage from a source with infect gives poison counters instead of life loss (CR 702.90b), and
 * a creature with toxic also gives its total toxic value in poison counters when it deals any (CR 702.164c).
 */
export function playerAfterNote(view: GameView, source: string, player: GameView['players'][number], n: number): string {
  const o = view.objects[source];
  const keywords = o !== undefined ? (charsOf(view, o)?.keywords ?? []) : [];
  const infect = keywords.some((k) => k.keyword === 'infect');
  const toxic = n > 0 ? keywords.reduce((t, k) => t + (k.keyword === 'toxic' && typeof k.amount === 'number' ? k.amount : 0), 0) : 0;
  if (infect) return `poison after: ${player.poison + n + toxic}`;
  return toxic > 0 ? `life after: ${player.life - n}, poison after: ${player.poison + toxic}` : `life after: ${player.life - n}`;
}

interface DamageStageProps {
  d: AssignDamageDecision;
  view: GameView;
  amounts: Readonly<Record<string, number>>;
  order: readonly string[];
  auto: boolean;
  busy: boolean;
  problem: string | null;
  names: Readonly<Record<string, string>>;
  free: boolean;
  onAmounts: (a: Record<string, number>) => void;
  onOrder: (o: string[]) => void;
  onAuto: (on: boolean) => void;
}

/**
 * The damage screen on the board's stage (Arena style): the creature dealing the damage large at the left with how much it deals,
 * the creatures it may assign damage to in a row First ... Last (drag one to change the order Auto allocate uses), the damage each is assigned and its
 * lethal damage beside its picture, and with trample what it attacks at the right (CR 510.1c-d, 702.19b). A click assigns one more damage, a right-click
 * takes one back (the keyboard: + and -). The rail keeps the same amounts as number fields.
 */
function DamageStage({ d, view, amounts, order, auto, busy, problem, names, free, onAmounts, onOrder, onAuto }: DamageStageProps) {
  const dragging = useRef<string | null>(null);
  const after = (player: GameView['players'][number], id: string) => playerAfterNote(view, d.attacker, player, amounts[id] || 0);
  const total = d.recipients.reduce((n, r) => n + (amounts[r.id] || 0), 0);
  const left = d.amount - total;
  const target = d.recipients.find((r) => r.trampleTarget);
  const targetPlayer = target ? view.players.find((p) => p.id === target.id) : undefined;
  const add = (id: string) => {
    if (busy) return;
    gameSfx('ui.tick');
    onAmounts(addDamage(d, amounts, order, id));
  };
  const take = (id: string) => {
    if (busy || (amounts[id] || 0) <= 0) return;
    gameSfx('ui.tick');
    onAmounts({ ...amounts, [id]: (amounts[id] || 0) - 1 });
  };
  const pick = (id: string, name: string) => ({
    role: 'button',
    tabIndex: 0,
    'aria-label': `${name}: ${amounts[id] || 0} damage. Tap or click for one more, right-click for one less.`,
    onClick: () => add(id),
    onContextMenu: (e: MouseEvent) => {
      e.preventDefault();
      take(id);
    },
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === '+' || e.key === '=' || e.key === 'ArrowUp') add(id);
      else if (e.key === '-' || e.key === 'ArrowDown') take(id);
      else return;
      e.preventDefault();
    },
  });
  // One less and one more as buttons of their own: a touch screen has no right-click, and a finger may not find the picture's tap.
  const steps = (id: string, name: string) => (
    <div className="prompt-dmg-steps">
      <button type="button" aria-label={`One less damage to ${name}`} disabled={busy || (amounts[id] || 0) <= 0} onClick={() => take(id)}>
        −
      </button>
      <button type="button" aria-label={`One more damage to ${name}`} disabled={busy} onClick={() => add(id)}>
        +
      </button>
    </div>
  );
  const amount = (id: string, lethal: number | null) => {
    const n = amounts[id] || 0;
    return (
      <div className={`prompt-dmg${lethal !== null && n >= lethal ? ' is-lethal' : ''}`}>
        <span className="prompt-dmg-n">{n}</span>
        {lethal !== null && <span className="prompt-dmg-note">{n >= lethal ? 'lethal' : `lethal ${lethal}`}</span>}
      </div>
    );
  };
  const drop = (onto: string) => {
    const from = dragging.current;
    dragging.current = null;
    if (!from || from === onto) return;
    const next = order.filter((x) => x !== from);
    next.splice(next.indexOf(onto) + (order.indexOf(from) < order.indexOf(onto) ? 1 : 0), 0, from);
    onOrder(next);
  };
  return (
    <PromptStage
      title="Assign damage"
      subtitle="Tap a creature or its + for one more damage, − for one less. With a mouse, drag them to change the order Auto allocate uses."
      corner={
        <label className="prompt-stage-check">
          <input type="checkbox" checked={auto} disabled={busy} onChange={(e) => onAuto(e.target.checked)} /> Auto allocate damage
        </label>
      }
    >
      <div className="prompt-dmg-stage">
        <div className="prompt-dmg-attacker">
          <StageCard id={d.attacker}>
            <div className="prompt-dmg prompt-dmg-total">
              <span className="prompt-dmg-n">{d.amount}</span>
              <span className="prompt-dmg-note">{left > 0 ? `${left} left` : left < 0 ? `${-left} too many` : 'all assigned'}</span>
            </div>
          </StageCard>
        </div>
        <div className="prompt-dmg-middle">
          <div className="prompt-dmg-row" role="list" aria-label="Creatures to assign damage to, first to last">
            {order.map((id) => {
              const r = d.recipients.find((x) => x.id === id);
              if (!r) return null;
              const player = view.players.find((p) => p.id === id);
              return (
                <div
                  key={id}
                  role="listitem"
                  className="prompt-dmg-slot"
                  draggable={!busy}
                  onDragStart={(e) => {
                    dragging.current = id;
                    e.dataTransfer.effectAllowed = 'move';
                  }}
                  onDragOver={(e) => {
                    if (dragging.current && dragging.current !== id) e.preventDefault();
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    drop(id);
                  }}
                  onDragEnd={() => (dragging.current = null)}
                >
                  {player ? (
                    <div className="prompt-dmg-pick prompt-dmg-player" {...pick(id, player.name)}>
                      <span className="prompt-dmg-player-name">{player.name}</span>
                      <span className="prompt-dmg-life" title="Life now">
                        {player.life}
                      </span>
                      {amount(id, null)}
                      <span className="prompt-dmg-note">{after(player, id)}</span>
                    </div>
                  ) : (
                    <div className="prompt-dmg-pick" {...pick(id, names[id] ?? objectName(view, id))}>
                      <StageCard id={id}>{amount(id, free ? null : r.lethal)}</StageCard>
                    </div>
                  )}
                  {steps(id, names[id] ?? objectName(view, id))}
                </div>
              );
            })}
          </div>
          {order.length > 1 && (
            <div className="prompt-dmg-ends" aria-hidden="true">
              <span>First</span>
              <span>Last</span>
            </div>
          )}
          {problem && <p className="prompt-stage-problem">{problem}</p>}
        </div>
        {target && (
          <div className="prompt-dmg-target">
            {targetPlayer ? (
              <div className="prompt-dmg-pick prompt-dmg-player" {...pick(target.id, targetPlayer.name)}>
                <span className="prompt-dmg-player-name">{targetPlayer.name}</span>
                <span className="prompt-dmg-life" title="Life now">
                  {targetPlayer.life}
                </span>
                {amount(target.id, null)}
                <span className="prompt-dmg-note">{after(targetPlayer, target.id)}</span>
              </div>
            ) : (
              <div className="prompt-dmg-pick" {...pick(target.id, names[target.id] ?? objectName(view, target.id))}>
                <StageCard id={target.id}>{amount(target.id, null)}</StageCard>
              </div>
            )}
            {steps(target.id, targetPlayer ? targetPlayer.name : names[target.id] ?? objectName(view, target.id))}
            <span className="prompt-dmg-trample">Trample</span>
          </div>
        )}
      </div>
    </PromptStage>
  );
}

/** A free division of combat damage (CR 510.1a, Butcher Orgg): a player among the recipients who is not the trample target. */
export function freeDivision(d: AssignDamageDecision, view: GameView): boolean {
  return d.recipients.some((r) => !r.trampleTarget && view.players.some((p) => p.id === r.id));
}

/** Why a division can't be confirmed yet (CR 601.2d: each target gets at least 1, and the amounts add up to exactly the total), or null when it can. */
export function divisionProblem(total: number, amounts: readonly number[], upTo = false): string | null {
  if (!amounts.every((n) => Number.isInteger(n) && n >= 1)) return 'Each target needs at least 1.';
  const sum = amounts.reduce((a, b) => a + b, 0);
  if (sum > total) return `${sum - total} too many: divide ${upTo ? 'at most' : 'exactly'} ${total}.`;
  if (sum < total && !upTo) return `${total - sum} left to divide.`; // edh-perms-22: "up to" lets the caster divide less
  return null;
}

/**
 * What a share of divided damage does to one target (CR 601.2d, 120.3): a player's life now and after, a creature's toughness, the damage already marked on it
 * and its lethal damage (CR 120.6, 704.5g), a planeswalker's loyalty or a battle's defense now and after (CR 120.3c, 120.3h). Null for a target not shown.
 */
export function divisionNote(view: GameView, id: string, amount: number): string | null {
  const n = Number.isNaN(amount) ? 0 : amount;
  const player = view.players.find((p) => p.id === id);
  if (player) return `life ${player.life}, after: ${player.life - n}`;
  const o = view.objects[id];
  if (!o) return null;
  const c = charsOf(view, o);
  if (!c) return null;
  if (c.types.includes('Creature') && c.toughness !== undefined && Number.isFinite(Number(c.toughness))) {
    const t = Number(c.toughness);
    const marked = o.damage ?? 0;
    return `${c.power ?? '?'}/${c.toughness}${marked > 0 ? `, ${marked} damage marked` : ''}, lethal: ${Math.max(0, t - marked)}`;
  }
  const kind = c.types.includes('Planeswalker') ? 'loyalty' : c.types.includes('Battle') ? 'defense' : null;
  if (kind) {
    const now = o.counters[kind] ?? 0;
    return `${kind} ${now}, after: ${Math.max(0, now - n)}`;
  }
  return null;
}

export function ChooseDivisionPrompt({ d, view, answer, busy }: PromptProps<'chooseDivision'>) {
  const [amounts, setAmounts] = useState<number[]>(() => defaultDivision(d.total, d.targets.length));
  const sum = amounts.reduce((a, b) => a + (Number.isNaN(b) ? 0 : b), 0);
  const problem = divisionProblem(d.total, amounts, d.upTo === true);
  const ok = problem === null;
  const submit = () => answer({ kind: 'chooseDivision', amounts });
  const what = d.what === 'damage' ? 'damage' : d.what === 'counters' ? 'counters' : '';
  // Two targets with the same name (two Goblin Guides of different players) are told apart by whose they are, then by number.
  const names = distinctLabels(view, d.targets.map((t) => t.id));
  usePrimary(submit, ok);
  // The targets chosen at the step before stay marked on the table, each with its row's name and share, so two of one name are told apart there.
  const shares = Object.fromEntries(d.targets.map((t, i) => [t.id, `${names[t.id] ?? t.label}: ${Number.isNaN(amounts[i]) ? 0 : amounts[i] ?? 1}${what ? ` ${what}` : ''}`]));
  usePublishSelection({ selectable: [], selected: d.targets.map((t) => t.id), marks: shares, click: () => {} });
  return (
    <>
      <p className="prompt-detail">
        Divide {d.upTo === true ? 'up to ' : ''}{d.total} {what} among the targets; each gets at least 1. {sum} of {d.total} divided.
      </p>
      <table className="prompt-table">
        <tbody>
          {d.targets.map((t, i) => (
            <tr key={`${t.id}-${i}`}>
              <th scope="row">{names[t.id] ?? t.label}</th>
              <td>
                <Amount
                  label={`Amount for ${names[t.id] ?? t.label}`}
                  value={amounts[i] ?? 1}
                  min={1}
                  max={Math.max(1, d.total - (d.targets.length - 1))}
                  busy={busy}
                  onChange={(n) => setAmounts((a) => a.map((x, j) => (j === i ? n : x)))}
                />
                {d.what === 'damage' && <div className="prompt-hint">{divisionNote(view, t.id, amounts[i] ?? 1)}</div>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {problem && <p className="prompt-warning" role="status">{problem}</p>}
      <PromptActions>
        <button type="button" className="button-primary" disabled={busy || !ok} onClick={submit}>
          Divide
        </button>
      </PromptActions>
    </>
  );
}

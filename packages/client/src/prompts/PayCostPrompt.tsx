/**
 * Paying a cost (CR 601.2g-h, 602.2b). Auto pay is the default (the engine's solver keeps flexible sources untapped); "Pay by hand" lists the mana abilities
 * the engine offers (CR 605.3a): click sources here or on the board, pick a color where a source can make several (it starts with a color the cost still
 * needs) or the mana it adds where it adds several of a choice of types ({W}{W}, {W}{B} or {B}{B}, CR 106.1), and tick the Phyrexian symbols to pay with 2 life each (CR 107.4f, 119.4). Mana already in the pool is spent as well (CR 601.2h).
 * Auto pay may pay Phyrexian symbols with life: the prompt says so, and Space does not auto pay such a cost.
 * The effects that change a spell's total cost (Thalia, Guardian of Thraben; affinity, CR 601.2f) are named under the cost.
 * Before Auto pay the prompt names the sources it would use ("Auto pay will use: Island and Forest.").
 * Paying by hand shows what the chosen mana still leaves to pay, and the sources that can't pay for this at all are named with the reason (CR 106.6, 609.4;
 * summoning sickness, CR 302.6).
 */
import { useState } from 'react';
import { manaRestrictionWords, summoningSickWhenWords, type GameView, type ManaType, type ManaUnit } from '@openmtg/engine';
import { stateOfView } from '../board/model';
import { gameSfx } from '../game/sound';
import { ManaCost, SymbolText } from '../cards';
import { usePrimary } from './keys';
import { MANA_NAMES, manaSourceLabels, playerName, withSelfName } from './names';
import { chosenMana, costSymbols, manaOutputs, manualAnswer, neededColors, outputForCost, phyrexianIndices, sourceKey, stillToPay, togglePicked, type PickedSource, manaLeftOver } from './payCost';
import { usePublishSelection } from './selection';
import type { PromptProps } from './types';
import { PromptActions } from './PromptActions';
import { Spoken, spokenSymbols } from './spoken';

/** A cost as our own lettered circles (the card component's mana glyphs, one look on every screen). */
export function ManaSymbols({ text }: { text: string }) {
  return <ManaCost cost={text} />;
}

const andNames = (xs: readonly string[]): string => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

/** CR 106.6, 609.4: the floating mana that can't pay for this, with the words of each restriction ("{G}{G} can't be spent on this: Spend this mana only to cast creature spells."). */
export function blockedPoolText(view: GameView, units: readonly ManaUnit[]): string | null {
  if (units.length === 0) return null;
  const s = stateOfView(view);
  const words = [...new Set(units.map((u) => manaRestrictionWords(s, u) ?? 'This spell takes mana only from some sources.'))];
  return `Mana in your pool that can't be spent on this: ${units.map((u) => `{${u.type}}`).join('')} (${words.join(' ').replace(/\.$/, '')}).`;
}

/** "Treasure Token", "2 Treasure Tokens and Lotus Petal": the permanents auto pay sacrifices, one entry per name with its count. */
export function sacrificeList(names: readonly string[]): string {
  const counts = new Map<string, number>();
  for (const n of names) counts.set(n, (counts.get(n) ?? 0) + 1);
  return andNames([...counts].map(([n, k]) => (k === 1 ? n : / Token$/.test(n) ? `${k} ${n}s` : `${k} copies of ${n}`)));
}

export function PayCostPrompt({ d, view, answer, busy }: PromptProps<'payCost'>) {
  const [manual, setManual] = useState(!d.autoPayable);
  const [picked, setPicked] = useState<PickedSource[]>([]);
  const [life, setLife] = useState<number[]>([]);
  const symbols = costSymbols(d.costText);
  // CR 119.4, 119.8: when the player can't pay life now (Platinum Emperion), no symbol is offered for life
  const phyrexian = d.noLifePayment ? [] : phyrexianIndices(d.costText, d.lifeSymbols);
  const fullPool = view.players.find((p) => p.id === d.player)?.manaPool ?? [];
  // CR 106.6, 609.4: floating mana the engine won't spend on this (Food Chain's mana for a noncreature spell) is named apart and never counted as paying
  const pool = fullPool.filter((_, i) => !d.unusablePool?.includes(i));
  const blockedPool = fullPool.filter((_, i) => d.unusablePool?.includes(i));
  const blockedWords = blockedPoolText(view, blockedPool);
  const { mana: chosen, poolLeft } = chosenMana(picked, d.manaSources, pool);
  // The colors still needed: the cost without the symbols paid with life, minus the pool and the sources picked so far.
  const needed = neededColors(symbols.filter((_, i) => !life.includes(i)).join(''), chosen.map((color) => ({ color })), poolLeft);
  const auto = () => answer({ kind: 'payCost', auto: true });
  const payManual = () => answer(manualAnswer(picked, life));
  // A source picked or put back, here or on the board, selects (ui.select).
  const toggle = (src: (typeof d.manaSources)[number]) => {
    gameSfx('ui.select');
    const costLeft = symbols.filter((_, i) => !life.includes(i)).join('');
    setPicked((list) => togglePicked(list, src, needed, (outputs, rest) => outputForCost(outputs, rest, src, d.manaSources, pool, costLeft)));
  };
  const clickObject = (id: string) => {
    const src = d.manaSources.find((s) => s.objectId === id);
    if (!src) return;
    const already = picked.find((p) => p.objectId === id);
    if (already) {
      gameSfx('ui.select');
      setPicked((list) => list.filter((p) => p.objectId !== id));
    } else toggle(src);
  };
  const setColor = (key: string, color: ManaType) => setPicked((list) => list.map((p) => (sourceKey(p) === key ? { ...p, color } : p)));
  const setColors = (key: string, colors: ManaType[]) => setPicked((list) => list.map((p) => (sourceKey(p) === key ? { objectId: p.objectId, abilityKey: p.abilityKey, colors } : p)));
  // Space never auto pays a cost with Phyrexian symbols: Auto pay may spend life there (CR 107.4f, 119.4), which the player should choose with a click.
  usePrimary(
    manual ? payManual : d.autoPayable && phyrexian.length === 0 ? auto : null,
    true,
    !manual && d.autoPayable && phyrexian.length > 0 ? 'Space never pays Phyrexian mana for you (it may cost life); press Auto pay or choose sources with a click.' : !manual && !d.autoPayable ? "this cost can't be paid automatically; choose your mana sources with a click." : null,
  );
  usePublishSelection(manual ? { selectable: [...new Set(d.manaSources.map((s) => s.objectId))], selected: picked.map((p) => p.objectId), click: clickObject } : null);
  const labels = manaSourceLabels(view, d.manaSources.map((s) => s.objectId), d.manaSources.map((s) => s.label));
  // CR 107.4h: the snow mana among the pool and the picked sources, so a {S} is not counted as paid by mana from a source that isn't snow
  const hasS = /\{S\}/i.test(d.costText);
  const snowMana = !hasS ? undefined : pool.filter((u) => u.snow === true).length + picked.reduce((n, p) => { const s = d.manaSources.find((x) => sourceKey(x) === sourceKey(p)); return n + (s?.snow === true ? (s.adds?.length ?? 1) : 0); }, 0);
  const owed = stillToPay(symbols.filter((_, i) => !life.includes(i)).join(''), chosen, poolLeft, snowMana);
  // CR 106.4, 500.5: mana picked beyond the cost is not wasted at once: it floats in the pool, where it empties as the step ends
  const extra = picked.length > 0 ? manaLeftOver(symbols.filter((_, i) => !life.includes(i)).join(''), chosen, poolLeft, snowMana) : [];
  const unusable = d.unusableSources ?? [];
  return (
    <>
      <p className="prompt-detail">
        Cost: <ManaSymbols text={d.costText} />
        {d.forPlayer && d.forPlayer !== d.player ? ` (for ${playerName(view, d.forPlayer)})` : ''}
        {pool.length > 0 && <> Mana in your pool: <SymbolText text={pool.map((u) => `{${u.type}}`).join('')} />.</>}
      </p>
      {blockedWords && <p className="prompt-detail prompt-unusable"><SymbolText text={blockedWords} /></p>}
      {d.costChanges && d.costChanges.length > 0 && (
        <p className="prompt-detail prompt-cost-changes">
          Cost changed by {d.costChanges.map((c) => `${c.source}: ${withSelfName(c.text, c.source).replace(/\.$/, '')}`).join('; ')}.
        </p>
      )}
      {unusable.length > 0 && (
        <p className="prompt-detail prompt-unusable">
          {unusable.some((u) => u.why === 'source') && `Only some sources may pay for this, so ${andNames(unusable.filter((u) => u.why === 'source').map((u) => u.name))} can't. `}
          {unusable.some((u) => u.why === 'restriction') && `The mana of ${andNames([...new Set(unusable.filter((u) => u.why === 'restriction').map((u) => u.name))])} can't be spent on this (a spending restriction).`}
          {unusable.some((u) => u.why === 'sick') && (() => {
            const sick = unusable.filter((u) => u.why === 'sick');
            const when = summoningSickWhenWords(view.turn.number, sick.flatMap((u) => (view.objects[u.objectId] ? [view.objects[u.objectId]!.controlledSinceTurn] : [])));
            return ` ${andNames(sick.map((u) => u.name))} ${when}, so ${sick.length === 1 ? 'its' : 'their'} {T} mana abilities can't be used yet (summoning sickness).`;
          })()}
        </p>
      )}
      {d.noLifePayment && <p className="prompt-detail">You can't pay 2 life now: pay every symbol with mana.</p>}
      {!d.autoPayable && (
        <p className="prompt-detail">
          {d.autoLethal === true ? 'Every way to pay this automatically would cost your last life' : 'No automatic payment was found'}: choose sources by hand{d.cancellable ? ' or cancel' : ''}.
        </p>
      )}
      {d.autoPayable && !manual && d.autoTaps !== undefined && d.autoTaps.length > 0 && (
        <p className="prompt-detail prompt-auto-taps">
          Auto pay will use: {andNames(d.autoTaps)}. To choose other sources, choose Pay by hand.
        </p>
      )}
      {d.autoPayable && !manual && d.autoLife && (
        <p className="prompt-warning prompt-auto-life" role="status">
          Auto pay costs you {d.autoLife.amount} life (from {andNames(d.autoLife.sources)}). To choose the mana yourself, choose Pay by hand.
        </p>
      )}
      {d.autoPayable && !manual && phyrexian.length > 0 && (
        <p className="prompt-warning" role="status">
          Auto pay may pay Phyrexian symbols with 2 life each instead of mana. To decide yourself, choose Pay by hand.
        </p>
      )}
      {d.autoPayable && !manual && d.autoSacrifices !== undefined && d.autoSacrifices.length > 0 && (
        <p className="prompt-warning prompt-auto-sacrifice" role="status">
          Auto pay sacrifices {sacrificeList(d.autoSacrifices)} for mana. To keep {d.autoSacrifices.length === 1 ? 'it' : 'them'}, choose Pay by hand.
        </p>
      )}
      {manual && (
        <div className="prompt-pay">
          {d.manaSources.length === 0 && <p className="prompt-detail">No mana abilities can be activated.</p>}
          <ul className="prompt-sources" aria-label="Mana sources">
            {d.manaSources.map((s, i) => {
              const key = sourceKey(s);
              const p = picked.find((x) => sourceKey(x) === key);
              const outputs = p ? manaOutputs(s) : null;
              return (
                <li key={key}>
                  <button type="button" className={p ? 'prompt-chip is-selected' : 'prompt-chip'} aria-pressed={p !== undefined} disabled={busy} onClick={() => toggle(s)}>
                    <Spoken text={labels[i]!} />
                    {s.snow && hasS ? ' (snow)' : ''}
                  </button>
                  {p && outputs && (
                    <select aria-label={`Mana from ${spokenSymbols(labels[i]!)}`} value={(p.colors ?? outputs[0]!).join('')} onChange={(e) => setColors(key, outputs.find((o) => o.join('') === e.target.value) ?? outputs[0]!)}>
                      {outputs.map((o) => (
                        <option key={o.join('')} value={o.join('')}>
                          {o.map((c) => `{${c}}`).join('')}
                        </option>
                      ))}
                    </select>
                  )}
                  {p && !outputs && s.produces.length > 1 && !(s.adds && s.adds.length > 1 && s.adds.every((u) => u.length === 1)) && (
                    <select aria-label={`Color from ${spokenSymbols(labels[i]!)}`} value={p.color ?? s.produces[0]} onChange={(e) => setColor(key, e.target.value as ManaType)}>
                      {s.produces.map((c) => (
                        <option key={c} value={c}>
                          {MANA_NAMES[c]}
                        </option>
                      ))}
                    </select>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="prompt-hint">
            Chosen: {chosen.length ? chosen.map((c) => `{${c}}`).join('') : 'nothing'}
            {life.length ? ` and ${2 * life.length} life` : ''} for {d.costText}.
          </p>
          <p className="prompt-hint prompt-still-owed" role="status">
            {owed ? <>Still to pay: <ManaSymbols text={owed} /></> : 'The chosen mana covers the cost.'}
          </p>
          {extra.length > 0 && (
            <p className="prompt-hint prompt-left-over">
              That is more than the cost: {extra.map((c) => `{${c}}`).join('')} will be left in your mana pool. Unspent mana empties when the step ends. To leave a source untapped, click it again.
            </p>
          )}
          {phyrexian.length > 0 && (
            <div className="prompt-phyrexian" role="group" aria-label="Phyrexian mana">
              {phyrexian.map((i) => (
                <label key={i}>
                  <input type="checkbox" checked={life.includes(i)} onChange={(e) => setLife((l) => (e.target.checked ? [...l, i] : l.filter((x) => x !== i)))} />
                  Pay {symbols[i]} (symbol {i + 1}) with 2 life
                </label>
              ))}
            </div>
          )}
        </div>
      )}
      <PromptActions>
        {d.autoPayable && (
          <button type="button" className={manual ? undefined : 'button-primary'} disabled={busy} onClick={auto}>
            Auto pay
          </button>
        )}
        {manual ? (
          <button type="button" className="button-primary" disabled={busy} onClick={payManual}>
            Pay with chosen sources
          </button>
        ) : (
          <button type="button" disabled={busy} onClick={() => setManual(true)}>
            Pay by hand
          </button>
        )}
      </PromptActions>
    </>
  );
}

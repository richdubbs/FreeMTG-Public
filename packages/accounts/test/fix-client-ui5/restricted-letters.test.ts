/**
 * The name rule refuses rare Latin, Greek and Cyrillic letters that the name key keeps apart from the plain letter they read as (small capitals
 * such as U+1D00 ᴀ, U+1D05 ᴅ, U+1D07 ᴇ, U+029C ʜ, U+1D0A ᴊ, U+1D18 ᴘ, U+A730 ꜰ; also ȷ, ʌ, Ʌ, Ⱥ, Ⱦ), for new accounts and renames. An account
 * that already has such a name keeps it and still signs in.
 */
import { describe, expect, it } from 'vitest';
import { checkAccountName, createNameRules } from '../../src/index';
import { isRestrictedLetter, NAME_PROBLEM_MESSAGES } from '../../src/api/names';
import { code, ctxFor, inRow, mailSetup, PW, registerWith, value } from '../m14-8/support';
import { BIRTH } from '../m14-5/support';

const LOOK_ALIKES = ['ᴀdmin', 'ᴅigiᴅice', 'ᴅeleted player', 'Bob guᴇst', 'ʜelp', 'ᴘlayer 123456', 'ᴊane', 'ꜰred', 'ȷames', 'Ⱥlice', 'Ⱦom', 'ʌnna', 'Ʌnna'];

describe('names with look-alike rare letters', () => {
  it('checkAccountName refuses each, with a plain message', () => {
    for (const n of LOOK_ALIKES) {
      const r = checkAccountName(n);
      expect(r, n).toEqual({ ok: false, problem: 'restricted', message: NAME_PROBLEM_MESSAGES.restricted });
    }
    expect(NAME_PROBLEM_MESSAGES.restricted).toMatch(/ordinary letters/);
  });

  it('every letter the report lists is in the table; plain, accented and other-script letters are not', () => {
    for (const ch of 'ᴀᴅᴇʜᴊᴘꜰȷʌɅȺȾ') expect(isRestrictedLetter(ch), ch).toBe(true);
    for (const ch of 'aAdDzZéÉñßøłŁæƏəɛɔŋǚĕαωжщ') expect(isRestrictedLetter(ch), ch).toBe(false);
    // Restricted letters the key folds to what an Allowed letter of their own script keys to: Bulgarian ѝ keys as и, Nenets ӈ as н
    for (const ch of 'ѝЍӈӉ') expect(isRestrictedLetter(ch), ch).toBe(false);
    // ʜ keys as Cyrillic Н does, but no Latin letter in use keys that way, so a Latin name with it keys apart from the plain one
    expect(isRestrictedLetter('ʜ')).toBe(true);
  });

  it('names the key already folds still pass: plain, accented, and the small capitals with a prototype', () => {
    const rules = createNameRules({ reservedNamesText: null });
    for (const n of ['Alice', 'Dave', 'Zoë', 'Łukasz', 'Lǚ Bu', 'Ĕva', 'Андрей', 'Ѝван', 'Σωκράτης', '山田 Taro']) {
      expect(checkAccountName(n).ok, n).toBe(true);
    }
    // ᴍ and ꜱ fold to m and s, so these key as the reserved plain names and are refused there, not here
    const key = (n: string) => rules.key((checkAccountName(n) as { display: string }).display);
    expect(rules.reservedProblem(key('ᴍoderator'))).toBe('reserved');
  });

  it('register and rename refuse them; "ᴀlice" beside "Alice" is no second Alice', async () => {
    const s = mailSetup();
    await registerWith(s, 'Alice');
    const r = inRow('register', await s.service.register(ctxFor(s, 'look-alike'), { name: 'ᴀlice', password: PW, birth: BIRTH, claimGuest: false }));
    expect(code(r)).toBe('nameInvalid');
    const bob = await registerWith(s, 'Bobby');
    const renamed = inRow('rename', await s.service.rename(ctxFor(s, 'register Bobby'), bob.auth, 'ᴅave', { password: PW }));
    expect(code(renamed)).toBe('nameInvalid');
  });

  it('an account that already has such a name keeps it and still signs in', async () => {
    const s = mailSetup();
    const rules = createNameRules({ reservedNamesText: null });
    const old = await registerWith(s, 'Placeholder');
    const a = (await s.store.account(old.auth.account))!;
    const name = 'ᴀlice';
    s.clock.advance(60_000);
    await s.store.rename(a.id, a.version, {
      account: a.id, name, key: rules.key(name), keyVersion: a.keyVersion, from: s.clock.now().toISOString(), to: null, cause: 'rename', redacted: false,
    }, { oldKind: 'held', holdUntil: s.clock.now().toISOString(), allow: [], now: s.clock.now().toISOString() });
    const signed = value(inRow('signIn', await s.service.signIn(ctxFor(s, 'alice back'), { name, password: PW })));
    expect(signed.auth.account).toBe(a.id);
    expect(signed.account.name).toBe(name);
  });
});

describe('the generator of the table', () => {
  it('lists a Restricted letter the key keeps, not one the key folds to letters in use', async () => {
    const { restrictedLetterRanges } = await import('../../../../scripts/gen-unicode-data');
    const { keyTablesOf } = await import('../../src/names/table');
    const { UNICODE_DATA } = await import('../../src/names/unicode-data');
    const allowed = new Set<number>();
    for (let cp = 0x61; cp <= 0x7a; cp++) allowed.add(cp);
    const runs = restrictedLetterRanges(allowed, keyTablesOf(UNICODE_DATA));
    const listed = (ch: string) => runs.some(([a, b]) => ch.codePointAt(0)! >= a && ch.codePointAt(0)! <= b);
    expect(listed('ᴀ')).toBe(true);
    expect(listed('ꜰ')).toBe(true);
    expect(listed('é')).toBe(false);
    expect(listed('ᴍ')).toBe(false);
    expect(listed('a')).toBe(false);
    expect(listed('山')).toBe(false);
  });
});

describe('the committed table', () => {
  it('is sorted, disjoint runs of Latin, Greek and Cyrillic letters (the lookup is a binary search)', async () => {
    const { RESTRICTED_LETTER_RANGES } = await import('../../src/api/restricted-letters');
    let last = -1;
    for (const [a, b] of RESTRICTED_LETTER_RANGES) {
      expect(a).toBeGreaterThan(last);
      expect(b).toBeGreaterThanOrEqual(a);
      last = b;
      for (let cp = a; cp <= b; cp++) expect(String.fromCodePoint(cp)).toMatch(/^(?=\p{L})[\p{scx=Latn}\p{scx=Grek}\p{scx=Cyrl}]$/u);
    }
  });
});

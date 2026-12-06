/**
 * A player's name where it may be cut short to fit (the life disc, a seat plate): a number at its end ("Computer 3", "Player 2") always stays in sight
 * and only the words before it are cut ("Com… 3"), so players whose names start alike can still be told apart. Other names are drawn as they are.
 */

/** The name in two parts: the words that may be cut, and the number at its end (with its space), or '' when it has none. */
export function splitName(name: string): [string, string] {
  const m = /^(.*\S)(\s+\d+)$/.exec(name);
  return m ? [m[1]!, m[2]!] : [name, ''];
}

export function FitName({ name }: { name: string }) {
  const [head, tail] = splitName(name);
  if (tail === '') return <>{name}</>;
  return (
    <>
      <span className="name-head">{head}</span>
      <span className="name-tail">{tail}</span>
    </>
  );
}

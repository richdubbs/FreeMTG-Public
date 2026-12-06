/** OpenMTG card tool. Run: npm run cards -- <command>  (see `npm run cards -- help`). */
import { main } from './commands';
import { decodeText } from './text';

async function readStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(chunk as Buffer);
  return decodeText(Buffer.concat(chunks));
}

process.exitCode = await main(process.argv.slice(2), {
  out: (l) => console.log(l),
  err: (l) => console.error(l),
  readStdin,
});

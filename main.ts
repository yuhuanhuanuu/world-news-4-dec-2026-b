import { copyFile, mkdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const source = join(fileURLToPath(new URL('.', import.meta.url)), 'entry.png');
const destination = join(process.env.MAKEFUN_OUTPUT_DIR || '/output', 'entry.png');

async function main(): Promise<void> {
  let input: Buffer;
  try {
    input = await readFile(source);
  } catch (error) {
    throw new Error(`Cannot read source image ${source}: ${error}`);
  }
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  if (input.length < 33 || !input.subarray(0, 8).equals(signature) || input.readUInt32BE(8) !== 13 || input.toString('ascii', 12, 16) !== 'IHDR') {
    throw new Error('Source image is not a valid PNG with an IHDR header');
  }
  if (input.readUInt32BE(16) !== 1024 || input.readUInt32BE(20) !== 1024) {
    throw new Error('Source PNG must be 1024x1024 pixels');
  }
  if (input.length > 1024 * 1024) throw new Error('Source PNG exceeds 1 MiB');
  if (!input.subarray(-12).equals(Buffer.from([0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130]))) {
    throw new Error('Source PNG is missing its final IEND chunk');
  }
  try {
    await mkdir(process.env.MAKEFUN_OUTPUT_DIR || '/output', { recursive: true });
    await copyFile(source, destination);
  } catch (error) {
    throw new Error(`Cannot copy image to ${destination}: ${error}`);
  }
  let copied: Buffer;
  try {
    copied = await readFile(destination);
  } catch (error) {
    throw new Error(`Cannot verify copied image ${destination}: ${error}`);
  }
  if (!copied.equals(input)) throw new Error(`Copied image does not match source: ${destination}`);
  console.log(`Verified 1024x1024 PNG (${copied.length} bytes) copied to ${destination}`);
}

main().catch((error: unknown) => { console.error(`Entry failed: ${error instanceof Error ? error.message : String(error)}`); process.exitCode = 1; });

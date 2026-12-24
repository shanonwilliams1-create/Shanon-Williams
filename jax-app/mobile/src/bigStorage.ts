// Android cannot read back one stored value bigger than about 2 MB ("Row too big to fit into
// CursorWindow"), so long queues are saved in pieces.
import AsyncStorage from '@react-native-async-storage/async-storage';

const PIECE = 400_000; // characters; safely under the limit even at 3 bytes each
const MARK = 'bvjax-pieces:';
const pieceKeys = (key: string, from: number, to: number) => Array.from({ length: Math.max(0, to - from) }, (_, i) => `${key}#${from + i}`);

async function head(key: string): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(key);
  } catch (e) {
    if (!String((e as Error).message).includes('Row too big')) throw e;
    // Saved too big by an older version. It can never be read again, so drop it.
    await AsyncStorage.removeItem(key);
    return null;
  }
}
const count = (raw: string | null) => (raw?.startsWith(MARK) ? Number(raw.slice(MARK.length)) : 0);

export async function getBig(key: string): Promise<string | null> {
  const raw = await head(key);
  if (!raw?.startsWith(MARK)) return raw;
  const parts: string[] = [];
  for (const k of pieceKeys(key, 0, count(raw))) parts.push((await AsyncStorage.getItem(k)) ?? '');
  return parts.join('');
}

export async function setBig(key: string, value: string): Promise<void> {
  const before = count(await head(key));
  const n = value.length > PIECE ? Math.ceil(value.length / PIECE) : 0;
  if (n) {
    await AsyncStorage.multiSet([
      ...pieceKeys(key, 0, n).map((k, i): [string, string] => [k, value.slice(i * PIECE, (i + 1) * PIECE)]),
      [key, MARK + n],
    ]);
  } else await AsyncStorage.setItem(key, value);
  if (before > n) await AsyncStorage.multiRemove(pieceKeys(key, n, before));
}

export async function removeBig(key: string): Promise<void> {
  const n = count(await head(key));
  await AsyncStorage.multiRemove([key, ...pieceKeys(key, 0, n)]);
}

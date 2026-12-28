// Friend referrals: my own link, what I've earned, and the code a friend sent me.
// A code arrives by tapping brantvalejax://ref/CODE or by typing it in.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { call, sendPendingConsentRecord } from './study';

export type Referral = {
  code: string;
  link: string;
  perFriendCents: number;
  friends: number;
  waitingCents: number;
  readyCents: number;
  paidCents: number;
  canEnterCode: boolean;
};

const PENDING = 'bvjax:friendCode';

export const fetchReferral = () => call<Referral>('GET', '/referral');

export const codeFromLink = (url: string | null | undefined) => url?.match(/^brantvalejax:\/\/ref\/([A-Za-z0-9]{4,12})/)?.[1]?.toUpperCase() ?? null;
export const saveFriendCode = (code: string) => AsyncStorage.setItem(PENDING, code);
export const getFriendCode = () => AsyncStorage.getItem(PENDING);

export async function claimFriendCode(code: string): Promise<Referral> {
  await sendPendingConsentRecord().catch(() => {}); // the server needs our yes first
  const r = await call<Referral>('POST', '/referral/claim', { code });
  await AsyncStorage.removeItem(PENDING);
  return r;
}

// A code saved before the person said yes is sent once they have.
export async function claimSavedFriendCode(): Promise<void> {
  const code = await getFriendCode();
  if (code) await claimFriendCode(code);
}

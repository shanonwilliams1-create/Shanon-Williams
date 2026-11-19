import type { UsageEventType } from '../modules/usage-stats';

export type Participant = {
  id: string;
  name: string;
};

export type ConsentRecord = {
  granted: boolean;
  version: string;
  updatedAt: number; // epoch ms
};

export type BehavioralEvent = {
  id: string; // stable, used for dedup on the server
  participantId: string;
  type: UsageEventType;
  timestamp: number; // epoch ms, device clock
  packageName: string | null;
  className: string | null;
  collectedAt: number;
};

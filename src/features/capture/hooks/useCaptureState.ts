import { useState } from 'react';
import type { Theme, FollowUpOwner } from '../../../types';

export interface CaptureFollowUp {
  text: string;
  owner: FollowUpOwner;
}

export interface CaptureData {
  meetingDate: string; // yyyy-mm-dd
  mood: number | null;
  notes: string;
  personalContext: string;
  followUps: CaptureFollowUp[];
  themes: Theme[];
  winText: string;
}

function todayString(): string {
  return new Date().toISOString().split('T')[0];
}

const INITIAL_DATA: CaptureData = {
  meetingDate: todayString(),
  mood: null,
  notes: '',
  personalContext: '',
  followUps: [],
  themes: [],
  winText: '',
};

export function useCaptureState() {
  const [data, setData] = useState<CaptureData>(INITIAL_DATA);

  function updateData(partial: Partial<CaptureData>) {
    setData((d) => ({ ...d, ...partial }));
  }

  function reset() {
    setData(INITIAL_DATA);
  }

  return { data, updateData, reset };
}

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
  const [step, setStep] = useState(1);
  const [data, setData] = useState<CaptureData>(INITIAL_DATA);

  const totalSteps = 5;

  function next() {
    setStep((s) => Math.min(s + 1, totalSteps));
  }

  function back() {
    setStep((s) => Math.max(s - 1, 1));
  }

  function updateData(partial: Partial<CaptureData>) {
    setData((d) => ({ ...d, ...partial }));
  }

  function reset() {
    setStep(1);
    setData(INITIAL_DATA);
  }

  return { step, totalSteps, data, next, back, updateData, reset };
}

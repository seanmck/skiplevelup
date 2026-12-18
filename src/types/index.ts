export type Theme =
  | 'career-growth'
  | 'blockers'
  | 'wellbeing'
  | 'team-dynamics'
  | 'recognition'
  | 'development'
  | 'onboarding'
  | 'engagement'
  | 'cross-functional'
  | 'retention'
  | 'workload-capacity'
  | 'feedback-performance'
  | 'innovation-ideas'
  | 'manager-relationship'
  | 'role-clarity';

export const ALL_THEMES: Theme[] = [
  'career-growth',
  'blockers',
  'wellbeing',
  'team-dynamics',
  'recognition',
  'development',
  'onboarding',
  'engagement',
  'cross-functional',
  'retention',
  'workload-capacity',
  'feedback-performance',
  'innovation-ideas',
  'manager-relationship',
  'role-clarity',
];

export type FollowUpOwner = 'you' | 'them';

export type RewardType =
  | 'spot-bonus'
  | 'perf-rating'
  | 'equity-refresh'
  | 'promotion'
  | 'signing-bonus'
  | 'special-stock';

export type RelationshipType = 'direct' | 'skip-level' | 'dotted-line';

export type RetentionRisk = 'high' | 'medium' | 'low';

export type TalentCategory = 'top' | 'bottom' | 'special';

export type LevelEvent = 'hire' | 'promotion' | 'demotion' | 'lateral';

export interface LevelHistoryEntry {
  level: string;
  startDate: Date;
  endDate: Date | null;
  event: LevelEvent;
}

export type VelocityClassification = 'accelerating' | 'new-in-level' | 'approaching' | 'stalled' | 'plateaued';

export interface Person {
  id?: number;
  name: string;
  alias?: string;
  email?: string;
  role: string;
  team: string;
  level?: string;
  careerStage?: string;
  levelSince?: Date;
  since?: Date;
  photo?: string;
  managerId?: number;
  managerNote?: string;
  relationshipType?: RelationshipType;
  location?: string;
  family?: string;
  hobbies?: string;
  personalNotes?: string;
  priorities?: string[];
  lastMeeting?: Date | null;
  nextMeeting?: Date | null;
  retentionRisk?: RetentionRisk;
  promoTimeline?: string;
  departed?: boolean;
  departedDate?: Date;
  departedDestination?: string;
  departedNotes?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Note {
  id?: number;
  personId: number;
  date: Date;
  text: string;
}

export interface Mood {
  id?: number;
  personId: number;
  date: Date;
  score: number; // 1-5
}

export interface FollowUp {
  id?: number;
  personId: number;
  text: string;
  done: boolean;
  owner: FollowUpOwner;
  date: Date;
  cycle?: string;
}

export interface Win {
  id?: number;
  personId: number;
  text: string;
  date: Date;
}

export interface Reward {
  id?: number;
  personId: number;
  type: RewardType;
  date: Date;
  value?: number;
  note?: string;
}

export interface Review {
  id?: number;
  personId: number;
  date: Date;
  rating?: string;
  strengths?: string;
  devAreas?: string;
  goals?: string;
}

export interface ThemeCoverage {
  id?: number;
  personId: number;
  theme: Theme;
  date: Date;
}

export interface Tag {
  id?: number;
  personId: number;
  value: string;
}

export type RubricRating = 'solid' | 'exceeding';

export interface PromoRubricAssessment {
  id?: number;
  personId: number;
  cycle: string;
  approved?: boolean;
  promoRewardId?: number;
  strategic?: RubricRating;
  customer?: RubricRating;
  outcomes?: RubricRating;
  agency?: RubricRating;
  strategicText?: string;
  customerText?: string;
  outcomesText?: string;
  agencyText?: string;
  note?: string;
  updatedAt: Date;
}

export interface TalentDiscussion {
  id?: number;
  personId: number;
  date: Date;
  cycle?: string;
  retentionRisk?: RetentionRisk;
  talentCategory?: TalentCategory;
  promoTimeline?: string;
  goodJob?: string;
  connected?: string;
  strengths?: string;
  developmentOpportunities?: string;
  circlesOfImpact?: string;
  processOfLanding?: string;
}

export interface PlaygroundScenario {
  id?: number;
  name: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface PlaygroundNode {
  id?: number;
  scenarioId: number;
  sourcePersonId: number | null;
  parentNodeId: number | null;
  label: string;
  role: string;
  charter: string;
  sortOrder: number;
  /** Level for a planned hire (e.g. "L61"). Roster-linked nodes use their person's level. */
  level?: string;
}

import Dexie, { type Table } from 'dexie';
import type {
  Person,
  Note,
  Mood,
  FollowUp,
  Win,
  Reward,
  Review,
  ThemeCoverage,
  TalentDiscussion,
  Tag,
  PromoRubricAssessment,
  PlaygroundScenario,
  PlaygroundNode,
} from '../types';

export class SkipLevelDB extends Dexie {
  people!: Table<Person, number>;
  notes!: Table<Note, number>;
  moods!: Table<Mood, number>;
  followUps!: Table<FollowUp, number>;
  wins!: Table<Win, number>;
  rewards!: Table<Reward, number>;
  reviews!: Table<Review, number>;
  themeCoverage!: Table<ThemeCoverage, number>;
  talentDiscussions!: Table<TalentDiscussion, number>;
  tags!: Table<Tag, number>;
  promoRubricAssessments!: Table<PromoRubricAssessment, number>;
  playgroundScenarios!: Table<PlaygroundScenario, number>;
  playgroundNodes!: Table<PlaygroundNode, number>;

  constructor() {
    super('SkipLevelUpDB');
    this.version(1).stores({
      people: '++id, name, team, managerId',
      notes: '++id, personId, date',
      moods: '++id, personId, date',
      followUps: '++id, personId, done, date',
      wins: '++id, personId, date',
      rewards: '++id, personId, date',
      reviews: '++id, personId, date',
      themeCoverage: '++id, personId, theme, date',
    });
    this.version(2).stores({
      talentDiscussions: '++id, personId, date',
    });
    this.version(3).stores({
      talentDiscussions: '++id, personId, date, cycle',
      followUps: '++id, personId, done, date, cycle',
    });
    this.version(4).stores({
      people: '++id, name, team, managerId, alias',
    });
    this.version(5).stores({
      tags: '++id, personId, value',
    });
    this.version(6).stores({
      promoRubricAssessments: '++id, personId, cycle, &[personId+cycle]',
    });
    this.version(7).stores({
      playgroundScenarios: '++id, name',
      playgroundNodes: '++id, scenarioId, sourcePersonId, parentNodeId',
    });
  }
}

export const db = new SkipLevelDB();

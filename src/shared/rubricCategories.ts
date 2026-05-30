export interface RubricCategory {
  id: 'strategic' | 'customer' | 'outcomes' | 'agency';
  name: string;
  short: string;
  solid: string;
  exceeding: string;
}

export const RUBRIC_CATEGORIES: RubricCategory[] = [
  {
    id: 'strategic',
    name: 'Strategic Thinking & Decision-Making',
    short: 'Strategic',
    solid:
      'Makes sound decisions within their scope using available data. Connects their work to team and org goals. Considers tradeoffs and communicates reasoning clearly.',
    exceeding:
      'Proactively identifies strategic opportunities and risks beyond their immediate scope. Frames problems in ways that shift how the team or org thinks. Decisions hold up under ambiguity and time pressure.',
  },
  {
    id: 'customer',
    name: 'Customer Understanding & Insight',
    short: 'Customer',
    solid:
      'Understands who their customers are and how they use the product. Incorporates customer context into their work. Seeks out existing research and data before making product decisions.',
    exceeding:
      'Generates novel customer insights that change team direction. Builds direct relationships with customers or deeply engages with their workflows. Anticipates customer needs before they surface as requests.',
  },
  {
    id: 'outcomes',
    name: 'Landing Over Launching / Outcome Rigor',
    short: 'Outcomes',
    solid:
      'Delivers on commitments reliably and measures results. Defines success criteria upfront. Follows through on launched work to verify it achieved its goals.',
    exceeding:
      'Consistently delivers outsized outcomes relative to scope and level. Redefines what "done" means to include lasting impact. Builds systems and habits that make rigorous outcome-tracking the default for the team.',
  },
  {
    id: 'agency',
    name: 'Agency & Influence',
    short: 'Agency',
    solid:
      'Takes ownership of their work without waiting to be told. Communicates proactively with stakeholders. Navigates disagreements constructively and follows through on decisions.',
    exceeding:
      'Drives outcomes across teams and functions without formal authority. Changes minds through evidence and trust, not title. Creates clarity and momentum in ambiguous or stalled situations.',
  },
];

export const CATEGORY_IDS = RUBRIC_CATEGORIES.map((c) => c.id);

export type RubricCategoryId = RubricCategory['id'];

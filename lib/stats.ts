/** What the Statistics page shows. A visitor counts once a day. */
export type Counted = { name: string; n: number; also?: string };
export type Stats = {
  days: number;
  /** The first day anything was counted, or empty. */
  since: string;
  visitors: number; views: number; downloads: number; requests: number; phones: number;
  /** The same number of days before this period, once there was counting all that time. */
  before: null | { visitors: number; views: number; downloads: number; requests: number };
  /** Oldest first, without gaps. `from` is the first day of the bar. */
  line: { from: string; to: string; n: number }[];
  countries: Counted[]; regions: Counted[]; cities: Counted[]; sources: Counted[]; files: Counted[];
};
export const ranges = [[30, '30 days'], [90, '3 months'], [365, 'A year']] as const;

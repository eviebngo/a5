export type TopicKind = 'person' | 'movie' | 'genre';

/** What the player chose to be quizzed on. */
export interface Topic {
  kind: TopicKind;
  /** TMDB id for person/movie; "genreId-decade" (e.g. "27-1990") for genre topics. */
  id: string;
  label: string;
  image?: string | null;
  backdrop?: string | null;
}

/** One acceptable answer to a prompt. */
export interface Candidate {
  id: number;
  kind: 'movie' | 'person';
  name: string;
  /** Extra names we accept (original title, title without subtitle…). */
  aliases?: string[];
  /** Year for movies, character/job for people. */
  detail?: string;
  image?: string | null;
  /** 0 = the most obvious answer, 1 = the deepest cut. */
  rarity: number;
  /** TMDB rating count, when known (used to keep junk out of suggestions). */
  votes?: number;
}

export interface PromptReveal {
  obvious: Candidate[];
  deep: Candidate[];
}

/** A finished prompt, as stored in IndexedDB. */
export interface PromptResult {
  text: string;
  answerKind: 'movie' | 'person';
  guess: string | null;
  match: Candidate | null;
  points: number;
  reveal: PromptReveal;
  validCount: number | null;
  secondsUsed: number;
  /** Popularity rank of the answer among all valid answers (1 = most common). */
  rank?: number | null;
  rankOf?: number | null;
  /** Which round (1, 2, 3…) this prompt was in. */
  round?: number;
}

export interface GameRecord {
  id: string;
  topic: Topic;
  daily: boolean;
  dayKey: string;
  playedAt: number;
  results: PromptResult[];
  total: number;
  rounds?: number;
}

export interface Settings {
  /** Optional first name for the greeting on Home. */
  name: string;
  /** Seconds per prompt; 0 means untimed. */
  timerSeconds: number;
  reducedMotion: boolean;
  highContrast: boolean;
  largeText: boolean;
  /** Spoken (screen reader) countdown announcements. */
  announceTimer: boolean;
}

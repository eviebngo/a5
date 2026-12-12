import { dayKey } from './history.service';

/** A curated topic. People and movies are looked up by name at play time so IDs never go stale. */
export interface CuratedTopic {
  kind: 'person' | 'movie' | 'genre';
  /** Search query for people/movies; "genreId-decade" for genres. */
  query: string;
  label: string;
  blurb: string;
}

export const SHELVES: { id: string; title: string; tab: 'actors' | 'directors' | 'movies' | 'genres'; topics: CuratedTopic[] }[] = [
  {
    id: 'actors',
    title: 'Actors',
    tab: 'actors',
    topics: [
      { kind: 'person', query: 'Tom Hanks', label: 'Tom Hanks', blurb: 'Big, Cast Away, Toy Story' },
      { kind: 'person', query: 'Meryl Streep', label: 'Meryl Streep', blurb: 'Doubt, The Devil Wears Prada' },
      { kind: 'person', query: 'Keanu Reeves', label: 'Keanu Reeves', blurb: 'Speed, The Matrix, John Wick' },
      { kind: 'person', query: 'Zendaya', label: 'Zendaya', blurb: 'Dune, Challengers' },
      { kind: 'person', query: 'Pedro Pascal', label: 'Pedro Pascal', blurb: 'Gladiator II, Materialists' },
      { kind: 'person', query: 'Nicolas Cage', label: 'Nicolas Cage', blurb: 'Face/Off, Pig, Longlegs' },
      { kind: 'person', query: 'Michelle Yeoh', label: 'Michelle Yeoh', blurb: 'Crouching Tiger, Wicked' },
      { kind: 'person', query: 'Denzel Washington', label: 'Denzel Washington', blurb: 'Glory, Training Day, Fences' },
    ],
  },
  {
    id: 'directors',
    title: 'Directors',
    tab: 'directors',
    topics: [
      { kind: 'person', query: 'Christopher Nolan', label: 'Christopher Nolan', blurb: 'Memento to Oppenheimer' },
      { kind: 'person', query: 'Greta Gerwig', label: 'Greta Gerwig', blurb: 'Lady Bird, Little Women, Barbie' },
      { kind: 'person', query: 'Steven Spielberg', label: 'Steven Spielberg', blurb: 'Jaws, E.T., Lincoln' },
      { kind: 'person', query: 'Hayao Miyazaki', label: 'Hayao Miyazaki', blurb: 'Totoro, The Boy and the Heron' },
      { kind: 'person', query: 'Bong Joon-ho', label: 'Bong Joon-ho', blurb: 'Memories of Murder, Parasite' },
      { kind: 'person', query: 'Jordan Peele', label: 'Jordan Peele', blurb: 'Get Out, Us, Nope' },
    ],
  },
  {
    id: 'movies',
    title: 'Cast lists',
    tab: 'movies',
    topics: [
      { kind: 'movie', query: 'Titanic', label: 'Titanic', blurb: '1997' },
      { kind: 'movie', query: 'The Lord of the Rings: The Fellowship of the Ring', label: 'The Fellowship of the Ring', blurb: '2001' },
      { kind: 'movie', query: 'Pulp Fiction', label: 'Pulp Fiction', blurb: '1994' },
      { kind: 'movie', query: 'Everything Everywhere All at Once', label: 'Everything Everywhere All at Once', blurb: '2022' },
      { kind: 'movie', query: 'Mean Girls', label: 'Mean Girls', blurb: '2004' },
      { kind: 'movie', query: 'Spirited Away', label: 'Spirited Away', blurb: '2001' },
    ],
  },
  {
    id: 'genres',
    title: 'Genre + decade',
    tab: 'genres',
    topics: [
      { kind: 'genre', query: '27-1990', label: '90s Horror', blurb: 'Horror · 1990–1999' },
      { kind: 'genre', query: '878-1980', label: '80s Sci-Fi', blurb: 'Science fiction · 1980–1989' },
      { kind: 'genre', query: '10749-2000', label: '2000s Romance', blurb: 'Romance · 2000–2009' },
      { kind: 'genre', query: '80-1970', label: '70s Crime', blurb: 'Crime · 1970–1979' },
      { kind: 'genre', query: '16-2010', label: '2010s Animation', blurb: 'Animation · 2010–2019' },
      { kind: 'genre', query: '35-2000', label: '2000s Comedy', blurb: 'Comedy · 2000–2009' },
    ],
  },
];

/** Router query params that start a game for a curated topic. */
export function topicParams(t: CuratedTopic, daily = false): Record<string, string> {
  const base: Record<string, string> = t.kind === 'genre' ? { kind: 'genre', id: t.query } : { kind: t.kind, q: t.query };
  if (daily) base['daily'] = 'true';
  return base;
}

export const ALL_TOPICS = SHELVES.flatMap((s) => s.topics);

/** Everyone gets the same featured topic each day, rotating through the curated list. */
export function featureFor(date = new Date()): CuratedTopic {
  return featuresFrom(date, 1)[0];
}

/** Today's feature followed by the next few days' picks (used for the home carousel). */
export function featuresFrom(date = new Date(), count = 4): CuratedTopic[] {
  const out: CuratedTopic[] = [];
  for (let i = 0; out.length < count && i < 30; i++) {
    const t = pickFor(new Date(date.getFullYear(), date.getMonth(), date.getDate() + i));
    if (!out.includes(t)) out.push(t);
  }
  return out;
}

function pickFor(date: Date): CuratedTopic {
  const key = dayKey(date);
  let h = 0;
  for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return ALL_TOPICS[h % ALL_TOPICS.length];
}

export const GENRE_OPTIONS = [
  { id: 28, name: 'Action' },
  { id: 16, name: 'Animation' },
  { id: 35, name: 'Comedy' },
  { id: 80, name: 'Crime' },
  { id: 18, name: 'Drama' },
  { id: 14, name: 'Fantasy' },
  { id: 27, name: 'Horror' },
  { id: 10402, name: 'Music' },
  { id: 9648, name: 'Mystery' },
  { id: 10749, name: 'Romance' },
  { id: 878, name: 'Sci-Fi' },
  { id: 53, name: 'Thriller' },
  { id: 37, name: 'Western' },
];

export const DECADES = [1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020];

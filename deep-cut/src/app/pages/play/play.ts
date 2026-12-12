import { Component, DestroyRef, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AnswerCard } from '../../components/answer-card/answer-card';
import { TimerBar } from '../../components/timer-bar/timer-bar';
import { Icon } from '../../components/icon/icon';
import { PosterCard } from '../../components/poster-card/poster-card';
import { ArtService } from '../../core/art.service';
import { ALL_TOPICS, CuratedTopic } from '../../core/topics';
import { GameService, GameSession, LivePrompt, TopicError } from '../../core/game.service';
import { HistoryService, dayKey } from '../../core/history.service';
import { normalize, pointsFor, rarityLabel } from '../../core/match';
import { Candidate, PromptResult, Topic } from '../../core/models';
import { SettingsService } from '../../core/settings.service';
import { TmdbService } from '../../core/tmdb.service';

type Phase = 'loading' | 'error' | 'intro' | 'prompt' | 'feedback' | 'round' | 'next-round' | 'saving';

interface Suggestion {
  id: number;
  name: string;
  detail: string;
  image: string | null;
}

const ROUND_SIZE = 3;

@Component({
  selector: 'app-play',
  imports: [FormsModule, RouterLink, AnswerCard, TimerBar, Icon, PosterCard],
  templateUrl: './play.html',
  styleUrl: './play.scss',
})
export class Play {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private game = inject(GameService);
  private history = inject(HistoryService);
  private tmdb = inject(TmdbService);
  private artSvc = inject(ArtService);

  protected readonly settings = inject(SettingsService).settings;
  protected readonly phase = signal<Phase>('loading');
  protected readonly error = signal('');
  protected readonly topic = signal<Topic | null>(null);
  /** Questions for the current round. */
  protected readonly prompts = signal<LivePrompt[]>([]);
  protected readonly index = signal(0);
  protected readonly round = signal(1);
  /** Every answered question in the game, across rounds. */
  protected readonly results = signal<PromptResult[]>([]);
  protected readonly remaining = signal(0);
  protected readonly checking = signal(false);
  protected readonly misses = signal<string[]>([]);
  protected readonly hint = signal('');
  protected readonly exhausted = signal(false);
  /** Text for the screen-reader live region. */
  protected readonly announcement = signal('');

  // Autocomplete
  protected readonly suggestions = signal<Suggestion[]>([]);
  protected readonly activeSuggestion = signal(-1);
  private suggestTimer: ReturnType<typeof setTimeout> | null = null;
  private suggestSeq = 0;

  protected guess = '';
  private pickedId: number | undefined;
  private daily = false;
  private session: GameSession | null = null;
  private gameId = '';
  private used = new Set<string>();
  private pending: Promise<unknown>[] = [];
  private timer: ReturnType<typeof setInterval> | null = null;
  private startedAt = 0;

  protected readonly current = computed(() => this.prompts()[this.index()]);
  protected readonly last = computed(() => this.results()[this.results().length - 1]);
  protected readonly isLastInRound = computed(() => this.index() >= this.prompts().length - 1);
  protected readonly total = computed(() => this.results().reduce((s, r) => s + r.points, 0));
  protected readonly roundResults = computed(() => this.results().filter((r) => r.round === this.round()));
  protected readonly roundTotal = computed(() => this.roundResults().reduce((s, r) => s + r.points, 0));
  protected readonly timed = computed(() => this.settings().timerSeconds > 0);

  /** A few other curated topics of the same kind, for the "More like this" row. */
  protected readonly related = computed<CuratedTopic[]>(() => {
    const t = this.topic();
    if (!t) return [];
    return ALL_TOPICS.filter((c) => c.kind === t.kind && (t.kind === 'genre' ? c.query !== t.id : c.query.toLowerCase() !== t.label.toLowerCase())).slice(0, 6);
  });

  protected readonly description = computed(() => {
    const t = this.topic();
    if (!t) return '';
    const what =
      t.kind === 'person'
        ? `${t.label}'s movies and the people they've worked with`
        : t.kind === 'movie'
          ? `the cast and crew of ${t.label}`
          : `${t.label.toLowerCase()} movies, actors and directors`;
    return `Rounds of ${ROUND_SIZE} questions about ${what}. Any correct answer counts, but the less obvious it is, the more it's worth. Keep playing as many rounds as you like.`;
  });

  private answerInput = viewChild<ElementRef<HTMLInputElement>>('answerInput');
  private feedbackHeading = viewChild<ElementRef<HTMLElement>>('feedbackHeading');
  private roundHeading = viewChild<ElementRef<HTMLElement>>('roundHeading');
  private introButton = viewChild<ElementRef<HTMLElement>>('introButton');

  constructor() {
    this.route.queryParamMap
      .pipe(takeUntilDestroyed())
      .subscribe((p) => this.load(p.get('kind'), p.get('id'), p.get('q'), p.get('daily') === 'true'));
    inject(DestroyRef).onDestroy(() => {
      this.stopTimer();
      if (this.suggestTimer) clearTimeout(this.suggestTimer);
    });
  }

  private focus(el: () => ElementRef<HTMLElement> | undefined) {
    setTimeout(() => el()?.nativeElement.focus(), 0);
  }

  // ───────────── Loading ─────────────

  private async load(kind: string | null, id: string | null, q: string | null, daily: boolean) {
    this.stopTimer();
    this.phase.set('loading');
    this.results.set([]);
    this.index.set(0);
    this.round.set(1);
    this.used.clear();
    this.pending = [];
    this.daily = daily;
    this.gameId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    try {
      if (kind !== 'person' && kind !== 'movie' && kind !== 'genre') throw new TopicError('Pick a topic from the home page to start a game.');
      let topic: Topic;
      if (id) topic = { kind, id, label: '' };
      else if (q && kind !== 'genre') topic = await this.game.resolve(kind, q);
      else throw new TopicError('Pick a topic from the home page to start a game.');

      this.session = await this.game.start(topic);
      const first = await this.session.nextRound(ROUND_SIZE);
      if (!first.length) throw new TopicError("Couldn't make questions for that topic. Try another one!");
      this.topic.set(this.session.topic);
      this.prompts.set(first);
      this.exhausted.set(this.session.exhausted);
      this.phase.set('intro');
      this.announcement.set(`${this.session.topic.label} is ready.`);
      this.artSvc.load(ALL_TOPICS.filter((c) => c.kind === this.session!.topic.kind));
      this.focus(this.introButton);
    } catch (e) {
      this.error.set(e instanceof TopicError ? e.message : "Couldn't reach TMDB. Check your connection and API key, then try again.");
      this.phase.set('error');
      console.error(e);
    }
  }

  protected start() {
    this.beginPrompt();
  }

  // ───────────── A question ─────────────

  private beginPrompt() {
    this.guess = '';
    this.pickedId = undefined;
    this.closeSuggestions();
    this.misses.set([]);
    this.hint.set('');
    this.phase.set('prompt');
    this.startedAt = Date.now();
    const secs = this.settings().timerSeconds;
    this.remaining.set(secs);
    this.announcement.set(`Round ${this.round()}, question ${this.index() + 1} of ${this.prompts().length}. ${this.current().text}${secs ? ` You have ${secs} seconds.` : ''}`);
    if (secs) this.timer = setInterval(() => this.tick(), 1000);
    this.focus(this.answerInput);
  }

  private tick() {
    const left = this.remaining() - 1;
    this.remaining.set(left);
    if (this.settings().announceTimer && (left === 10 || left === 5)) this.announcement.set(`${left} seconds left.`);
    if (left <= 0) this.finishPrompt(null, null);
  }

  private stopTimer() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  protected async submit() {
    const g = this.guess.trim();
    if (!g || this.checking() || this.phase() !== 'prompt') return;
    this.closeSuggestions();
    this.checking.set(true);
    try {
      const match = await this.current().check(g, this.pickedId);
      if (this.phase() !== 'prompt') return; // time ran out while checking
      if (match && this.used.has(`${match.kind}:${match.id}`)) {
        this.reject(`You already used ${match.name} this game. Try a different answer.`, g);
      } else if (match) {
        this.finishPrompt(g, match);
      } else {
        this.reject(`“${g}” doesn't fit. Try another.`, g);
      }
    } catch {
      this.hint.set("Couldn't check that answer. Try again.");
    } finally {
      this.checking.set(false);
    }
  }

  private reject(msg: string, g: string) {
    this.misses.update((m) => [...m, g]);
    this.hint.set(msg);
    this.announcement.set(msg);
    this.guess = '';
    this.pickedId = undefined;
    this.focus(this.answerInput);
  }

  protected skip() {
    if (this.phase() === 'prompt') this.finishPrompt(null, null);
  }

  private finishPrompt(guess: string | null, match: Candidate | null) {
    this.stopTimer();
    this.closeSuggestions();
    const p = this.current();
    const points = match ? pointsFor(match.rarity) : 0;
    if (match) this.used.add(`${match.kind}:${match.id}`);
    const index = this.results().length;
    this.results.update((r) => [
      ...r,
      {
        text: p.text,
        answerKind: p.answerKind,
        guess,
        match,
        points,
        reveal: { obvious: [], deep: [] },
        validCount: p.validCount,
        secondsUsed: Math.round((Date.now() - this.startedAt) / 1000),
        rank: null,
        rankOf: null,
        round: this.round(),
      },
    ]);
    this.phase.set('feedback');

    // Rank and the answer reveal load in the background. Reveals only appear on the results screen.
    const update = (patch: Partial<PromptResult>) => this.results.update((rs) => rs.map((r, i) => (i === index ? { ...r, ...patch } : r)));
    if (match) {
      this.pending.push(
        p
          .rank(match)
          .then((rk) => rk && update({ rank: rk.rank, rankOf: rk.of }))
          .catch(() => {}),
      );
    }
    this.pending.push(
      p
        .reveal()
        .then((reveal) => update({ reveal }))
        .catch(() => {}),
    );

    this.announcement.set(
      match
        ? `Correct: ${match.name}. ${rarityLabel(match.rarity)}, ${points} points.`
        : guess === null && this.timed() && this.remaining() <= 0
          ? "Time's up. No points."
          : 'Skipped. No points.',
    );
    this.focus(this.feedbackHeading);
  }

  /** Did autocorrect change what the player typed? */
  protected corrected(r: PromptResult): boolean {
    return !!r.match && !!r.guess && normalize(r.guess) !== normalize(r.match.name);
  }

  // ───────────── Rounds ─────────────

  protected async next() {
    if (!this.isLastInRound()) {
      this.index.update((i) => i + 1);
      this.beginPrompt();
      return;
    }
    // End of a round: show the summary and save progress so nothing is lost if they leave.
    this.phase.set('round');
    this.announcement.set(`Round ${this.round()} complete. ${this.roundTotal()} points this round, ${this.total()} total.`);
    this.focus(this.roundHeading);
    await this.save();
  }

  protected async keepPlaying() {
    if (!this.session) return;
    this.phase.set('next-round');
    const nextPrompts = await this.session.nextRound(ROUND_SIZE);
    this.exhausted.set(this.session.exhausted);
    if (!nextPrompts.length) {
      this.exhausted.set(true);
      this.phase.set('round');
      this.focus(this.roundHeading);
      return;
    }
    this.round.update((r) => r + 1);
    this.prompts.set(nextPrompts);
    this.index.set(0);
    this.beginPrompt();
  }

  protected async finish() {
    this.phase.set('saving');
    await Promise.allSettled(this.pending);
    await this.save();
    this.router.navigate(['/results', this.gameId]);
  }

  private async save() {
    await this.history.save({
      id: this.gameId,
      topic: this.topic()!,
      daily: this.daily,
      dayKey: dayKey(),
      playedAt: Date.now(),
      results: this.results(),
      total: this.total(),
      rounds: this.round(),
    });
  }

  // ───────────── Autocomplete (ARIA combobox) ─────────────

  protected onType(value: string) {
    this.pickedId = undefined;
    this.activeSuggestion.set(-1);
    if (this.suggestTimer) clearTimeout(this.suggestTimer);
    const q = value.trim();
    if (q.length < 2) {
      this.closeSuggestions();
      return;
    }
    const kind = this.current().answerKind;
    const seq = ++this.suggestSeq;
    this.suggestTimer = setTimeout(async () => {
      try {
        const list: Suggestion[] =
          kind === 'movie'
            ? (await this.tmdb.searchMovie(q)).results
                .filter((m) => m.vote_count > 5)
                .slice(0, 6)
                .map((m) => ({ id: m.id, name: m.title, detail: m.release_date?.slice(0, 4) || '', image: TmdbService.img(m.poster_path, 'w92') }))
            : (await this.tmdb.searchPerson(q)).results.slice(0, 6).map((p) => ({
                id: p.id,
                name: p.name,
                detail: (p.known_for ?? []).map((k) => k.title).filter(Boolean).slice(0, 2).join(', ') || (p.known_for_department ?? ''),
                image: TmdbService.img(p.profile_path, 'w92'),
              }));
        // Ignore stale responses, and don't reopen once the question is over.
        if (seq === this.suggestSeq && this.phase() === 'prompt') this.suggestions.set(list);
      } catch {
        /* suggestions are optional */
      }
    }, 220);
  }

  protected onKeydown(e: KeyboardEvent) {
    const list = this.suggestions();
    if (!list.length) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      this.activeSuggestion.update((i) => (i + 1) % list.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      this.activeSuggestion.update((i) => (i <= 0 ? list.length - 1 : i - 1));
    } else if (e.key === 'Enter' && this.activeSuggestion() >= 0) {
      e.preventDefault();
      this.pick(list[this.activeSuggestion()]);
    } else if (e.key === 'Escape') {
      this.closeSuggestions();
    }
  }

  protected pick(s: Suggestion) {
    this.guess = s.name;
    this.pickedId = s.id;
    this.closeSuggestions();
    this.submit();
  }

  protected closeSuggestions() {
    this.suggestSeq++;
    this.suggestions.set([]);
    this.activeSuggestion.set(-1);
  }

  protected onBlur() {
    // Let a click on a suggestion register before the list disappears.
    setTimeout(() => this.closeSuggestions(), 150);
  }

  protected readonly rarityLabel = rarityLabel;
}

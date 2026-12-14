import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { finalize, forkJoin } from 'rxjs';
import { AuthService } from '../../auth/auth.service';
import { BooksService, type LibraryBook } from '../../books/books.service';
import {
  RegisterReadingPanel,
  type ReadingSavedEvent,
} from '../../reading/register-reading-panel/register-reading-panel';
import { ReadingService, type ReadingStats } from '../../reading/reading.service';

type StampState = 'read' | 'today-empty' | 'past-empty' | 'future';

interface StampDay {
  date: Date;
  day: number;
  state: StampState;
  ariaLabel: string;
  rotation: number;
}

interface WeekData {
  weekLabel: string;
  days: StampDay[];
}

@Component({
  selector: 'app-inicio',
  imports: [RegisterReadingPanel, RouterLink],
  templateUrl: './inicio.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InicioPage {
  private readonly auth = inject(AuthService);
  private readonly booksApi = inject(BooksService);
  private readonly readingApi = inject(ReadingService);

  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly readingBooks = signal<LibraryBook[]>([]);
  protected readonly stats = signal<ReadingStats | null>(null);
  protected readonly selectedBookId = signal<string | null>(null);
  protected readonly failedCovers = signal<ReadonlySet<string>>(new Set());
  protected readonly hasPartner = signal(false);
  protected readonly sharedDays = signal(0);

  protected readonly panelOpen = signal(false);
  protected readonly panelTriggerEl = signal<HTMLElement | null>(null);
  protected readonly successNotice = signal<string | null>(null);
  protected readonly firstDayCelebration = signal(false);
  protected readonly readingRegistered = signal<{ dateKey: string; totalDays: number } | null>(null);

  protected readonly greetingTitle = computed(() => {
    const rawName = this.auth.user()?.name.trim();
    if (!rawName) return 'Hola, lector.';
    const firstName = rawName.split(/\s+/)[0];
    return `Hola, ${firstName}.`;
  });

  protected readonly currentBook = computed(() => {
    const list = this.readingBooks();
    if (list.length === 0) return null;
    const selectedId = this.selectedBookId();
    return list.find((b) => b.id === selectedId) ?? list[0];
  });

  protected readonly showContent = computed(() => !this.loading() && this.stats() !== null);

  protected readonly readingDaysCount = computed(() => this.stats()?.readingDays ?? 0);

  protected readonly todayLabel = computed(() => {
    const now = new Date();
    const formatter = new Intl.DateTimeFormat('es-CO', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      timeZone: 'America/Bogota',
    });
    const formatted = formatter.format(now);
    return formatted.charAt(0).toUpperCase() + formatted.slice(1);
  });

  protected readonly readingCardWeeks = computed((): WeekData[] => {
    const statsData = this.stats();
    if (!statsData) return [];
    
    const readingDates = new Set(Object.values(statsData.currentPositionByBook).filter((d): d is string => !!d));
    const now = new Date();
    const bogotaNow = new Date(now.toLocaleString('en-US', { timeZone: 'America/Bogota' }));
    const todayYmd = this.toYmd(bogotaNow);

    const weeks: WeekData[] = [];

    const weekdayFormatter = new Intl.DateTimeFormat('es-CO', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      timeZone: 'America/Bogota',
    });

    const monthYearFormatter = new Intl.DateTimeFormat('es-CO', {
      month: 'long',
      year: 'numeric',
      timeZone: 'America/Bogota',
    });

    for (let weekOffset = 0; weekOffset < 2; weekOffset++) {
      const weekStart = new Date(bogotaNow);
      weekStart.setDate(bogotaNow.getDate() - bogotaNow.getDay() + 1 - weekOffset * 7);
      if (weekStart.getDay() === 0) weekStart.setDate(weekStart.getDate() - 6);

      const days: StampDay[] = [];
      for (let i = 0; i < 7; i++) {
        const dayDate = new Date(weekStart);
        dayDate.setDate(weekStart.getDate() + i);
        const ymd = this.toYmd(dayDate);
        const dayNum = dayDate.getDate();

        let state: StampState;
        let ariaLabel = '';
        let rotation = 0;

        if (ymd > todayYmd) {
          state = 'future';
          ariaLabel = `Día ${dayNum}, futuro`;
        } else if (ymd === todayYmd) {
          if (readingDates.has(ymd)) {
            state = 'read';
            rotation = this.getStableRotation(dayNum);
            ariaLabel = `Hoy, día ${dayNum}, lectura registrada`;
          } else {
            state = 'today-empty';
            ariaLabel = `Hoy, día ${dayNum}, sin registro todavía`;
          }
        } else {
          if (readingDates.has(ymd)) {
            state = 'read';
            rotation = this.getStableRotation(dayNum);
            const formatted = weekdayFormatter.format(dayDate);
            ariaLabel = `${formatted.charAt(0).toUpperCase() + formatted.slice(1)}, lectura registrada`;
          } else {
            state = 'past-empty';
            const formatted = weekdayFormatter.format(dayDate);
            ariaLabel = `${formatted.charAt(0).toUpperCase() + formatted.slice(1)}, sin registro`;
          }
        }

        days.push({ date: dayDate, day: dayNum, state, ariaLabel, rotation });
      }

      const monthYear = monthYearFormatter.format(weekStart);
      const weekLabel = monthYear.charAt(0).toUpperCase() + monthYear.slice(1);
      weeks.push({ weekLabel, days });
    }

    return weeks;
  });

  protected readonly currentPageForBook = computed(() => {
    const book = this.currentBook();
    const statsData = this.stats();
    if (!book || !statsData) return null;
    return statsData.currentPositionByBook[book.id] ?? null;
  });

  constructor() {
    this.loadData();
  }

  protected loadData(): void {
    this.loading.set(true);
    this.loadError.set(null);

    forkJoin({
      books: this.booksApi.list({ status: 'leyendo' }),
      stats: this.readingApi.getStats(),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ books, stats }) => {
          this.readingBooks.set(books);
          this.stats.set(stats);
          if (books.length > 0 && !books.some((b) => b.id === this.selectedBookId())) {
            this.selectedBookId.set(books[0].id);
          }
          this.hasPartner.set(false);
          this.sharedDays.set(0);
        },
        error: () => {
          this.loadError.set('No pudimos cargar tu espacio de lectura. Inténtalo de nuevo.');
        },
      });
  }

  protected selectBook(bookId: string): void {
    this.selectedBookId.set(bookId);
  }

  protected openPanel(event: Event): void {
    this.panelTriggerEl.set(event.currentTarget as HTMLElement);
    this.successNotice.set(null);
    this.firstDayCelebration.set(false);
    this.readingRegistered.set(null);
    this.panelOpen.set(true);
  }

  protected onPanelClosed(): void {
    this.panelOpen.set(false);
    this.readingRegistered.set(null);
  }

  protected onReadingSaved(event: ReadingSavedEvent): void {
    const previousDays = this.stats()?.readingDays ?? 0;
    this.panelOpen.set(false);
    this.readingRegistered.set({ dateKey: event.dateKey, totalDays: previousDays + 1 });

    this.readingApi.getStats().subscribe({
      next: (nextStats) => {
        this.stats.set(nextStats);
        if (previousDays === 0 && nextStats.readingDays >= 1) {
          this.firstDayCelebration.set(true);
        }
      },
    });
  }

  protected onBackToInicio(): void {
    this.readingRegistered.set(null);
    this.successNotice.set('Lectura registrada. Tu tarjeta suma un día más.');
  }

  protected hasCover(book: LibraryBook): boolean {
    return Boolean(book.coverUrl) && !this.failedCovers().has(book.id);
  }

  protected markCoverFailed(bookId: string): void {
    const next = new Set(this.failedCovers());
    next.add(bookId);
    this.failedCovers.set(next);
  }

  protected coverInitials(title: string): string {
    const words = title.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) return 'L';
    if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
    return `${words[0].charAt(0)}${words[1].charAt(0)}`.toUpperCase();
  }

  protected coverColor(title: string): string {
    return '#2F4A3A';
  }

  protected coverSpineColor(): string {
    return '#243B2E';
  }

  protected coverAccentColor(): string {
    return '#E8B06A';
  }

  protected coverTextColor(): string {
    return '#FFF8F1';
  }

  protected coverSecondaryTextColor(): string {
    return '#F4E9D6';
  }

  private toYmd(date: Date): string {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  private getStableRotation(day: number): number {
    const rotations = [-4, -2, 1, 3, -3, 2, -1, 4, -5, 5, -2, 1, 3, -4, 2];
    return rotations[day % rotations.length];
  }

  protected getStampClass(state: StampState): string {
    const base = 'stamp-cell flex h-12 w-12 items-center justify-center text-[15px] font-semibold rounded-full transition-transform duration-150 motion-reduce:transition-none';
    switch (state) {
      case 'read':
        return `${base} stamp-read text-ink`;
      case 'today-empty':
        return `${base} border-2 border-dashed border-primary-text text-primary-text`;
      case 'past-empty':
        return `${base} text-muted`;
      case 'future':
        return `${base} text-faint`;
      default:
        return base;
    }
  }

  protected getMonthAbbr(dateKey: string): string {
    const months = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];
    const month = parseInt(dateKey.split('-')[1], 10) - 1;
    return months[month] ?? '';
  }

  protected getDateLabel(dateKey: string): string {
    const labels: Record<string, string> = {
      'hoy': 'hoy',
      'ayer': 'ayer',
      'anteayer': 'anteayer',
    };
    return labels[dateKey] ?? dateKey;
  }
}
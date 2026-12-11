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
import { PageLayout } from '../../shared/page-layout/page-layout';

@Component({
  selector: 'app-inicio',
  imports: [PageLayout, RegisterReadingPanel, RouterLink],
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
  protected readonly stats = signal<ReadingStats>({
    readingDays: 0,
    currentPositionByBook: {},
  });
  protected readonly selectedBookId = signal<string | null>(null);
  protected readonly failedCovers = signal<ReadonlySet<string>>(new Set());

  protected readonly panelOpen = signal(false);
  protected readonly panelTriggerEl = signal<HTMLElement | null>(null);
  protected readonly successNotice = signal<string | null>(null);
  protected readonly firstDayCelebration = signal(false);

  protected readonly greetingTitle = computed(() => {
    const rawName = this.auth.user()?.name.trim();
    if (!rawName) return 'Hola, lector';
    const firstName = rawName.split(/\s+/)[0];
    return `Hola, ${firstName}`;
  });

  protected readonly currentBook = computed(() => {
    const list = this.readingBooks();
    if (list.length === 0) return null;
    const selectedId = this.selectedBookId();
    return list.find((b) => b.id === selectedId) ?? list[0];
  });

  protected readonly readingDaysLabel = computed(() => {
    const days = this.stats().readingDays;
    if (days === 0) return 'Sin registro';
    if (days === 1) return '1 día lector';
    return `${days} días lectores`;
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
    this.panelOpen.set(true);
  }

  protected onPanelClosed(): void {
    this.panelOpen.set(false);
  }

  protected onReadingSaved(event: ReadingSavedEvent): void {
    const previousDays = this.stats().readingDays;
    this.panelOpen.set(false);
    this.successNotice.set(`Lectura registrada para ${event.dateKey}.`);

    this.readingApi.getStats().subscribe({
      next: (nextStats) => {
        this.stats.set(nextStats);
        if (previousDays === 0 && nextStats.readingDays >= 1) {
          this.firstDayCelebration.set(true);
        }
      },
    });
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

  protected currentPageFor(bookId: string): number | null {
    return this.stats().currentPositionByBook[bookId] ?? null;
  }
}

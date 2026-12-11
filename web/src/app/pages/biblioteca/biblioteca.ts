import {
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  type AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  Validators,
  type ValidationErrors,
} from '@angular/forms';
import { Subject, debounceTime, finalize } from 'rxjs';
import {
  type BookStatus,
  BookRequestError,
  BooksService,
  type LibraryBook,
  type ReadingAction,
} from '../../books/books.service';
import {
  RegisterReadingPanel,
  type ReadingSavedEvent,
} from '../../reading/register-reading-panel/register-reading-panel';
import { EmptyState } from '../../shared/empty-state/empty-state';

export type StatusFilter = BookStatus | 'all';

interface StatusMeta {
  readonly label: string;
  readonly symbol: string;
  readonly badgeClass: string;
}

interface ActionOption {
  readonly action: ReadingAction;
  readonly label: string;
}

const STATUS_META: Record<BookStatus, StatusMeta> = {
  por_leer: {
    label: 'Por leer',
    symbol: '○',
    badgeClass: 'border-border bg-canvas text-ink',
  },
  leyendo: {
    label: 'Leyendo',
    symbol: '●',
    badgeClass: 'border-primary/25 bg-primary-soft text-primary',
  },
  en_pausa: {
    label: 'En pausa',
    symbol: '◐',
    badgeClass: 'border-accent/40 bg-glow/55 text-ink',
  },
  abandonado: {
    label: 'Abandonado',
    symbol: '—',
    badgeClass: 'border-border bg-surface text-muted',
  },
  terminado: {
    label: 'Terminado',
    symbol: '✓',
    badgeClass: 'border-primary/20 bg-primary-soft/75 text-primary',
  },
};

const ACTIONS_BY_STATUS: Record<BookStatus, readonly ActionOption[]> = {
  por_leer: [{ action: 'start', label: 'Comenzar' }],
  leyendo: [
    { action: 'pause', label: 'Pausar' },
    { action: 'finish', label: 'Marcar como terminado' },
    { action: 'abandon', label: 'Abandonar' },
  ],
  en_pausa: [
    { action: 'resume', label: 'Retomar' },
    { action: 'finish', label: 'Marcar como terminado' },
    { action: 'abandon', label: 'Abandonar' },
  ],
  abandonado: [{ action: 'resume', label: 'Retomar' }],
  terminado: [],
};

export const STATUS_FILTER_OPTIONS: ReadonlyArray<{ value: StatusFilter; label: string }> = [
  { value: 'all', label: 'Todos' },
  { value: 'por_leer', label: 'Por leer' },
  { value: 'leyendo', label: 'Leyendo' },
  { value: 'en_pausa', label: 'En pausa' },
  { value: 'abandonado', label: 'Abandonado' },
  { value: 'terminado', label: 'Terminado' },
];

function optionalHttpUrlValidator(control: AbstractControl<string>): ValidationErrors | null {
  const raw = control.value?.trim() ?? '';
  if (!raw) return null;
  if (raw.length > 2048) return { urlTooLong: true };

  try {
    const url = new URL(raw);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return { invalidUrl: true };
    }
    return null;
  } catch {
    return { invalidUrl: true };
  }
}

function optionalPositiveIntValidator(control: AbstractControl<string>): ValidationErrors | null {
  const raw = control.value?.trim() ?? '';
  if (!raw) return null;
  if (!/^\d+$/.test(raw)) return { invalidPages: true };
  const num = Number(raw);
  if (!Number.isSafeInteger(num) || num <= 0 || num > 2_147_483_647) {
    return { invalidPages: true };
  }
  return null;
}

@Component({
  selector: 'app-biblioteca',
  imports: [ReactiveFormsModule, EmptyState, RegisterReadingPanel],
  templateUrl: './biblioteca.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.escape)': 'onEscape()',
  },
})
export class BibliotecaPage {
  private readonly booksApi = inject(BooksService);
  private readonly fb = inject(FormBuilder);
  private readonly injector = inject(Injector);

  private readonly searchTrigger$ = new Subject<void>();
  private readonly titleInputRef = viewChild<ElementRef<HTMLInputElement>>('titleInput');

  protected readonly statusFilterOptions = STATUS_FILTER_OPTIONS;
  protected readonly books = signal<LibraryBook[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly notice = signal<string | null>(null);

  protected readonly statusFilter = signal<StatusFilter>('all');
  protected readonly searchQuery = signal('');
  protected readonly includeArchived = signal(false);

  protected readonly hasActiveFilters = computed(
    () =>
      this.statusFilter() !== 'all' ||
      this.searchQuery().trim().length > 0 ||
      this.includeArchived(),
  );

  protected readonly panelOpen = signal(false);
  protected readonly editingBook = signal<LibraryBook | null>(null);
  protected readonly showOptionalFields = signal(false);
  protected readonly formSubmitted = signal(false);
  protected readonly saving = signal(false);
  protected readonly formError = signal<string | null>(null);

  protected readonly confirmingArchiveId = signal<string | null>(null);
  protected readonly busyBookId = signal<string | null>(null);
  protected readonly failedCovers = signal<ReadonlySet<string>>(new Set());

  protected readonly readingPanelOpen = signal(false);
  protected readonly readingBookId = signal<string | null>(null);
  protected readonly readingTriggerEl = signal<HTMLElement | null>(null);
  protected readonly readingBooks = computed(() =>
    this.books().filter((b) => b.archivedAt === null && b.reading.status === 'leyendo'),
  );

  protected readonly bookForm = this.fb.nonNullable.group({
    title: ['', [Validators.required, Validators.maxLength(300)]],
    author: ['', [Validators.required, Validators.maxLength(200)]],
    coverUrl: ['', [optionalHttpUrlValidator]],
    totalPages: ['', [optionalPositiveIntValidator]],
  });

  constructor() {
    this.searchTrigger$
      .pipe(debounceTime(220), takeUntilDestroyed())
      .subscribe(() => this.loadBooks());

    this.loadBooks();
  }

  protected loadBooks(): void {
    this.loading.set(true);
    this.loadError.set(null);

    const status = this.statusFilter();
    const search = this.searchQuery().trim();

    this.booksApi
      .list({
        ...(status !== 'all' ? { status } : {}),
        ...(search ? { search } : {}),
        includeArchived: this.includeArchived(),
      })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (list) => {
          this.books.set(list);
        },
        error: (err: unknown) => {
          this.loadError.set(this.messageFor(err, 'No pudimos cargar la biblioteca.'));
        },
      });
  }

  protected setStatusFilter(next: StatusFilter): void {
    if (this.statusFilter() === next) return;
    this.statusFilter.set(next);
    this.loadBooks();
  }

  protected onSearchInput(value: string): void {
    this.searchQuery.set(value);
    this.searchTrigger$.next();
  }

  protected clearSearch(): void {
    if (!this.searchQuery()) return;
    this.searchQuery.set('');
    this.loadBooks();
  }

  protected toggleIncludeArchived(checked: boolean): void {
    this.includeArchived.set(checked);
    this.loadBooks();
  }

  protected clearFilters(): void {
    this.statusFilter.set('all');
    this.searchQuery.set('');
    this.includeArchived.set(false);
    this.loadBooks();
  }

  protected openCreatePanel(): void {
    this.editingBook.set(null);
    this.formSubmitted.set(false);
    this.formError.set(null);
    this.showOptionalFields.set(false);
    this.bookForm.reset({
      title: '',
      author: '',
      coverUrl: '',
      totalPages: '',
    });
    this.panelOpen.set(true);
    this.focusTitleInput();
  }

  protected openEditPanel(book: LibraryBook): void {
    this.editingBook.set(book);
    this.formSubmitted.set(false);
    this.formError.set(null);
    this.showOptionalFields.set(Boolean(book.coverUrl || book.totalPages));
    this.bookForm.reset({
      title: book.title,
      author: book.author,
      coverUrl: book.coverUrl ?? '',
      totalPages: book.totalPages !== null ? String(book.totalPages) : '',
    });
    this.panelOpen.set(true);
    this.focusTitleInput();
  }

  protected closePanel(): void {
    if (this.saving()) return;
    this.panelOpen.set(false);
    this.editingBook.set(null);
    this.formError.set(null);
  }

  protected onEscape(): void {
    if (this.panelOpen()) {
      this.closePanel();
      return;
    }
    if (this.confirmingArchiveId()) {
      this.confirmingArchiveId.set(null);
    }
  }

  protected isFieldInvalid(control: AbstractControl): boolean {
    return control.invalid && (control.touched || this.formSubmitted());
  }

  protected submitBook(): void {
    if (this.saving()) return;

    this.formSubmitted.set(true);
    this.formError.set(null);

    if (this.bookForm.invalid) {
      this.bookForm.markAllAsTouched();
      return;
    }

    const raw = this.bookForm.getRawValue();
    const title = raw.title.trim();
    const author = raw.author.trim();

    if (!title || !author) {
      this.bookForm.controls.title.setValue(title);
      this.bookForm.controls.author.setValue(author);
      this.bookForm.markAllAsTouched();
      return;
    }

    const coverUrl = raw.coverUrl.trim() ? raw.coverUrl.trim() : null;
    const totalPages = raw.totalPages.trim() ? Number(raw.totalPages.trim()) : null;

    const payload = { title, author, coverUrl, totalPages };
    const current = this.editingBook();

    this.saving.set(true);
    const request$ = current
      ? this.booksApi.update(current.id, payload)
      : this.booksApi.create(payload);

    request$.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: () => {
        this.panelOpen.set(false);
        this.editingBook.set(null);
        this.notice.set(
          current ? 'Cambios guardados en el libro.' : 'Libro agregado a la biblioteca.',
        );
        this.loadBooks();
      },
      error: (err: unknown) => {
        this.formError.set(
          this.messageFor(err, 'No pudimos guardar el libro. Revisa los datos e inténtalo de nuevo.'),
        );
      },
    });
  }

  protected changeStatus(book: LibraryBook, action: ReadingAction): void {
    if (this.busyBookId()) return;

    this.actionError.set(null);
    this.notice.set(null);
    this.busyBookId.set(book.id);

    this.booksApi
      .setStatus(book.id, action)
      .pipe(finalize(() => this.busyBookId.set(null)))
      .subscribe({
        next: (updated) => {
          this.replaceBookOrReload(updated);
          this.notice.set(`Estado actualizado a «${this.statusMeta(updated.reading.status).label}».`);
        },
        error: (err: unknown) => {
          this.actionError.set(this.messageFor(err, 'No pudimos actualizar tu estado de lectura.'));
        },
      });
  }

  protected requestArchive(bookId: string): void {
    this.confirmingArchiveId.set(bookId);
    this.actionError.set(null);
  }

  protected cancelArchive(): void {
    this.confirmingArchiveId.set(null);
  }

  protected confirmArchive(book: LibraryBook): void {
    if (this.busyBookId()) return;

    this.actionError.set(null);
    this.notice.set(null);
    this.busyBookId.set(book.id);

    this.booksApi
      .archive(book.id)
      .pipe(finalize(() => this.busyBookId.set(null)))
      .subscribe({
        next: () => {
          this.confirmingArchiveId.set(null);
          this.notice.set(`«${book.title}» se archivó.`);
          this.loadBooks();
        },
        error: (err: unknown) => {
          this.actionError.set(this.messageFor(err, 'No pudimos archivar el libro.'));
        },
      });
  }

  protected restoreBook(book: LibraryBook): void {
    if (this.busyBookId()) return;

    this.actionError.set(null);
    this.notice.set(null);
    this.busyBookId.set(book.id);

    this.booksApi
      .restore(book.id)
      .pipe(finalize(() => this.busyBookId.set(null)))
      .subscribe({
        next: () => {
          this.notice.set(`«${book.title}» volvió a la biblioteca.`);
          this.loadBooks();
        },
        error: (err: unknown) => {
          this.actionError.set(this.messageFor(err, 'No pudimos restaurar el libro.'));
        },
      });
  }

  protected statusMeta(status: BookStatus): StatusMeta {
    return STATUS_META[status];
  }

  protected availableActions(status: BookStatus): readonly ActionOption[] {
    return ACTIONS_BY_STATUS[status];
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

  protected openRegisterReading(book: LibraryBook, event: Event): void {
    this.readingTriggerEl.set(event.currentTarget as HTMLElement);
    this.readingBookId.set(book.id);
    this.readingPanelOpen.set(true);
  }

  protected onReadingSaved(event: ReadingSavedEvent): void {
    this.readingPanelOpen.set(false);
    this.notice.set(`Lectura registrada para ${event.dateKey}.`);
  }

  private replaceBookOrReload(updated: LibraryBook): void {
    const activeStatus = this.statusFilter();
    if (activeStatus !== 'all' && updated.reading.status !== activeStatus) {
      this.loadBooks();
      return;
    }

    this.books.update((items) => items.map((item) => (item.id === updated.id ? updated : item)));
  }

  private focusTitleInput(): void {
    afterNextRender(
      () => {
        this.titleInputRef()?.nativeElement.focus();
      },
      { injector: this.injector },
    );
  }

  private messageFor(err: unknown, fallback: string): string {
    if (err instanceof BookRequestError && err.message) {
      return err.message;
    }
    return fallback;
  }
}

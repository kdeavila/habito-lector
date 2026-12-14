import {
  ChangeDetectionStrategy,
  Component,
  type ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import {
  type AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  type ValidationErrors,
  Validators,
} from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { type LibraryBook } from '../../books/books.service';
import {
  getAllowedDateOptions,
  type RelativeDayKey,
} from '../reading-dates';
import {
  ReadingRequestError,
  ReadingService,
  type ReadingSession,
} from '../reading.service';

export interface ReadingSavedEvent {
  readonly session: ReadingSession;
  readonly dateKey: RelativeDayKey;
}

function optionalIntMin(min: number) {
  return (control: AbstractControl<string>): ValidationErrors | null => {
    const raw = control.value?.trim() ?? '';
    if (!raw) return null;
    if (!/^\d+$/.test(raw)) return { invalidInt: true };
    const value = Number(raw);
    if (!Number.isSafeInteger(value) || value < min || value > 2_147_483_647) {
      return { invalidInt: true };
    }
    return null;
  };
}

@Component({
  selector: 'app-register-reading-panel',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './register-reading-panel.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.escape)': 'onEscape()',
  },
})
export class RegisterReadingPanel {
  private readonly readingApi = inject(ReadingService);
  private readonly fb = inject(FormBuilder);
  private readonly injector = inject(Injector);

  readonly open = input.required<boolean>();
  readonly books = input.required<readonly LibraryBook[]>();
  readonly preselectedBookId = input<string | null>(null);
  readonly returnFocusTo = input<HTMLElement | null>(null);
  readonly readingRegistered = input(false);

  readonly closed = output<void>();
  readonly saved = output<ReadingSavedEvent>();
  readonly readingRegisteredChange = output<boolean>();

  private readonly panelHeadingRef = viewChild<ElementRef<HTMLHeadingElement>>('panelHeading');

  protected readonly dateOptions = getAllowedDateOptions();
  protected readonly submitted = signal(false);
  protected readonly saving = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly showBookSelector = signal(false);
  protected readonly detailsOpen = signal(false);

  protected readonly selectedBookId = signal<string | null>(null);
  protected readonly selectedDateKey = signal<RelativeDayKey>('hoy');

  protected readonly selectedBook = computed(() => {
    const list = this.books();
    const id = this.selectedBookId();
    if (!id) return list[0] ?? null;
    return list.find((b) => b.id === id) ?? list[0] ?? null;
  });

  protected readonly selectedBookCover = computed(() => this.selectedBook()?.coverUrl ?? null);
  protected readonly selectedBookTitle = computed(() => this.selectedBook()?.title ?? '');
  protected readonly selectedBookAuthor = computed(() => this.selectedBook()?.author ?? '');
  protected readonly selectedBookInitials = computed(() => this.coverInitials(this.selectedBookTitle()));

  protected readonly form = this.fb.nonNullable.group({
    pages: ['', [optionalIntMin(1)]],
    minutes: ['', [optionalIntMin(0)]],
    lastPage: ['', [optionalIntMin(1)]],
    comment: ['', [Validators.maxLength(1000)]],
  });

  constructor() {
    effect(() => {
      const isOpen = this.open();
      const list = this.books();
      const preId = this.preselectedBookId();

      if (!isOpen) return;

      this.submitted.set(false);
      this.errorMessage.set(null);
      this.showBookSelector.set(false);
      this.detailsOpen.set(false);
      this.selectedDateKey.set('hoy');

      let targetBookId: string | null = null;
      if (preId && list.some((b) => b.id === preId)) {
        targetBookId = preId;
      } else if (list.length > 0) {
        targetBookId = list[0].id;
      }

      this.selectedBookId.set(targetBookId);

      this.form.reset({
        pages: '',
        minutes: '',
        lastPage: '',
        comment: '',
      });

      afterNextRender(
        () => {
          this.panelHeadingRef()?.nativeElement.focus();
        },
        { injector: this.injector },
      );
    });

    effect(() => {
      if (this.readingRegistered()) {
        this.readingRegisteredChange.emit(false);
      }
    });
  }

  protected onEscape(): void {
    if (this.open() && !this.readingRegistered()) {
      if (this.showBookSelector()) {
        this.showBookSelector.set(false);
      } else {
        this.close();
      }
    }
  }

  protected close(): void {
    if (this.saving()) return;
    const target = this.returnFocusTo();
    this.closed.emit();
    if (target) {
      afterNextRender(
        () => {
          target.focus();
        },
        { injector: this.injector },
      );
    }
  }

  protected selectDateKey(key: RelativeDayKey): void {
    const opt = this.dateOptions.find((d) => d.key === key);
    if (!opt || this.isDateDisabled(opt.ymd)) return;
    this.selectedDateKey.set(key);
  }

  protected selectBook(bookId: string): void {
    this.selectedBookId.set(bookId);
  }

  protected isInvalid(control: AbstractControl): boolean {
    return control.invalid && (control.touched || this.submitted());
  }

  protected isDateDisabled(ymd: string): boolean {
    const today = new Date();
    const bogotaToday = new Date(today.toLocaleString('en-US', { timeZone: 'America/Bogota' }));
    const todayYmd = bogotaToday.toISOString().split('T')[0];
    return ymd > todayYmd;
  }

  protected coverInitials(title: string): string {
    const words = title.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) return 'L';
    if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
    return `${words[0].charAt(0)}${words[1].charAt(0)}`.toUpperCase();
  }

  protected submit(): void {
    if (this.saving()) return;

    this.submitted.set(true);
    this.errorMessage.set(null);

    const book = this.selectedBook();
    if (!book) return;

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    const dateOption = this.dateOptions.find((d) => d.key === this.selectedDateKey()) ?? this.dateOptions[0];

    const pages = raw.pages.trim() ? Number(raw.pages.trim()) : null;
    const minutes = raw.minutes.trim() ? Number(raw.minutes.trim()) : null;
    const lastPage = raw.lastPage.trim() ? Number(raw.lastPage.trim()) : null;
    const comment = raw.comment.trim() ? raw.comment.trim() : null;

    this.saving.set(true);
    this.readingApi
      .createSession({
        bookId: book.id,
        sessionDate: dateOption.iso,
        pages,
        minutes,
        lastPage,
        comment,
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (session) => {
          const target = this.returnFocusTo();
          this.saved.emit({ session, dateKey: this.selectedDateKey() });
          if (target) {
            afterNextRender(
              () => {
                target.focus();
              },
              { injector: this.injector },
            );
          }
        },
        error: (err: unknown) => {
          const message =
            err instanceof ReadingRequestError && err.message
              ? err.message
              : 'No pudimos guardar tu lectura. Conservamos tus datos para que reintentes.';
          this.errorMessage.set(message);
        },
      });
  }
}

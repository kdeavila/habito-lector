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

  readonly closed = output<void>();
  readonly saved = output<ReadingSavedEvent>();

  private readonly panelHeadingRef = viewChild<ElementRef<HTMLHeadingElement>>('panelHeading');

  protected readonly dateOptions = getAllowedDateOptions();
  protected readonly submitted = signal(false);
  protected readonly saving = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly selectedBook = computed(() => {
    const list = this.books();
    if (list.length === 1) return list[0];
    const id = this.form.controls.bookId.value;
    return list.find((b) => b.id === id) ?? null;
  });

  protected readonly form = this.fb.nonNullable.group({
    bookId: ['', [Validators.required]],
    dateKey: ['hoy' as RelativeDayKey, [Validators.required]],
    confirmedPage: [false, [Validators.requiredTrue]],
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

      let targetBookId = '';
      if (preId && list.some((b) => b.id === preId)) {
        targetBookId = preId;
      } else if (list.length === 1) {
        targetBookId = list[0].id;
      } else if (list.length > 0 && !list.some((b) => b.id === this.form.controls.bookId.value)) {
        targetBookId = list[0].id;
      } else {
        targetBookId = this.form.controls.bookId.value;
      }

      this.form.reset({
        bookId: targetBookId,
        dateKey: 'hoy',
        confirmedPage: false,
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
  }

  protected onEscape(): void {
    if (this.open()) {
      this.close();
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
    this.form.controls.dateKey.setValue(key);
  }

  protected isInvalid(control: AbstractControl): boolean {
    return control.invalid && (control.touched || this.submitted());
  }

  protected submit(): void {
    if (this.saving()) return;

    this.submitted.set(true);
    this.errorMessage.set(null);

    if (this.books().length === 0) return;

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    const dateOption = this.dateOptions.find((d) => d.key === raw.dateKey) ?? this.dateOptions[0];

    const pages = raw.pages.trim() ? Number(raw.pages.trim()) : null;
    const minutes = raw.minutes.trim() ? Number(raw.minutes.trim()) : null;
    const lastPage = raw.lastPage.trim() ? Number(raw.lastPage.trim()) : null;
    const comment = raw.comment.trim() ? raw.comment.trim() : null;

    this.saving.set(true);
    this.readingApi
      .createSession({
        bookId: raw.bookId,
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
          this.saved.emit({ session, dateKey: raw.dateKey });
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

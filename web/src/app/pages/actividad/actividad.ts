import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import {
  type AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  type ValidationErrors,
  Validators,
} from '@angular/forms';
import { finalize, forkJoin } from 'rxjs';
import {
  formatSessionDate,
  getAllowedDateOptions,
  isYmdInWindow,
  relativeDayLabel,
  type RelativeDayKey,
} from '../../reading/reading-dates';
import {
  ReadingRequestError,
  ReadingService,
  type ReadingSession,
  type ReadingStats,
} from '../../reading/reading.service';
import { EmptyState } from '../../shared/empty-state/empty-state';
import { PageLayout } from '../../shared/page-layout/page-layout';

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
  selector: 'app-actividad',
  imports: [PageLayout, EmptyState, ReactiveFormsModule],
  templateUrl: './actividad.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ActividadPage {
  private readonly readingApi = inject(ReadingService);
  private readonly fb = inject(FormBuilder);

  protected readonly dateOptions = getAllowedDateOptions();
  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly notice = signal<string | null>(null);

  protected readonly sessions = signal<ReadingSession[]>([]);
  protected readonly stats = signal<ReadingStats>({
    readingDays: 0,
    currentPositionByBook: {},
  });

  protected readonly editingSession = signal<ReadingSession | null>(null);
  protected readonly editSubmitted = signal(false);
  protected readonly saving = signal(false);
  protected readonly editError = signal<string | null>(null);

  protected readonly confirmingDeleteId = signal<string | null>(null);
  protected readonly busySessionId = signal<string | null>(null);

  protected readonly editForm = this.fb.nonNullable.group({
    dateKey: ['hoy' as RelativeDayKey],
    pages: ['', [optionalIntMin(1)]],
    minutes: ['', [optionalIntMin(0)]],
    lastPage: ['', [optionalIntMin(1)]],
    comment: ['', [Validators.maxLength(1000)]],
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
      sessions: this.readingApi.listSessions(),
      stats: this.readingApi.getStats(),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ sessions, stats }) => {
          this.sessions.set(sessions);
          this.stats.set(stats);
        },
        error: (err: unknown) => {
          this.loadError.set(
            err instanceof ReadingRequestError && err.message
              ? err.message
              : 'No pudimos cargar tu actividad.',
          );
        },
      });
  }

  protected formatDate(iso: string): string {
    return formatSessionDate(iso);
  }

  protected relativeLabel(iso: string): string | null {
    const key = relativeDayLabel(iso);
    if (key === 'hoy') return 'Hoy';
    if (key === 'ayer') return 'Ayer';
    if (key === 'anteayer') return 'Anteayer';
    return null;
  }

  protected canEditDate(session: ReadingSession): boolean {
    return isYmdInWindow(session.sessionDate);
  }

  protected startEdit(session: ReadingSession): void {
    this.confirmingDeleteId.set(null);
    this.editingSession.set(session);
    this.editSubmitted.set(false);
    this.editError.set(null);

    const rel = relativeDayLabel(session.sessionDate) ?? 'hoy';
    this.editForm.reset({
      dateKey: rel,
      pages: session.pages !== null ? String(session.pages) : '',
      minutes: session.minutes !== null ? String(session.minutes) : '',
      lastPage: session.lastPage !== null ? String(session.lastPage) : '',
      comment: session.comment ?? '',
    });
  }

  protected cancelEdit(): void {
    if (this.saving()) return;
    this.editingSession.set(null);
    this.editError.set(null);
  }

  protected isEditFieldInvalid(control: AbstractControl): boolean {
    return control.invalid && (control.touched || this.editSubmitted());
  }

  protected saveEdit(): void {
    const current = this.editingSession();
    if (!current || this.saving()) return;

    this.editSubmitted.set(true);
    this.editError.set(null);

    if (this.editForm.invalid) {
      this.editForm.markAllAsTouched();
      return;
    }

    const raw = this.editForm.getRawValue();
    const pages = raw.pages.trim() ? Number(raw.pages.trim()) : null;
    const minutes = raw.minutes.trim() ? Number(raw.minutes.trim()) : null;
    const lastPage = raw.lastPage.trim() ? Number(raw.lastPage.trim()) : null;
    const comment = raw.comment.trim() ? raw.comment.trim() : null;

    const canChangeDate = this.canEditDate(current);
    const dateOption = this.dateOptions.find((d) => d.key === raw.dateKey);

    this.saving.set(true);
    this.readingApi
      .updateSession(current.id, {
        ...(canChangeDate && dateOption ? { sessionDate: dateOption.iso } : {}),
        pages,
        minutes,
        lastPage,
        comment,
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: () => {
          this.editingSession.set(null);
          this.notice.set('Registro actualizado.');
          this.loadData();
        },
        error: (err: unknown) => {
          this.editError.set(
            err instanceof ReadingRequestError && err.message
              ? err.message
              : 'No pudimos guardar los cambios. Conservamos tus datos para que reintentes.',
          );
        },
      });
  }

  protected requestDelete(sessionId: string): void {
    this.editingSession.set(null);
    this.actionError.set(null);
    this.confirmingDeleteId.set(sessionId);
  }

  protected cancelDelete(): void {
    this.confirmingDeleteId.set(null);
  }

  protected confirmDelete(session: ReadingSession): void {
    if (this.busySessionId()) return;

    this.actionError.set(null);
    this.notice.set(null);
    this.busySessionId.set(session.id);

    this.readingApi
      .deleteSession(session.id)
      .pipe(finalize(() => this.busySessionId.set(null)))
      .subscribe({
        next: () => {
          this.confirmingDeleteId.set(null);
          this.notice.set('Registro eliminado.');
          this.loadData();
        },
        error: (err: unknown) => {
          this.actionError.set(
            err instanceof ReadingRequestError && err.message
              ? err.message
              : 'No pudimos eliminar el registro.',
          );
        },
      });
  }
}

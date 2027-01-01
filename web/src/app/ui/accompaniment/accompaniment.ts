import { HttpClient } from '@angular/common/http';
import { Component, DestroyRef, computed, effect, inject, input, signal } from '@angular/core';
import { catchError, map, of, tap } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Icon } from '../icon/icon';
import { API_URL } from '../../core/config';
import { RegistroLecturaService } from '../../core/registro-lectura.service';
interface State {
  enabled: boolean;
  showStreaks: boolean;
  pausedAt: string | null;
  suggestion: 'first-reading' | 'return-3' | 'return-7' | 'return-14' | null;
}
@Component({
  selector: 'app-accompaniment',
  imports: [Icon],
  templateUrl: './accompaniment.html',
  styleUrl: './accompaniment.css',
})
export class Accompaniment {
  readonly settings = input(false);
  readonly disabled = input(false);
  readonly state = signal<State | null>(null);
  readonly draft = signal<boolean | null>(null);
  readonly streakDraft = signal<boolean | null>(null);
  readonly changed = computed(
    () =>
      this.state() !== null &&
      (this.draft() !== this.state()!.enabled || this.streakDraft() !== this.state()!.showStreaks),
  );
  readonly busy = signal(false);
  readonly error = signal('');
  readonly closed = signal(this.wasClosed());
  private wasClosed(): boolean {
    try {
      return sessionStorage.getItem('habito-acompanamiento-cerrado') === '1';
    } catch {
      return false;
    }
  }
  close(): void {
    this.closed.set(true);
    try {
      sessionStorage.setItem('habito-acompanamiento-cerrado', '1');
    } catch {
      /* El almacenamiento puede estar deshabilitado. */
    }
  }
  readonly registro = inject(RegistroLecturaService);
  private readonly http = inject(HttpClient);
  private readonly destroy = inject(DestroyRef);
  private version = 0;
  constructor() {
    this.load();
    effect(() => {
      const version = this.registro.ultimoRegistro();
      if (version !== this.version) {
        this.version = version;
        this.load();
      }
    });
  }
  load(): void {
    this.error.set('');
    this.http
      .get<State>(`${API_URL}/api/accompaniment`)
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: (s) => {
          this.state.set(s);
          this.draft.set(s.enabled);
          this.streakDraft.set(s.showStreaks ?? true);
        },
        error: () => this.error.set('No pudimos consultar el acompañamiento.'),
      });
  }
  toggle(): void {
    if (!this.disabled() && this.draft() !== null) this.draft.update((value) => !value);
  }
  toggleStreaks(): void {
    if (!this.disabled() && this.streakDraft() !== null) this.streakDraft.update((value) => !value);
  }
  discard(): void {
    this.streakDraft.set(this.state()?.showStreaks ?? null);
    this.draft.set(this.state()?.enabled ?? null);
  }
  save() {
    if (!this.changed()) return of(true);
    const enabled = this.draft()!;
    const showStreaks = this.streakDraft()!;
    return this.http.patch<State>(`${API_URL}/api/accompaniment`, { enabled, showStreaks }).pipe(
      tap((state) => {
        this.state.set(state);
        this.draft.set(state.enabled);
        this.streakDraft.set(state.showStreaks);
      }),
      map(() => true),
      catchError(() => of(false)),
    );
  }
  update(action: 'pause' | 'resume' | 'dismiss' | 'toggle'): void {
    if (this.busy() || !this.state()) return;
    this.busy.set(true);
    this.error.set('');
    const request =
      action === 'toggle'
        ? this.http.patch<State>(`${API_URL}/api/accompaniment`, {
            enabled: !this.state()!.enabled,
          })
        : this.http.post<State>(`${API_URL}/api/accompaniment/actions`, { action });
    request.pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: (s) => {
        this.state.set(s);
        this.busy.set(false);
      },
      error: () => {
        this.busy.set(false);
        this.error.set('No pudimos guardar el cambio. Inténtalo de nuevo.');
      },
    });
  }
  message(): string {
    switch (this.state()?.suggestion) {
      case 'first-reading':
        return 'Una página puede ser el comienzo.';
      case 'return-3':
        return 'Puedes volver con una página. No hay nada que recuperar.';
      case 'return-7':
        return 'Tu próxima lectura te espera cuando quieras.';
      case 'return-14':
        return 'Puedes elegir el libro y el momento que te hagan bien.';
      default:
        return '';
    }
  }
}

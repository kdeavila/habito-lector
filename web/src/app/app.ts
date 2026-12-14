import { ChangeDetectionStrategy, Component, computed, inject, signal, viewChild, ElementRef, afterNextRender } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, finalize, map } from 'rxjs';
import { AuthService } from './auth/auth.service';
import { NAV_GROUPS, SETTINGS_ITEM } from './navigation';
import { SessionState } from './shared/session-state/session-state';

@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, SessionState],
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly navGroups = NAV_GROUPS;
  protected readonly settingsItem = SETTINGS_ITEM;
  protected readonly signingOut = signal(false);
  protected readonly signOutError = signal<string | null>(null);
  protected readonly accountMenuOpen = signal(false);
  protected readonly accountMenuRef = viewChild<ElementRef<HTMLDivElement>>('accountMenu');

  private readonly currentUrl = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  protected readonly isAccessRoute = computed(() => this.currentUrl().startsWith('/acceso'));

  protected readonly displayName = computed(() => {
    const user = this.auth.user();
    return user?.name.trim() || user?.email || 'Lector';
  });

  protected readonly initials = computed(() => {
    const user = this.auth.user();
    const source = user?.name.trim() || user?.email || '';
    const parts = source.split(/\s+/).filter(Boolean);

    if (parts.length === 0) return 'L';
    if (parts.length === 1) return parts[0].charAt(0).toUpperCase();

    return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
  });

  protected signOut(): void {
    if (this.signingOut()) return;

    this.signingOut.set(true);
    this.signOutError.set(null);

    this.auth
      .signOut()
      .pipe(finalize(() => this.signingOut.set(false)))
      .subscribe({
        next: () => {
          void this.router.navigate(['/acceso']);
        },
        error: () => {
          this.signOutError.set('No pudimos cerrar la sesión. Inténtalo de nuevo.');
        },
      });
  }

  protected toggleAccountMenu(): void {
    this.accountMenuOpen.update((v) => !v);
  }

  protected skipToContent(event: Event): void {
    event.preventDefault();

    const main = document.getElementById('contenido');
    main?.focus();
    main?.scrollIntoView({ block: 'start' });
    history.replaceState(null, '', '#contenido');
  }

  protected retrySession(): void {
    this.auth.ensureSession(true).subscribe((status) => {
      if (status === 'anonymous') {
        void this.router.navigate(['/acceso'], {
          queryParams: { returnUrl: this.currentUrl() },
        });
      }
    });
  }
}
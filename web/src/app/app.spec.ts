import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { App } from './app';
import { routes } from './app.routes';
import { type AuthNotice, type AuthStatus, type AuthUser, AuthService } from './auth/auth.service';
import { BooksService } from './books/books.service';
import { ReadingService } from './reading/reading.service';

const LECTOR: AuthUser = {
  id: 'lector-1',
  email: 'lector@example.com',
  name: 'Lector de prueba',
};

function authStub(status: AuthStatus, user: AuthUser | null = null): AuthService {
  const statusState = signal(status);
  const userState = signal(user);

  return {
    status: statusState.asReadonly(),
    user: userState.asReadonly(),
    notice: signal<AuthNotice>(null).asReadonly(),
    ensureSession: () => of(status),
    signOut: () => of(undefined),
    clearNotice: () => undefined,
  } as unknown as AuthService;
}

function booksStub(): BooksService {
  return {
    list: () => of([]),
  } as unknown as BooksService;
}

function readingStub(): ReadingService {
  return {
    listSessions: () => of([]),
    getStats: () => of({ readingDays: 0, currentPositionByBook: {} }),
  } as unknown as ReadingService;
}

async function setup(status: AuthStatus, user: AuthUser | null = null) {
  await TestBed.configureTestingModule({
    imports: [App],
    providers: [
      provideRouter(routes),
      { provide: AuthService, useValue: authStub(status, user) },
      { provide: BooksService, useValue: booksStub() },
      { provide: ReadingService, useValue: readingStub() },
    ],
  }).compileComponents();

  const fixture = TestBed.createComponent(App);
  const router = TestBed.inject(Router);
  fixture.detectChanges();
  await fixture.whenStable();

  return { fixture, router };
}

describe('App routing', () => {
  it('renders the shell and every protected route', async () => {
    const { fixture, router } = await setup('authenticated', LECTOR);

    expect(fixture.nativeElement.querySelector('nav')).toBeTruthy();

    const protectedPaths = routes
      .map((route) => route.path)
      .filter((path): path is string => Boolean(path) && path !== '**' && path !== 'acceso');

    expect(protectedPaths).toHaveLength(7);

    await router.navigateByUrl('/');
    expect(router.url).toBe('/inicio');

    for (const path of protectedPaths) {
      await router.navigateByUrl(`/${path}`);
      await fixture.whenStable();
      fixture.detectChanges();

      const headings = fixture.nativeElement.querySelectorAll('main h1');
      expect(headings).toHaveLength(1);
      expect(headings[0].textContent?.trim().length).toBeGreaterThan(0);
    }
  });

  it('sends anonymous visitors from a protected route to access', async () => {
    const { fixture, router } = await setup('anonymous');

    await router.navigateByUrl('/inicio');
    await fixture.whenStable();
    fixture.detectChanges();

    expect(router.url.startsWith('/acceso')).toBe(true);
    expect(fixture.nativeElement.querySelector('main h1')?.textContent).toContain(
      'Vuelve a tu biblioteca',
    );
  });

  it('sends authenticated visitors away from access', async () => {
    const { router } = await setup('authenticated', LECTOR);

    await router.navigateByUrl('/acceso');

    expect(router.url).toBe('/inicio');
  });
});

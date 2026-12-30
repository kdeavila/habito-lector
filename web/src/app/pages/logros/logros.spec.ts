import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../../core/config';
import { Logros } from './logros';

it('cuenta los logros obtenidos y adapta el pie de conexión al vínculo real', () => {
  TestBed.configureTestingModule({
    imports: [Logros],
    providers: [provideHttpClient(), provideHttpClientTesting()],
  });
  const http = TestBed.inject(HttpTestingController);
  const fixture = TestBed.createComponent(Logros);
  fixture.detectChanges();
  http.expectOne(`${API_URL}/api/links/current`).flush({ link: null });
  http.expectOne(`${API_URL}/api/reading-sessions`).flush({
    sessions: ['2026-12-20', '2026-12-20', '2026-12-21'].map((sessionDate) => ({ sessionDate })),
  });
  http.expectOne(`${API_URL}/api/books?includeArchived=true`).flush({ books: [] });
  fixture.detectChanges();

  const el: HTMLElement = fixture.nativeElement;
  expect(el.querySelector('app-page-header app-chip')?.textContent).toContain(
    'Has reunido 1 de 10',
  );
  expect(el.querySelector('.state .progress')?.textContent).toContain(' · 2 de 7 días lectores');
  const conexion = el.querySelector('[aria-label="Conexión"]');
  const candados = conexion?.querySelectorAll<HTMLElement>('.state app-icon');
  expect(candados).toHaveLength(4);
  expect(candados?.[0].style.getPropertyValue('--icono-imagen')).toContain('/iconos/lock.svg');
  expect(conexion?.querySelector('.state')?.textContent).toContain('Con tu pareja');

  fixture.componentInstance.pareja.vinculo.set({
    id: 'v',
    startedAt: '2026-12-21',
    partner: { name: 'Ana' },
  });
  fixture.detectChanges();
  expect(conexion?.querySelector('.state')?.textContent).toContain('Estado no disponible');
  expect(el.querySelectorAll('article img')).toHaveLength(10);
  fixture.destroy();
  http.verify();
});

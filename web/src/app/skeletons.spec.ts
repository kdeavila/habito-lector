import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { API_URL } from './core/config';
import { RegistrarLecturaPanel } from './layout/registrar-lectura-panel/registrar-lectura-panel';
import { Actividad } from './pages/actividad/actividad';
import { Inicio } from './pages/inicio/inicio';

describe('Estados de carga', () => {
  let http: HttpTestingController;
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Inicio, Actividad, RegistrarLecturaPanel],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => {
    http.match(`${API_URL}/api/accompaniment`).forEach((r) => {
      if (!r.cancelled) r.flush({ enabled: true, pausedAt: null, suggestion: null });
    });
    http.match(`${API_URL}/api/accompaniment`).forEach((r) => {
      if (!r.cancelled)
        r.flush({ enabled: true, showStreaks: true, pausedAt: null, suggestion: null });
    });
    http.verify();
  });
  it('sustituye el skeleton de Inicio por el error si falla la carga', () => {
    const fixture = TestBed.createComponent(Inicio);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="status"] .skeleton-book')).toBeTruthy();
    const books = http.expectOne(`${API_URL}/api/books`);
    http.expectOne(`${API_URL}/api/reading-sessions`);
    http.expectOne(`${API_URL}/api/reading-stats`);
    http.expectOne(`${API_URL}/api/ritual`).flush({ ritual: null });
    books.flush({}, { status: 500, statusText: 'Error' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.skeleton-book')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('No se pudo cargar Inicio');
    fixture.destroy();
  });
  it('sustituye el skeleton de actividad por el calendario vacío', () => {
    const fixture = TestBed.createComponent(Actividad);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="status"] .skeleton-calendar')).toBeTruthy();
    http.expectOne(`${API_URL}/api/reading-sessions`).flush({ sessions: [] });
    http.expectOne(`${API_URL}/api/reading-stats`).flush({ readingDays: 0 });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.skeleton-calendar')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('No hay sesiones registradas este día');
    fixture.destroy();
  });
  it('retira la silueta del libro si falla la carga del panel', () => {
    const fixture = TestBed.createComponent(RegistrarLecturaPanel);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="status"] .skeleton-mini')).toBeTruthy();
    const books = http.expectOne(`${API_URL}/api/books`);
    http.expectOne(`${API_URL}/api/reading-sessions`);
    books.flush({}, { status: 500, statusText: 'Error' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.skeleton-mini')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('No se pudieron cargar los libros');
    fixture.destroy();
  });
});

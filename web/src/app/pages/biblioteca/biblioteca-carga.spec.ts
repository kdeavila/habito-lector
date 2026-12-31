import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../../core/config';
import { Biblioteca } from './biblioteca';

describe('Carga y menú de Biblioteca', () => {
  let http: HttpTestingController;
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Biblioteca],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => {
    http.match(`${API_URL}/api/links/current`).forEach((request) => {
      if (!request.cancelled) request.flush({ link: null });
    });
    http.match(`${API_URL}/api/book-conflicts`).forEach((request) => {
      if (!request.cancelled) request.flush({ conflicts: [] });
    });
    http.verify();
  });
  it('describe la visibilidad del libro según el vínculo conocido', () => {
    const fixture = TestBed.createComponent(Biblioteca);
    fixture.componentInstance.drawer.set(true);
    fixture.detectChanges();
    const texto = () => fixture.nativeElement.querySelector('.drawer-intro').textContent;
    expect(texto()).toContain('El libro quedará en la biblioteca.');
    fixture.componentInstance.pareja.vinculo.set(null);
    fixture.detectChanges();
    expect(texto()).toContain('Se añadirá a tu biblioteca.');
    fixture.componentInstance.pareja.vinculo.set({
      id: '1',
      startedAt: '2026-01-01',
      partner: { name: 'Ana' },
    });
    fixture.detectChanges();
    expect(texto()).toContain('Ana también lo verá.');
    http.expectOne(`${API_URL}/api/books`).flush({ books: [] });
    http.expectOne(`${API_URL}/api/links/current`).flush({ link: null });
    fixture.destroy();
  });
  it('muestra skeleton solo al inicio y conserva el estado vacío durante una recarga', () => {
    const fixture = TestBed.createComponent(Biblioteca);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="status"] .skeleton-cover')).toBeTruthy();
    http.expectOne(`${API_URL}/api/books`).flush({ books: [] });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.skeleton-cover')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Aún no hay libros');
    fixture.componentInstance.cargar();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.skeleton-cover')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Aún no hay libros');
    http.expectOne(`${API_URL}/api/books`).flush({ books: [] });
    fixture.destroy();
  });
  it('retira el skeleton al fallar y muestra el error', () => {
    const fixture = TestBed.createComponent(Biblioteca);
    fixture.detectChanges();
    http
      .expectOne(`${API_URL}/api/books`)
      .flush({ error: 'error' }, { status: 500, statusText: 'Error' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.skeleton-cover')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('No se pudo cargar la biblioteca');
    fixture.destroy();
  });
  it('muestra divisores solo entre grupos existentes', () => {
    const fixture = TestBed.createComponent(Biblioteca);
    fixture.detectChanges();
    const libro = {
      id: 'uno',
      title: 'Libro',
      author: 'Autor',
      coverUrl: null,
      totalPages: null,
      archivedAt: null,
      reading: { status: 'leyendo', currentPage: null },
    };
    http.expectOne(`${API_URL}/api/books`).flush({ books: [libro] });
    fixture.detectChanges();
    fixture.nativeElement.querySelector('button[appMenuTrigger]').click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('[role=menu] [role=separator]').length).toBe(2);
    libro.reading.status = 'terminado';
    fixture.componentInstance.libros.set([{ ...libro } as never]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('[role=menu] [role=separator]').length).toBe(1);
    fixture.destroy();
  });
});

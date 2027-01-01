import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../../core/config';
import { hoyBogota } from '../inicio/fechas';
import { Actividad } from './actividad';

describe('Mi actividad', () => {
  const today = hoyBogota();
  const book = { title: 'Libro', author: 'Autor', coverUrl: null, totalPages: 320 };
  const makeSession = (id: string, day: string) => ({
    id,
    bookId: 'book',
    sessionDate: `${day}T00:00:00.000Z`,
    pages: 10,
    lastPage: null,
    minutes: null,
    comment: null,
    createdAt: '2026-01-01T00:00:00Z',
    book,
  });
  let http: HttpTestingController;
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Actividad],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => {
    http.match(`${API_URL}/api/accompaniment`).forEach((r) => {
      if (!r.cancelled) r.flush({ showStreaks: true });
    });
    http.verify();
  });
  function responder(sesiones: ReturnType<typeof makeSession>[], dias: number): void {
    http.expectOne(`${API_URL}/api/reading-sessions`).flush({ sessions: sesiones });
    http.expectOne(`${API_URL}/api/reading-stats`).flush({ readingDays: dias });
  }
  it('presenta dos sesiones de un día y actualiza sello y contador al eliminar la última', () => {
    const fixture = TestBed.createComponent(Actividad);
    const cmp = fixture.componentInstance;
    const a = makeSession('a', today),
      b = makeSession('b', today);
    responder([a, b], 1);
    fixture.detectChanges();
    expect(cmp.sesionesDia()).toHaveLength(2);
    expect(cmp.librosPorDia().has(today)).toBe(true);
    expect(cmp.total()).toBe(1);
    cmp.pedirEliminar(a);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role=dialog]').textContent).toContain(
      'Ese día seguirá sellado porque tienes otra sesión.',
    );
    cmp.borrar();
    http.expectOne(`${API_URL}/api/reading-sessions/a`).flush({ ok: true });
    fixture.detectChanges();
    responder([b], 1);
    fixture.detectChanges();
    expect(cmp.sesionesDia()).toHaveLength(1);
    expect(cmp.librosPorDia().has(today)).toBe(true);
    expect(cmp.total()).toBe(1);
    cmp.pedirEliminar(b);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role=dialog]').textContent).toContain(
      'Ese día dejará de contar como día lector.',
    );
    cmp.borrar();
    http.expectOne(`${API_URL}/api/reading-sessions/b`).flush({ ok: true });
    fixture.detectChanges();
    responder([], 0);
    fixture.detectChanges();
    expect(cmp.sesionesDia()).toHaveLength(0);
    expect(cmp.librosPorDia().has(today)).toBe(false);
    expect(cmp.total()).toBe(0);
    fixture.destroy();
  });
  it('representa libros únicos por día y anuncia los títulos aunque se oculten puntos', () => {
    const fixture = TestBed.createComponent(Actividad);
    const libros = ['Uno', 'Dos', 'Tres', 'Cuatro'].map((title, i) => ({
      ...makeSession(String(i), today),
      bookId: String(i),
      book: { ...book, title },
    }));
    responder([...libros, { ...libros[0], id: 'extra' }], 1);
    fixture.detectChanges();

    const dia = fixture.nativeElement.querySelector('.day-button[aria-pressed="true"]');
    expect(dia.getAttribute('aria-label')).toContain('4 libros: Uno, Dos, Tres, Cuatro');
    expect(dia.querySelectorAll('.dots i')).toHaveLength(3);
    expect(dia.querySelector('.dots').textContent).toContain('+1');
    expect(dia.querySelector('.dots').getAttribute('aria-hidden')).toBe('true');
    fixture.destroy();
  });
  it('permite cambiar detalles de una sesión antigua sin enviar su fecha', () => {
    const fixture = TestBed.createComponent(Actividad);
    const cmp = fixture.componentInstance;
    const antigua = makeSession('old', '2020-02-10');
    responder([antigua], 1);
    fixture.detectChanges();
    cmp.abrirEdicion(antigua);
    expect(cmp.fechaEditable()).toBe(false);
    cmp.paginas = '24';
    cmp.guardar();
    const peticion = http.expectOne(`${API_URL}/api/reading-sessions/old`);
    expect(peticion.request.method).toBe('PATCH');
    expect(peticion.request.body.sessionDate).toBeUndefined();
    peticion.flush({ session: antigua });
    fixture.detectChanges();
    responder([antigua], 1);
    fixture.detectChanges();
    fixture.destroy();
  });
  it('rechaza fechas nuevas fuera de la ventana y muestra errores sin borrar la entrada', () => {
    const fixture = TestBed.createComponent(Actividad);
    const cmp = fixture.componentInstance;
    const actual = makeSession('a', today);
    responder([actual], 1);
    fixture.detectChanges();
    cmp.abrirEdicion(actual);
    cmp.fechaEdicion.set('2099-01-01');
    cmp.guardar();
    expect(cmp.errorEdicion()).toContain('fecha');
    http.expectNone(`${API_URL}/api/reading-sessions/a`);
    cmp.fechaEdicion.set(today);
    cmp.paginas = '24';
    cmp.guardar();
    http
      .expectOne(`${API_URL}/api/reading-sessions/a`)
      .flush({ error: { message: 'Error de prueba' } }, { status: 400, statusText: 'Bad Request' });
    expect(cmp.errorEdicion()).toBe('Error de prueba');
    expect(cmp.paginas).toBe('24');
    fixture.destroy();
  });
});

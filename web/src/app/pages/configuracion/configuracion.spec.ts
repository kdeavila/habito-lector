import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { of } from 'rxjs';
import { API_URL } from '../../core/config';
import { ParejaService } from '../../core/pareja.service';
import { fraseRitual } from '../../core/ritual.service';
import { SessionService } from '../../core/session.service';
import { Configuracion } from './configuracion';

describe('Configuración y ritual', () => {
  let http: HttpTestingController;
  const sesion = {
    usuario: signal({ id: 'lector', name: 'Ana', email: 'ana@example.test' }),
    cambiarNombre: vi.fn(() => of({ ok: true as const })),
  };
  beforeEach(async () => {
    sesion.cambiarNombre.mockClear();
    await TestBed.configureTestingModule({
      imports: [Configuracion],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: SessionService, useValue: sesion },
        { provide: ParejaService, useValue: { vinculo: signal(null), error: signal(false) } },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => {
    http.match(`${API_URL}/api/accompaniment`).forEach((r) => {
      if (!r.cancelled) r.flush({ enabled: true, pausedAt: null, suggestion: null });
    });
    http.verify();
  });

  it('muestra una frase útil con cualquier combinación de campos', () => {
    expect(fraseRitual({ when: 'después del café', place: 'el sofá', reward: 'té' })).toBe(
      'Leo después del café, en el sofá. Después: té.',
    );
    expect(fraseRitual({ when: '', place: '', reward: 'té' })).toBe('Después: té.');
    expect(fraseRitual({ when: '', place: '', reward: '' })).toBe('');
  });

  it('sustituye los esqueletos por los datos de ritual y vínculo', async () => {
    const pareja = TestBed.inject(ParejaService);
    pareja.vinculo.set(undefined);
    const fixture = TestBed.createComponent(Configuracion);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.skeleton-input')).toHaveLength(3);
    expect(fixture.nativeElement.querySelector('.vinculo-skeleton')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('#ritual-cuando')).toBeNull();

    http.expectOne(`${API_URL}/api/ritual`).flush({
      ritual: { when: 'después del café', place: '', reward: '' },
    });
    pareja.vinculo.set(null);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('.ritual-skeleton')).toBeNull();
    expect(fixture.nativeElement.querySelector('.vinculo-skeleton')).toBeNull();
    expect(fixture.nativeElement.querySelector('#ritual-cuando').value).toBe('después del café');
    expect(fixture.nativeElement.textContent).toContain('Lees en tu espacio personal.');
    fixture.destroy();
  });

  it('conserva lo escrito si falla el ritual y reintenta solo lo pendiente', () => {
    const fixture = TestBed.createComponent(Configuracion);
    const cmp = fixture.componentInstance;
    http.expectOne(`${API_URL}/api/ritual`).flush({ ritual: null });
    cmp.nombre.set('Ana María');
    cmp.actualizar('when', 'después del café');
    cmp.guardar();
    http.expectOne(`${API_URL}/api/ritual`).flush({}, { status: 500, statusText: 'Error' });
    expect(cmp.error()).toBe(true);
    expect(cmp.ritual().when).toBe('después del café');
    expect(sesion.cambiarNombre).toHaveBeenCalledTimes(1);
    cmp.guardar();
    const solicitud = http.expectOne(`${API_URL}/api/ritual`);
    expect(solicitud.request.method).toBe('PUT');
    solicitud.flush({ ritual: { when: 'después del café', place: '', reward: '' } });
    expect(sesion.cambiarNombre).toHaveBeenCalledTimes(1);
    expect(cmp.guardado()).toBe(true);
    expect(cmp.cambios()).toBe(false);
    fixture.destroy();
  });
});

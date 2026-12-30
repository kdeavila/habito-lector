import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { API_URL } from './config';
import { ParejaService } from './pareja.service';
import { SessionService, Usuario } from './session.service';

describe('Estado central del vínculo', () => {
  const usuario = signal<Usuario | null>(null);
  let http: HttpTestingController;
  let pareja: ParejaService;
  beforeEach(() => {
    usuario.set(null);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: SessionService, useValue: { usuario } },
      ],
    });
    pareja = TestBed.inject(ParejaService);
    http = TestBed.inject(HttpTestingController);
    TestBed.tick();
  });
  afterEach(() => http.verify());
  it('carga al iniciar sesión, distingue ausencia de vínculo y limpia al salir', () => {
    expect(pareja.vinculo()).toBeUndefined();
    usuario.set({ id: 'ana', name: 'Ana', email: 'ana@example.com' });
    TestBed.tick();
    http.expectOne(`${API_URL}/api/links/current`).flush({ link: null });
    expect(pareja.vinculo()).toBeNull();
    expect(pareja.vinculado()).toBe(false);
    pareja.consultar().subscribe();
    http.expectOne(`${API_URL}/api/links/current`).flush({
      link: {
        id: 'link',
        startedAt: '2026-12-28',
        partner: { name: 'Bruno Pérez' },
      },
    });
    expect(pareja.vinculado()).toBe(true);
    expect(pareja.nombrePareja()).toBe('Bruno');
    usuario.set(null);
    TestBed.tick();
    expect(pareja.vinculo()).toBeUndefined();
    expect(pareja.vinculado()).toBe(false);
    expect(pareja.nombrePareja()).toBe('Tu pareja');
  });
  it('cancela la carga anterior al cambiar de cuenta y no confunde error con ausencia de vínculo', () => {
    usuario.set({ id: 'ana', name: 'Ana', email: 'ana@example.com' });
    TestBed.tick();
    const anterior = http.expectOne(`${API_URL}/api/links/current`);
    usuario.set({ id: 'bruno', name: 'Bruno', email: 'bruno@example.com' });
    TestBed.tick();
    expect(anterior.cancelled).toBe(true);
    http
      .expectOne(`${API_URL}/api/links/current`)
      .flush({}, { status: 503, statusText: 'Unavailable' });
    expect(pareja.vinculo()).toBeUndefined();
    expect(pareja.error()).toBe(true);
  });
  it('al finalizar ignora una consulta anterior y mantiene el estado sin vínculo', () => {
    usuario.set({ id: 'ana', name: 'Ana', email: 'ana@example.com' });
    TestBed.tick();
    const consulta = http.expectOne(`${API_URL}/api/links/current`);
    pareja.finalizar().subscribe();
    const finalizar = http.expectOne(`${API_URL}/api/links/current`);
    expect(finalizar.request.method).toBe('DELETE');
    finalizar.flush({ ok: true });
    consulta.flush({ link: { id: '1', startedAt: '2026-12-01', partner: { name: 'Bruno' } } });
    expect(pareja.vinculo()).toBeNull();
  });
});

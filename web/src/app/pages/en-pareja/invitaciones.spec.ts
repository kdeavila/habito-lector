import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import confetti from 'canvas-confetti';
import { API_URL } from '../../core/config';
import { SessionService, Usuario } from '../../core/session.service';
import { EnPareja } from './en-pareja';

vi.mock('canvas-confetti', () => ({ default: vi.fn() }));

describe('Invitaciones', () => {
  const usuario = signal<Usuario | null>({ id: 'a', name: 'Ana', email: 'a@example.com' });
  const invitacion = {
    id: 'i',
    createdAt: '2026-01-01T00:00:00Z',
    expiresAt: '2099-01-01T00:00:00Z',
  };
  let http: HttpTestingController;
  beforeEach(async () => {
    sessionStorage.clear();
    usuario.set({ id: 'a', name: 'Ana', email: 'a@example.com' });
    vi.clearAllMocks();
    await TestBed.configureTestingModule({
      imports: [EnPareja],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: SessionService, useValue: { usuario } },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => {
    http.verify({ ignoreCancelled: true });
    sessionStorage.clear();
  });
  function responder(link: unknown = null, actual: unknown = invitacion) {
    http.expectOne(`${API_URL}/api/links/current`).flush({ link });
    http.expectOne(`${API_URL}/api/invitations/current`).flush({ invitation: actual });
  }
  it('restaura el código de la pestaña solo tras confirmar invitación y vínculo', () => {
    sessionStorage.setItem('habito-invitacion:a', JSON.stringify({ id: 'i', code: 'SECRETO' }));
    const fixture = TestBed.createComponent(EnPareja);
    expect(fixture.componentInstance.codigoGenerado()).toBe('');
    responder();
    expect(fixture.componentInstance.codigoGenerado()).toBe('SECRETO');
    fixture.destroy();
    const nueva = TestBed.createComponent(EnPareja);
    responder();
    expect(nueva.componentInstance.codigoGenerado()).toBe('SECRETO');
    nueva.destroy();
  });
  it('oculta código sustituido, cancelado o vinculado y si falla la consulta', () => {
    for (const [link, actual] of [
      [null, null],
      [null, { ...invitacion, id: 'otra' }],
      [{ id: 'l', partner: { name: 'B' } }, invitacion],
    ] as const) {
      sessionStorage.setItem('habito-invitacion:a', JSON.stringify({ id: 'i', code: 'SECRETO' }));
      const fixture = TestBed.createComponent(EnPareja);
      responder(link, actual);
      expect(fixture.componentInstance.codigoGenerado()).toBe('');
      fixture.destroy();
    }
    sessionStorage.setItem('habito-invitacion:a', JSON.stringify({ id: 'i', code: 'SECRETO' }));
    const fixture = TestBed.createComponent(EnPareja);
    http
      .expectOne(`${API_URL}/api/links/current`)
      .flush('error', { status: 503, statusText: 'Error' });
    expect(fixture.componentInstance.codigoGenerado()).toBe('');
    fixture.destroy();
  });
  it('no muestra a otra cuenta el código anterior', () => {
    sessionStorage.setItem('habito-invitacion:a', JSON.stringify({ id: 'i', code: 'SECRETO' }));
    const fixture = TestBed.createComponent(EnPareja);
    responder();
    fixture.detectChanges();
    usuario.set({ id: 'b', name: 'Bea', email: 'b@example.com' });
    fixture.detectChanges();
    expect(fixture.componentInstance.codigoGenerado()).toBe('');
    responder();
    expect(fixture.componentInstance.codigoGenerado()).toBe('');
    fixture.destroy();
  });
  it('pide confirmación antes de cancelar y conserva la invitación si se vuelve', () => {
    const fixture = TestBed.createComponent(EnPareja);
    fixture.detectChanges();
    responder();
    fixture.detectChanges();
    const boton = [...fixture.nativeElement.querySelectorAll('button')].find(
      (b: HTMLButtonElement) => b.textContent?.includes('Cancelar invitación'),
    ) as HTMLButtonElement;
    boton.click();
    fixture.detectChanges();
    http.expectNone({ method: 'DELETE', url: `${API_URL}/api/invitations/current` });
    expect(fixture.componentInstance.confirmarCancelacion()).toBe(true);
    fixture.componentInstance.confirmarCancelacion.set(false);
    expect(fixture.componentInstance.invitacion()?.id).toBe('i');
    fixture.componentInstance.confirmarCancelacion.set(true);
    fixture.componentInstance.cancelar();
    http
      .expectOne({ method: 'DELETE', url: `${API_URL}/api/invitations/current` })
      .flush({ ok: true });
    expect(fixture.componentInstance.invitacion()).toBeNull();
    fixture.destroy();
  });
  it('lanza confeti solo con preview correcto y movimiento permitido', () => {
    const fixture = TestBed.createComponent(EnPareja);
    responder();
    const page = fixture.componentInstance;
    page.codigo = '2345-6789-ABCD-EFGH';
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: () => ({ matches: false }),
    });
    page.previsualizar();
    http
      .expectOne(`${API_URL}/api/invitations/preview`)
      .flush('no', { status: 404, statusText: 'No' });
    expect(confetti).not.toHaveBeenCalled();
    page.previsualizar();
    http.expectOne(`${API_URL}/api/invitations/preview`).flush({ inviter: { name: 'B' } });
    expect(confetti).toHaveBeenCalledTimes(1);
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: () => ({ matches: true }),
    });
    page.previsualizar();
    http.expectOne(`${API_URL}/api/invitations/preview`).flush({ inviter: { name: 'B' } });
    expect(confetti).toHaveBeenCalledTimes(1);
    fixture.destroy();
  });
  it('muestra bajo el campo un código que dejó de estar disponible al aceptar', async () => {
    const fixture = TestBed.createComponent(EnPareja);
    fixture.detectChanges();
    responder();
    fixture.detectChanges();
    const page = fixture.componentInstance;
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: () => ({ matches: true }),
    });
    page.codigo = '2345-6789-ABCD-EFGH';
    page.previsualizar();
    http.expectOne(`${API_URL}/api/invitations/preview`).flush({ inviter: { name: 'B' } });
    page.aceptar();
    http
      .expectOne(`${API_URL}/api/invitations/accept`)
      .flush('no', { status: 404, statusText: 'No' });
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve));
    expect(page.invitante()).toBeNull();
    expect(fixture.nativeElement.querySelector('#codigo-error')).toBeTruthy();
    expect(fixture.nativeElement.querySelector('#codigo').getAttribute('aria-invalid')).toBe(
      'true',
    );
    expect(document.activeElement).toBe(fixture.nativeElement.querySelector('#codigo'));
    expect(page.incierto()).toBe(false);
    fixture.destroy();
  });
  it('oculta el código si falla la verificación al copiar y conserva lo guardado para reintentar', async () => {
    sessionStorage.setItem('habito-invitacion:a', JSON.stringify({ id: 'i', code: 'SECRETO' }));
    const fixture = TestBed.createComponent(EnPareja);
    responder();
    const writeText = vi.fn();
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    const page = fixture.componentInstance;
    const copia = page.copiar();
    http
      .expectOne(`${API_URL}/api/invitations/current`)
      .flush('error', { status: 503, statusText: 'Error' });
    await copia;
    http.match(`${API_URL}/api/links/current`);
    expect(writeText).not.toHaveBeenCalled();
    expect(page.codigoGenerado()).toBe('');
    expect(sessionStorage.getItem('habito-invitacion:a')).toContain('SECRETO');
    expect(page.error()).toContain('Consulta de nuevo');
    page.cargar();
    responder();
    expect(page.codigoGenerado()).toBe('SECRETO');
    fixture.destroy();
  });
});

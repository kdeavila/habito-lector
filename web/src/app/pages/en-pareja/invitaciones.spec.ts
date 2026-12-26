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
    vi.useRealTimers();
    http.verify({ ignoreCancelled: true });
    sessionStorage.clear();
  });
  function responder(link: unknown = null, actual: unknown = invitacion) {
    http.expectOne(`${API_URL}/api/links/current`).flush({ link });
    http.expectOne(`${API_URL}/api/invitations/current`).flush({ invitation: actual });
  }
  it('no vuelve a consultar una invitación vigente al recuperar el foco', () => {
    const fixture = TestBed.createComponent(EnPareja);
    responder(null, { ...invitacion, code: 'VIGENTE' });
    fixture.detectChanges();

    window.dispatchEvent(new Event('focus'));
    fixture.detectChanges();

    http.expectNone(`${API_URL}/api/invitations/current`);
    http.expectNone(`${API_URL}/api/links/current`);
    expect(fixture.componentInstance.codigoGenerado()).toBe('VIGENTE');
    fixture.destroy();
  });
  it('muestra el código entregado por la API tras volver a entrar y elimina el anterior de la pestaña', () => {
    sessionStorage.setItem('habito-invitacion:a', JSON.stringify({ id: 'i', code: 'ANTERIOR' }));
    const fixture = TestBed.createComponent(EnPareja);
    expect(fixture.componentInstance.codigoGenerado()).toBe('');
    responder(null, { ...invitacion, code: 'VIGENTE' });
    fixture.detectChanges();
    expect(
      fixture.nativeElement
        .querySelector('app-code-display [role=group]')
        .getAttribute('aria-label'),
    ).toBe('VIGENTE');
    expect(sessionStorage.getItem('habito-invitacion:a')).toBeNull();
    fixture.destroy();

    const otra = TestBed.createComponent(EnPareja);
    responder(null, { ...invitacion, code: 'VIGENTE' });
    expect(otra.componentInstance.codigoGenerado()).toBe('VIGENTE');
    otra.destroy();
  });
  it('muestra el respaldo con caducidad si la API omite el código', () => {
    const fixture = TestBed.createComponent(EnPareja);
    responder();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-code-display')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Invitación vigente');
    expect(fixture.nativeElement.textContent).toContain('Caduca el');
    expect(fixture.nativeElement.textContent).toContain('Generar código nuevo');
    fixture.destroy();
  });
  it('oculta el código de otra cuenta y de una invitación ya usada', () => {
    const fixture = TestBed.createComponent(EnPareja);
    responder(null, { ...invitacion, code: 'VIGENTE' });
    fixture.detectChanges();
    usuario.set({ id: 'b', name: 'Bea', email: 'b@example.com' });
    fixture.detectChanges();
    expect(fixture.componentInstance.codigoGenerado()).toBe('');
    responder(
      { id: 'l', startedAt: '2026-01-01', partner: { name: 'C' } },
      { ...invitacion, code: 'OTRO' },
    );
    fixture.detectChanges();
    expect(fixture.componentInstance.codigoGenerado()).toBe('');
    expect(fixture.nativeElement.querySelector('app-code-display')).toBeNull();
    fixture.destroy();
  });
  it('oculta el código al caducar y ofrece generar uno nuevo', () => {
    vi.useFakeTimers();
    const fixture = TestBed.createComponent(EnPareja);
    responder(null, {
      ...invitacion,
      expiresAt: new Date(Date.now() + 1000).toISOString(),
      code: 'VIGENTE',
    });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-code-display')).toBeTruthy();
    vi.advanceTimersByTime(1000);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-code-display')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Tu invitación caducó');
    expect(fixture.nativeElement.textContent).toContain('Generar código nuevo');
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
  it('lanza confeti solo con preview correcto y movimiento permitido', async () => {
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
    await vi.dynamicImportSettled();
    expect(confetti).toHaveBeenCalledTimes(1);
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: () => ({ matches: true }),
    });
    page.previsualizar();
    http.expectOne(`${API_URL}/api/invitations/preview`).flush({ inviter: { name: 'B' } });
    await vi.dynamicImportSettled();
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
    expect(fixture.nativeElement.querySelector('#codigo-error').textContent).toContain(
      'Ese código no es válido o ya caducó.',
    );
    expect(fixture.nativeElement.querySelector('#codigo').getAttribute('aria-invalid')).toBe(
      'true',
    );
    expect(document.activeElement).toBe(fixture.nativeElement.querySelector('#codigo'));
    expect(page.incierto()).toBe(false);
    fixture.destroy();
  });
  it('oculta el código si falla la verificación y permite consultarlo de nuevo', async () => {
    const fixture = TestBed.createComponent(EnPareja);
    responder(null, { ...invitacion, code: 'VIGENTE' });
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
    expect(page.error()).toContain('Consulta de nuevo');
    page.cargar();
    responder(null, { ...invitacion, code: 'VIGENTE' });
    expect(page.codigoGenerado()).toBe('VIGENTE');
    fixture.destroy();
  });
  it('copia el código vigente y anuncia Copiado durante dos segundos', async () => {
    vi.useFakeTimers();
    const fixture = TestBed.createComponent(EnPareja);
    responder(null, { ...invitacion, code: 'VIGENTE' });
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    fixture.detectChanges();
    const copia = fixture.componentInstance.copiar();
    responder(null, { ...invitacion, code: 'VIGENTE' });
    await copia;
    fixture.detectChanges();
    expect(writeText).toHaveBeenCalledWith('VIGENTE');
    expect(
      fixture.nativeElement.querySelector('.invitation-actions [aria-live="polite"]').textContent,
    ).toBe('Copiado');
    expect(
      fixture.nativeElement.querySelector('.invitation-actions .btn-primary').textContent,
    ).toContain('Copiado');
    vi.advanceTimersByTime(2000);
    fixture.detectChanges();
    expect(
      fixture.nativeElement.querySelector('.invitation-actions .btn-primary').textContent,
    ).toContain('Copiar código');
    fixture.destroy();
  });
});

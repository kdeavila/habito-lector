import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { API_URL } from '../../core/config';
import { EnPareja } from './en-pareja';

describe('En pareja', () => {
  let http: HttpTestingController;
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EnPareja],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());
  it('muestra el error del código vacío sin enviar la solicitud', () => {
    const fixture = TestBed.createComponent(EnPareja);
    http.expectOne(`${API_URL}/api/links/current`).flush({ link: null });
    http.expectOne(`${API_URL}/api/invitations/current`).flush({ invitation: null });
    fixture.detectChanges();
    fixture.componentInstance.aceptar();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#codigo').getAttribute('aria-invalid')).toBe(
      'true',
    );
    expect(fixture.nativeElement.querySelector('#codigo-error')).toBeTruthy();
    http.expectNone(`${API_URL}/api/invitations/preview`);
  });
  it('solo acepta el código al enviar el formulario', () => {
    const fixture = TestBed.createComponent(EnPareja);
    http.expectOne(`${API_URL}/api/links/current`).flush({ link: null });
    http.expectOne(`${API_URL}/api/invitations/current`).flush({ invitation: null });
    fixture.componentInstance.codigo = '2345-6789-ABCD-EFGH';
    http.expectNone(`${API_URL}/api/invitations/accept`);
    fixture.componentInstance.aceptar();
    const req = http.expectOne(`${API_URL}/api/invitations/accept`);
    expect(req.request.body.code).toBe('23456789ABCDEFGH');
    req.flush('no', { status: 404, statusText: 'No' });
    fixture.destroy();
  });
  it('concentra la información del vínculo en un único bloque', () => {
    const fixture = TestBed.createComponent(EnPareja);
    http.expectOne(`${API_URL}/api/links/current`).flush({ link: null });
    http.expectOne(`${API_URL}/api/invitations/current`).flush({ invitation: null });
    fixture.detectChanges();
    const paneles = fixture.nativeElement.querySelectorAll('.invitation-column');
    const cambios = fixture.nativeElement.querySelector('.changes');
    expect(paneles).toHaveLength(2);
    expect(paneles[0].textContent).toContain('Generar código de invitación');
    expect(paneles[1].textContent).toContain('Aceptar invitación');
    expect(cambios.textContent).toContain('Al vincularse, se une');
    expect(cambios.textContent).toContain('los libros repetidos siguen siendo libros separados');
    expect(paneles[0].textContent).not.toContain('libros repetidos');
  });
  it('acepta el código normalizado directamente', () => {
    const fixture = TestBed.createComponent(EnPareja);
    http.expectOne(`${API_URL}/api/links/current`).flush({ link: null });
    http.expectOne(`${API_URL}/api/invitations/current`).flush({ invitation: null });
    const page = fixture.componentInstance;
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: () => ({ matches: true }),
    });
    page.codigo = '2345-6789 abcd-efgh';
    page.aceptar();
    const req = http.expectOne(`${API_URL}/api/invitations/accept`);
    expect(req.request.body.code).toBe('23456789ABCDEFGH');
    req.flush({ ok: true });
    http
      .expectOne(`${API_URL}/api/links/current`)
      .flush({ link: { id: '1', startedAt: '2026-01-01', partner: { name: 'Ana' } } });
    expect(page.pareja.vinculo()?.partner.name).toBe('Ana');
    fixture.detectChanges();
    http.expectOne(`${API_URL}/api/links/current/overview`).flush({
      overview: {
        link: { id: '1', startedAt: '2026-01-01', partner: { name: 'Ana' } },
        stats: {
          today: '2026-12-28',
          weekStart: '2026-12-28',
          sharedDays: 0,
          combinedReadingDays: 0,
          weekSharedDates: [],
        },
      },
    });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#codigo')).toBeNull();
    expect(fixture.nativeElement.querySelector('app-pareja-vinculada')).toBeTruthy();
    expect(fixture.nativeElement.querySelectorAll('app-tint-panel')).toHaveLength(1);
    expect(fixture.nativeElement.textContent).toContain('Entre los dos suman 0 días lectores.');
  });
  it('valida al salir y al enviar, y refresca las propuestas cuando se guarda', async () => {
    const fixture = TestBed.createComponent(EnPareja);
    const link = { id: '1', startedAt: '2026-12-01', partner: { name: 'Ana' } };
    http.expectOne(`${API_URL}/api/links/current`).flush({ link });
    http.expectOne(`${API_URL}/api/invitations/current`).flush({ invitation: null });
    fixture.detectChanges();
    const url = `${API_URL}/api/links/current/overview`;
    const carga = http.expectOne(url);
    const vista: HTMLElement = fixture.nativeElement;
    expect(vista.querySelectorAll('.sk-avatar')).toHaveLength(2);
    expect(vista.querySelectorAll('.sk-day')).toHaveLength(7);
    const overview = {
      link,
      stats: {
        today: '2026-12-28',
        weekStart: '2026-12-28',
        sharedDays: 0,
        combinedReadingDays: 0,
        weekSharedDates: [],
      },
      activeCelebration: null,
      proposals: [],
      enjoyed: [],
      cancelled: [],
    };
    carga.flush({ overview });
    fixture.detectChanges();
    const proponer = Array.from(vista.querySelectorAll('button')).find((button) =>
      button.textContent?.includes('Proponer celebración'),
    );
    proponer?.click();
    fixture.detectChanges();
    await fixture.whenStable();
    const titulo = vista.querySelector<HTMLInputElement>('#celebracion-titulo')!;
    const meta = vista.querySelector<HTMLInputElement>('#celebracion-meta')!;
    const formulario = vista.querySelector<HTMLFormElement>('app-drawer form')!;
    const escribir = (campo: HTMLInputElement, valor: string) => {
      campo.value = valor;
      campo.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    };
    const enviar = () => {
      formulario.dispatchEvent(new Event('submit', { cancelable: true }));
      fixture.detectChanges();
    };

    titulo.dispatchEvent(new Event('blur'));
    fixture.detectChanges();
    expect(vista.querySelector('#error-titulo')).toBeNull();

    escribir(meta, '366');
    expect(vista.querySelector('#error-meta')).toBeNull();
    meta.dispatchEvent(new Event('blur'));
    fixture.detectChanges();
    expect(vista.querySelector('#error-meta')).toBeTruthy();
    expect(meta.getAttribute('aria-invalid')).toBe('true');
    escribir(meta, '15');
    expect(vista.querySelector('#error-meta')).toBeNull();
    expect(meta.getAttribute('aria-invalid')).toBeNull();

    enviar();
    http.expectNone({ method: 'POST', url: `${API_URL}/api/links/current/celebrations` });
    expect(titulo.getAttribute('aria-describedby')).toBe('error-titulo');
    expect(document.activeElement).toBe(titulo);

    escribir(titulo, 'Visitar una librería');
    expect(vista.querySelector('#error-titulo')).toBeNull();
    enviar();
    const crear = http.expectOne({
      method: 'POST',
      url: `${API_URL}/api/links/current/celebrations`,
    });
    expect(crear.request.body).toEqual({ title: 'Visitar una librería', goalSharedDays: 15 });
    crear.flush({ id: 'propuesta-1' }, { status: 201, statusText: 'Created' });
    http.expectOne(url).flush({
      overview: {
        ...overview,
        proposals: [
          {
            id: 'propuesta-1',
            title: 'Visitar una librería',
            goalSharedDays: 15,
            proposedBy: 'me',
          },
        ],
      },
    });
    fixture.detectChanges();
    expect(vista.querySelector('app-drawer')).toBeNull();
    expect(vista.textContent).toContain('Tu propuesta: Visitar una librería');
  });
  it('conserva el borrador y el foco al pulsar Escape y pide confirmación antes de descartarlo', async () => {
    // El DOM de pruebas no calcula rectángulos. La trampa los usa para excluir controles ocultos.
    const rectangulos = vi
      .spyOn(HTMLElement.prototype, 'getClientRects')
      .mockImplementation(() => ({ length: 1 }) as DOMRectList);
    const fixture = TestBed.createComponent(EnPareja);
    try {
      const link = { id: '1', startedAt: '2026-12-01', partner: { name: 'Ana' } };
      http.expectOne(`${API_URL}/api/links/current`).flush({ link });
      http.expectOne(`${API_URL}/api/invitations/current`).flush({ invitation: null });
      fixture.detectChanges();
      http.expectOne(`${API_URL}/api/links/current/overview`).flush({
        overview: {
          link,
          proposals: [],
          enjoyed: [],
          stats: {
            today: '2026-12-28',
            weekStart: '2026-12-28',
            sharedDays: 0,
            combinedReadingDays: 0,
            weekSharedDates: [],
          },
        },
      });
      fixture.detectChanges();
      const vista: HTMLElement = fixture.nativeElement;
      const boton = Array.from(vista.querySelectorAll('button')).find((elemento) =>
        elemento.textContent?.includes('Proponer celebración'),
      )!;
      const abrir = async () => {
        boton.click();
        fixture.detectChanges();
        await fixture.whenStable();
        const titulo = vista.querySelector<HTMLInputElement>('#celebracion-titulo')!;
        await vi.waitFor(() => expect(document.activeElement).toBe(titulo));
        return titulo;
      };
      const escape = (elemento: Element) =>
        elemento.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
        );

      const limpio = await abrir();
      escape(limpio);
      fixture.detectChanges();
      expect(vista.querySelector('app-drawer')).toBeNull();
      expect(vista.querySelector('app-confirm-dialog')).toBeNull();
      expect(document.activeElement).toBe(boton);

      const titulo = await abrir();
      titulo.value = 'Visitar una librería';
      titulo.dispatchEvent(new Event('input'));
      const cancelar = vista.querySelector<HTMLButtonElement>('app-drawer .cancel')!;
      cancelar.focus();
      const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
      cancelar.dispatchEvent(tab);
      expect(tab.defaultPrevented).toBe(true);
      expect(document.activeElement).toBe(vista.querySelector('app-drawer .close'));

      titulo.focus();
      escape(titulo);
      fixture.detectChanges();
      const seguir = vista.querySelector<HTMLButtonElement>(
        'app-confirm-dialog [data-modal-initial-focus]',
      )!;
      await vi.waitFor(() => expect(document.activeElement).toBe(seguir));
      escape(seguir);
      fixture.detectChanges();
      expect(vista.querySelector('app-confirm-dialog')).toBeNull();
      expect(titulo.value).toBe('Visitar una librería');
      expect(document.activeElement).toBe(titulo);

      vista.querySelector<HTMLDivElement>('app-drawer .backdrop')!.click();
      fixture.detectChanges();
      const descartar = Array.from(
        vista.querySelectorAll<HTMLButtonElement>('app-confirm-dialog button'),
      ).find((elemento) => elemento.textContent?.trim() === 'Descartar')!;
      descartar.click();
      fixture.detectChanges();
      expect(vista.querySelector('app-drawer')).toBeNull();
      expect(document.activeElement).toBe(boton);
    } finally {
      fixture.destroy();
      rectangulos.mockRestore();
    }
  });
  it('anuncia el rechazo solo cuando se confirma y retira la propuesta', () => {
    const fixture = TestBed.createComponent(EnPareja);
    const link = { id: '1', startedAt: '2026-12-01', partner: { name: 'Ana' } };
    http.expectOne(`${API_URL}/api/links/current`).flush({ link });
    http.expectOne(`${API_URL}/api/invitations/current`).flush({ invitation: null });
    fixture.detectChanges();
    const url = `${API_URL}/api/links/current/overview`;
    const overview = {
      link,
      enjoyed: [],
      proposals: [
        { id: 'p1', title: 'Visitar una librería', goalSharedDays: 15, proposedBy: 'partner' },
      ],
      stats: {
        today: '2026-12-28',
        weekStart: '2026-12-28',
        sharedDays: 0,
        combinedReadingDays: 0,
        weekSharedDates: [],
      },
    };
    http.expectOne(url).flush({ overview });
    fixture.detectChanges();
    const vista: HTMLElement = fixture.nativeElement;
    const propuestas = vista.querySelector('[aria-labelledby="proposals-heading"]')!;
    const ahoraNo = Array.from(propuestas.querySelectorAll('button')).find(
      (boton) => boton.textContent?.trim() === 'Ahora no',
    )!;
    ahoraNo.click();
    fixture.detectChanges();
    const confirmar = Array.from(
      vista.querySelectorAll<HTMLButtonElement>('app-confirm-dialog button'),
    ).find((boton) => boton.textContent?.trim() === 'Ahora no')!;
    confirmar.click();
    const rechazo = http.expectOne({
      method: 'PATCH',
      url: `${API_URL}/api/links/current/celebrations/p1/proposal`,
    });
    expect(rechazo.request.body).toEqual({ decision: 'decline' });
    expect(propuestas.querySelector('[role="status"]')?.textContent?.trim()).toBe('');
    rechazo.flush({ ok: true });
    fixture.detectChanges();
    expect(propuestas.querySelector('[role="status"]')?.textContent).toContain(
      'Rechazaste «Visitar una librería».',
    );
    expect(propuestas.querySelector('app-list-row')).toBeNull();
    expect(document.activeElement?.id).toBe('proposals-heading');
    http.expectOne(url).flush({ overview: { ...overview, proposals: [] } });
  });
  it('no muestra un código reemplazado por otra invitación', () => {
    const fixture = TestBed.createComponent(EnPareja);
    http.expectOne(`${API_URL}/api/links/current`).flush({ link: null });
    http.expectOne(`${API_URL}/api/invitations/current`).flush({ invitation: null });
    const page = fixture.componentInstance;
    page.generar();
    http.expectOne(`${API_URL}/api/invitations`).flush({
      invitation: { id: '1', code: 'SECRETO', createdAt: '2026-01-01', expiresAt: '2027-01-01' },
    });
    http
      .expectOne(`${API_URL}/api/invitations/current`)
      .flush({ invitation: { id: '2', createdAt: '2026-01-01', expiresAt: '2027-01-01' } });
    expect(page.codigoGenerado()).toBe('');
    expect(page.error()).toContain('No se pudo confirmar');
  });
});

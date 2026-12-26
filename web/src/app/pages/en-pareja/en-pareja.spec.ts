import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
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
    fixture.componentInstance.previsualizar();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('#codigo').getAttribute('aria-invalid')).toBe(
      'true',
    );
    expect(fixture.nativeElement.querySelector('#codigo-error')).toBeTruthy();
    http.expectNone(`${API_URL}/api/invitations/preview`);
  });
  it('concentra la información del vínculo en un único bloque', () => {
    const fixture = TestBed.createComponent(EnPareja);
    http.expectOne(`${API_URL}/api/links/current`).flush({ link: null });
    http.expectOne(`${API_URL}/api/invitations/current`).flush({ invitation: null });
    fixture.detectChanges();
    const paneles = fixture.nativeElement.querySelectorAll('app-tint-panel');
    const cambios = fixture.nativeElement.querySelector('.changes');
    expect(paneles).toHaveLength(2);
    expect(paneles[0].textContent).toContain('Generar código de invitación');
    expect(paneles[1].textContent).toContain('Aceptar invitación');
    expect(cambios.textContent).toContain('Qué cambia al vincularse');
    expect(cambios.textContent).toContain('Los libros repetidos siguen siendo libros separados.');
    expect(paneles[0].textContent).not.toContain('Los libros repetidos');
  });
  it('confirma el código previsualizado y no otro modificado después', () => {
    const fixture = TestBed.createComponent(EnPareja);
    http.expectOne(`${API_URL}/api/links/current`).flush({ link: null });
    http.expectOne(`${API_URL}/api/invitations/current`).flush({ invitation: null });
    const page = fixture.componentInstance;
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: () => ({ matches: true }),
    });
    page.codigo = '2345-6789 abcd-efgh';
    page.previsualizar();
    const preview = http.expectOne(`${API_URL}/api/invitations/preview`);
    expect(preview.request.body.code).toBe('23456789ABCDEFGH');
    preview.flush({ inviter: { name: 'Ana' } });
    page.codigo = 'OTRO';
    page.aceptar();
    const req = http.expectOne(`${API_URL}/api/invitations/accept`);
    expect(req.request.body.code).toBe('23456789ABCDEFGH');
    req.flush({ ok: true });
    http
      .expectOne(`${API_URL}/api/links/current`)
      .flush({ link: { id: '1', startedAt: '2026-01-01', partner: { name: 'Ana' } } });
    expect(page.pareja.vinculo()?.partner.name).toBe('Ana');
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

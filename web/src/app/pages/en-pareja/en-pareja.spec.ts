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
  it('informa al invitante sobre la visibilidad y la desvinculación antes de generar un código', () => {
    const fixture = TestBed.createComponent(EnPareja);
    http.expectOne(`${API_URL}/api/links/current`).flush({ link: null });
    http.expectOne(`${API_URL}/api/invitations/current`).flush({ invitation: null });
    fixture.detectChanges();
    const card = fixture.nativeElement.querySelector('.grid .card') as HTMLElement;
    expect(card.textContent).toContain('ambos podrán ver y editar los libros');
    expect(card.textContent).toContain(
      'Los estados, el archivo, las sesiones y las notas son privados',
    );
    expect(card.textContent).toContain('no es posible desvincularse');
    expect(card.querySelector('button')?.textContent).toContain('Generar código');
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
    page.codigo = '2345-6789-ABCD-EFGH';
    page.previsualizar();
    http.expectOne(`${API_URL}/api/invitations/preview`).flush({ inviter: { name: 'Ana' } });
    page.codigo = 'OTRO';
    page.aceptar();
    const req = http.expectOne(`${API_URL}/api/invitations/accept`);
    expect(req.request.body.code).toBe('2345-6789-ABCD-EFGH');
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

import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../../core/config';
import { Accompaniment } from './accompaniment';
describe('Acompañamiento', () => {
  it('cierra el chip durante la sesión y conserva el cierre al recrearlo', () => {
    sessionStorage.removeItem('habito-acompanamiento-cerrado');
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const http = TestBed.inject(HttpTestingController),
      f = TestBed.createComponent(Accompaniment);
    http
      .expectOne(`${API_URL}/api/accompaniment`)
      .flush({ enabled: true, showStreaks: true, pausedAt: null, suggestion: 'return-7' });
    f.detectChanges();
    expect(f.nativeElement.textContent).toContain('Tu próxima lectura te espera cuando quieras.');
    f.nativeElement.querySelector('[aria-label="Cerrar sugerencia"]').click();
    f.detectChanges();
    expect(f.nativeElement.querySelector('.suggestion')).toBeNull();
    f.destroy();
    const next = TestBed.createComponent(Accompaniment);
    http
      .expectOne(`${API_URL}/api/accompaniment`)
      .flush({ enabled: true, showStreaks: true, pausedAt: null, suggestion: 'return-7' });
    next.detectChanges();
    expect(next.nativeElement.querySelector('.suggestion')).toBeNull();
    next.destroy();
    sessionStorage.removeItem('habito-acompanamiento-cerrado');
    http.verify();
  });
});

describe('Preferencia de sugerencias', () => {
  it('mantiene el cambio como borrador y permite descartarlo o guardarlo', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const http = TestBed.inject(HttpTestingController),
      fixture = TestBed.createComponent(Accompaniment),
      component = fixture.componentInstance;
    http
      .expectOne(`${API_URL}/api/accompaniment`)
      .flush({ enabled: true, showStreaks: true, pausedAt: null, suggestion: null });
    component.toggle();
    expect(component.draft()).toBe(false);
    expect(component.changed()).toBe(true);
    http.expectNone((r) => r.method === 'PATCH');
    component.discard();
    expect(component.draft()).toBe(true);
    expect(component.changed()).toBe(false);
    component.toggle();
    component.save().subscribe();
    const request = http.expectOne(`${API_URL}/api/accompaniment`);
    expect(request.request.body).toEqual({ enabled: false, showStreaks: true });
    request.flush({ enabled: false, showStreaks: true, pausedAt: null, suggestion: null });
    expect(component.changed()).toBe(false);
    fixture.destroy();
    http.verify();
  });
});

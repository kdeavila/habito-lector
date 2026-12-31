import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../../../core/config';
import { Conflictos } from './conflictos';

describe('Conflictos de libros', () => {
 it('envía las versiones comparadas y refresca ante una resolución desactualizada', () => {
 TestBed.configureTestingModule({providers:[provideHttpClient(),provideHttpClientTesting()]});
 const fixture=TestBed.createComponent(Conflictos), c=fixture.componentInstance;
 const http=TestBed.inject(HttpTestingController);
 const mine={id:'a',title:'Libro',author:'Autor',coverUrl:null,totalPages:100};
 const partner={...mine,id:'b',totalPages:200};
 const conflicto={origin_id:'origen',mine,partner};
 http.expectOne(`${API_URL}/api/book-conflicts`).flush({conflicts:[conflicto]});
 c.revisar(conflicto); c.elegido.set(partner); c.guardar();
 const request=http.expectOne(`${API_URL}/api/book-conflicts/origen/resolve`);
 expect(request.request.body).toEqual({selectedId:'b',mine,partner});
 request.flush({}, {status:409,statusText:'Conflict'});
 expect(c.actual()).toBeNull();
 expect(c.error()).toContain('Las versiones cambiaron');
 http.expectOne(`${API_URL}/api/book-conflicts`).flush({conflicts:[]});
 expect(c.pendientes()).toHaveLength(0);
 http.verify(); fixture.destroy();
 });
});

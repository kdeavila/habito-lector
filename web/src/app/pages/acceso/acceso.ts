import { Icon } from '../../ui/icon/icon';
import { FormError } from '../../ui/form-error/form-error';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { SessionService } from '../../core/session.service';
import { BookCover } from '../../ui/book-cover/book-cover';

@Component({
  selector: 'app-acceso',
  imports: [Icon, FormsModule, BookCover, FormError],
  templateUrl: './acceso.html',
  styleUrl: './acceso.css',
})
export class Acceso {
  private readonly sesion = inject(SessionService);
  private readonly router = inject(Router);
  readonly creando = signal(false);
  readonly mostrando = signal(false);
  readonly enviando = signal(false);
  readonly error = signal('');
  nombre = '';
  correo = '';
  clave = '';

  alternar(): void {
    if (this.enviando()) return;
    this.creando.update((valor) => !valor);
    this.error.set('');
    this.mostrando.set(false);
  }

  enviar(): void {
    if (this.enviando()) return;
    if (
      (this.creando() && !this.nombre.trim()) ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.correo.trim()) ||
      !this.clave
    ) {
      this.error.set('Revisa el correo y completa todos los campos.');
      return;
    }
    this.error.set('');
    this.enviando.set(true);
    const peticion = this.creando()
      ? this.sesion.crearCuenta(this.nombre.trim(), this.correo.trim(), this.clave)
      : this.sesion.iniciarSesion(this.correo.trim(), this.clave);
    peticion.pipe(finalize(() => this.enviando.set(false))).subscribe((resultado) => {
      if (resultado.ok) void this.router.navigateByUrl('/inicio');
      else this.error.set(resultado.error);
    });
  }
}

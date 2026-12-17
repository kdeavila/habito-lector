import { Component } from '@angular/core';
import { PageHeader } from '../../ui/page-header/page-header';

const styles = `app-page-header { --page-header-title-line-height: 1.2; --page-header-subtitle-margin: 16px 0 0; }`;
@Component({
  selector: 'app-en-pareja',
  imports: [PageHeader],
  template: '<app-page-header title="En pareja" subtitle="Próximamente." />',
  styles,
})
export class EnPareja {}
@Component({
  selector: 'app-duelos',
  imports: [PageHeader],
  template: '<app-page-header title="Duelos" subtitle="Próximamente." />',
  styles,
})
export class Duelos {}
@Component({
  selector: 'app-configuracion',
  imports: [PageHeader],
  template: '<app-page-header title="Configuración" subtitle="Próximamente." />',
  styles,
})
export class Configuracion {}

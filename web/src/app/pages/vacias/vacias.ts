import { Component } from '@angular/core';
import { PageHeader } from '../../ui/page-header/page-header';

@Component({
  selector: 'app-duelos',
  imports: [PageHeader],
  template: '<app-page-header title="Duelos" subtitle="Próximamente." />',
})
export class Duelos {}
@Component({
  selector: 'app-configuracion',
  imports: [PageHeader],
  template: '<app-page-header title="Configuración" subtitle="Próximamente." />',
})
export class Configuracion {}

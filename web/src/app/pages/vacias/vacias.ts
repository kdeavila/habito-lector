import { Component } from '@angular/core';

const styles = `h1 { margin: 0; font: 400 34px/1.2 var(--font-serif); letter-spacing: 0; } p { margin: 16px 0 0; color: var(--color-muted); }`;
@Component({ selector: 'app-inicio', template: '<h1>Inicio</h1><p>Próximamente.</p>', styles })
export class Inicio {}
@Component({ selector: 'app-biblioteca', template: '<h1>Biblioteca</h1><p>Próximamente.</p>', styles })
export class Biblioteca {}
@Component({ selector: 'app-mi-actividad', template: '<h1>Mi actividad</h1><p>Próximamente.</p>', styles })
export class MiActividad {}
@Component({ selector: 'app-logros', template: '<h1>Logros</h1><p>Próximamente.</p>', styles })
export class Logros {}
@Component({ selector: 'app-en-pareja', template: '<h1>En pareja</h1><p>Próximamente.</p>', styles })
export class EnPareja {}
@Component({ selector: 'app-duelos', template: '<h1>Duelos</h1><p>Próximamente.</p>', styles })
export class Duelos {}
@Component({ selector: 'app-configuracion', template: '<h1>Configuración</h1><p>Próximamente.</p>', styles })
export class Configuracion {}

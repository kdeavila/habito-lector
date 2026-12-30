import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

const ICONOS = {
  inicio: 'home',
  biblioteca: 'book',
  actividad: 'calendar',
  logros: 'star',
  pareja: 'users',
  duelos: 'sparkles',
  configuracion: 'adjustments-horizontal',
  atras: 'arrow-left',
  anterior: 'chevron-left',
  siguiente: 'chevron-right',
  buscar: 'search',
  opciones: 'dots',
  agregar: 'plus',
  contraer: 'minus',
  cerrar: 'x',
  hecho: 'check',
  copiar: 'copy',
  archivar: 'archive',
  editar: 'pencil',
  eliminar: 'trash',
  privacidad: 'eye',
  candado: 'lock',
  aviso: 'alert-circle',
} as const;

export type IconName = keyof typeof ICONOS;

@Component({
  selector: 'app-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    'aria-hidden': 'true',
    '[style.--icono-imagen]': 'imagen()',
    '[style.--icono-tamano]': 'tamano() + "px"',
  },
  template: '',
  styles: `
    :host {
      display: inline-block;
      flex: none;
      inline-size: var(--icono-tamano);
      block-size: var(--icono-tamano);
      background-color: currentColor;
      mask: var(--icono-imagen) center / contain no-repeat;
    }
    @media (forced-colors: active) {
      :host {
        forced-color-adjust: none;
      }
    }
  `,
})
export class Icon {
  readonly nombre = input.required<IconName>();
  readonly tamano = input(20);
  protected readonly imagen = computed(() => `url("/iconos/${ICONOS[this.nombre()]}.svg")`);
}

import { Component, input } from '@angular/core';
import { EstadoSello } from '../../pages/inicio/fechas';
@Component({
  selector: 'app-stamp',
  template: `<span
    class="stamp"
    [class]="estado()"
    [style.transform]="estado() === 'leido' ? 'rotate(' + rotacion() + 'deg)' : null"
    [attr.aria-label]="etiqueta()"
    ><ng-content />{{ dia() }}</span
  >`,
  styles: `
    :host {
      display: inline-flex;
    }
    .stamp {
      width: 48px;
      height: 48px;
      display: grid;
      place-items: center;
      border: 2px solid transparent;
      border-radius: 50%;
      font-size: var(--text-ui);
      font-weight: 600;
      color: var(--color-muted);
    }
    .leido {
      border-color: var(--color-primary);
      box-shadow:
        inset 0 0 0 4px #fff,
        inset 0 0 0 5px var(--color-primary);
      color: var(--color-ink);
    }
    .hoy {
      border: 2px dashed var(--color-primary-text);
      color: var(--color-primary-text);
    }
    .futuro {
      color: var(--color-muted);
    }
  `,
})
export class Stamp {
  readonly dia = input.required<number>();
  readonly estado = input.required<EstadoSello>();
  readonly rotacion = input(0);
  readonly etiqueta = input('');
}

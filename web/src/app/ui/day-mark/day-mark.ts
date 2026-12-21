import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
export type DayState = 'read' | 'none' | 'today' | 'future';
export function dayState(fecha: string, hoy: string, leido: boolean): DayState {
  if (leido) return 'read';
  if (fecha === hoy) return 'today';
  return fecha > hoy ? 'future' : 'none';
}
export function puntosDia(colores: readonly string[]) {
  return { visibles: colores.slice(0, 3), extra: Math.max(0, colores.length - 3) };
}
@Component({
  selector: 'app-day-mark',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span
      class="mark"
      [class]="variant() + ' ' + state()"
      [attr.aria-label]="etiqueta() || null"
      >{{ dia() }}<ng-content
    /></span>
    @if (variant() === 'calendar' && colores().length) {
      <span class="dots" aria-hidden="true">
        @for (color of puntos().visibles; track $index) {
          <i [style.background]="color"></i>
        }
        @if (puntos().extra) {
          +{{ puntos().extra }}
        }
      </span>
    }`,
  styles: `
    :host {
      display: inline-grid;
      justify-items: center;
      min-width: 0;
      max-width: 100%;
    }
    .mark {
      display: grid;
      place-content: center;
      text-align: center;
      max-width: 100%;
      aspect-ratio: 1;
      border-radius: var(--radius-pill);
      color: var(--color-muted);
      font: 600 var(--text-ui)/1 var(--font-sans);
    }
    .week {
      width: 44px;
    }
    .calendar {
      width: 48px;
    }
    .big {
      width: 168px;
      outline: 2px solid var(--color-mint);
      outline-offset: 12px;
      transform: rotate(-6deg);
      font: 400 var(--text-numeral)/1 var(--font-serif);
    }
    .progress {
      width: 30px;
    }
    .read {
      background: var(--color-primary);
      color: var(--color-on-primary);
    }
    .today {
      border: 2px dashed var(--color-primary);
    }
    .none {
      background: var(--color-surface);
    }
    .dots {
      display: flex;
      align-items: center;
      gap: 3px;
      font-size: var(--text-tiny);
    }
    i {
      width: 6px;
      height: 6px;
      border-radius: var(--radius-pill);
    }
  `,
})
export class DayMark {
  readonly variant = input<'week' | 'calendar' | 'big' | 'progress'>('week');
  readonly state = input.required<DayState>();
  readonly dia = input<number | string>('');
  readonly etiqueta = input('');
  readonly colores = input<readonly string[]>([]);
  readonly puntos = computed(() => puntosDia(this.colores()));
}

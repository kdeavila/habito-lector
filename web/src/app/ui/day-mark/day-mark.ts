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
  template: `
    @if (variant() === 'big') {
      <span class="seal">
        <span class="mark big" [class]="state()">
          <ng-content />{{ dia() }}
          <small>{{ mes() }}</small>
        </span>
        @for (color of sealPoints; track color) {
          <i
            class="seal-point pop"
            aria-hidden="true"
            [style.--i]="$index"
            [style.background]="color"
          ></i>
        }
      </span>
    } @else {
      <span
        class="mark"
        [class]="variant() + ' ' + state()"
        [class.selected]="selected()"
        [attr.aria-label]="etiqueta() || null"
        >{{ dia() }}</span
      >
    }
    @if (variant() === 'calendar' && colores().length) {
      <span class="dots" aria-hidden="true">
        @for (color of puntos().visibles; track $index) {
          <i [style.background]="color"></i>
        }
        @if (puntos().extra) {
          <span class="dot-count">+{{ puntos().extra }}</span>
        }
      </span>
    }
  `,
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
      width: var(--week-day-size, 44px);
    }
    .week.none {
      border: 1px solid var(--week-empty-border, transparent);
    }
    .calendar {
      width: var(--calendar-day-size, 44px);
    }
    .calendar.none {
      background: var(--color-sage);
      color: var(--color-ink-soft);
    }
    .calendar.future {
      color: var(--color-faint);
    }
    .calendar.selected:not(.read) {
      background: var(--color-mint);
      color: var(--color-primary);
    }
    .calendar.selected.read {
      background: color-mix(in srgb, var(--color-primary) 82%, var(--color-ink));
    }
    .seal {
      display: grid;
      place-items: center;
      position: relative;
      width: min(196px, 100%);
      aspect-ratio: 1;
    }
    .seal-point {
      position: absolute;
      width: 8px;
      height: 8px;
      border-radius: var(--radius-pill);
    }
    .seal-point:nth-of-type(1) {
      top: 5%;
      left: 14%;
    }
    .seal-point:nth-of-type(2) {
      top: 3%;
      right: 20%;
    }
    .seal-point:nth-of-type(3) {
      top: 24%;
      right: 0;
    }
    .seal-point:nth-of-type(4) {
      bottom: 18%;
      right: 3%;
    }
    .seal-point:nth-of-type(5) {
      bottom: 3%;
      left: 25%;
    }
    .seal-point:nth-of-type(6) {
      bottom: 26%;
      left: 0;
    }
    .big {
      width: min(168px, 86%);
      outline: 2px solid var(--color-seal-ring);
      outline-offset: 12px;
      transform: rotate(-6deg);
      font: 400 var(--text-seal)/1 var(--font-serif);
    }
    .big small {
      color: var(--color-seal-month);
      font: 600 var(--text-caption)/1.4 var(--font-sans);
      letter-spacing: 0.12em;
    }
    :host:has(.seal) {
      display: grid;
      width: min(196px, 100%);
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
      display: inline-grid;
      grid-auto-flow: column;
      grid-auto-columns: max-content;
      inline-size: max-content;
      align-items: center;
      column-gap: 3px;
      min-height: 12px;
      margin-top: 4px;
      font-size: var(--text-tiny);
      line-height: 1;
    }
    .dots i {
      width: 6px;
      height: 6px;
      border-radius: var(--radius-pill);
    }
    .dot-count {
      white-space: nowrap;
    }
  `,
})
export class DayMark {
  readonly sealPoints = [
    'var(--color-butter-dot)',
    'var(--color-lilac-dot)',
    'var(--color-primary)',
    'var(--color-sky-dot)',
    'var(--color-blush-ink)',
    'var(--color-sky-ink)',
  ];
  readonly selected = input(false);
  readonly mes = input('');
  readonly variant = input<'week' | 'calendar' | 'big' | 'progress'>('week');
  readonly state = input.required<DayState>();
  readonly dia = input<number | string>('');
  readonly etiqueta = input('');
  readonly colores = input<readonly string[]>([]);
  readonly puntos = computed(() => puntosDia(this.colores()));
}

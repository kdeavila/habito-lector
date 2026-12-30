import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

@Component({
  selector: 'app-option-cards',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div role="group" [attr.aria-label]="label()" [class.stacked]="stacked()">
    @for (item of options(); track item.fecha) {
      <button
        type="button"
        [attr.aria-pressed]="value() === item.fecha"
        [disabled]="disabled()"
        (click)="choose.emit(item.fecha)"
      >
        {{ item.etiqueta }}<small>{{ item.detalle }}</small>
      </button>
    }
  </div>`,
  styles: `
    div {
      display: flex;
      gap: 8px;
    }
    button {
      flex: 1;
      min-width: 0;
      min-height: 64px;
      cursor: pointer;
      border: 1px solid var(--color-control-border);
      border-radius: var(--radius-control);
      font-size: var(--text-ui);
    }
    .stacked {
      flex-direction: column;
    }
    .stacked button {
      flex: none;
      padding: calc(var(--spacing) * 3) calc(var(--spacing) * 4);
      text-align: start;
      font-weight: 600;
    }
    .stacked small {
      font-weight: 400;
      color: var(--color-muted);
    }
    button[aria-pressed='true'] {
      border: 2px solid var(--color-primary);
      background: var(--color-mint);
    }
    small {
      display: block;
      font-size: var(--text-caption);
    }
  `,
})
export class OptionCards<T extends string> {
  readonly stacked = input(false);
  readonly disabled = input(false);
  readonly label = input.required<string>();
  readonly options = input.required<readonly { fecha: T; etiqueta: string; detalle: string }[]>();
  readonly value = input.required<T>();
  readonly choose = output<T>();
}

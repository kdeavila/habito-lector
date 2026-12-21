import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

@Component({
  selector: 'app-filter-pills',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div role="group" aria-label="Filtrar por mi estado">
    @for (item of options(); track item.id) {
      <button
        type="button"
        [attr.aria-pressed]="value() === item.id"
        (click)="choose.emit(item.id)"
      >
        @if (item.id !== 'todos') {
          <i aria-hidden="true" [class]="item.id"></i>
        }
        {{ item.label }}
      </button>
    }
  </div>`,
  styles: `
    div {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
    }
    button {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 7px 13px;
      border: 1px solid var(--color-border);
      border-radius: var(--radius-pill);
      font-size: var(--text-small);
      cursor: pointer;
    }
    button[aria-pressed='true'] {
      background: var(--color-primary);
      color: var(--color-on-primary);
      border-color: var(--color-primary);
    }
    i {
      width: 6px;
      height: 6px;
      border-radius: var(--radius-pill);
      background: var(--color-muted);
    }
    .leyendo {
      background: var(--color-primary);
    }
    .por_leer {
      background: var(--color-sky-dot);
    }
    .terminado {
      background: var(--color-butter-dot);
    }
    .en_pausa {
      background: var(--color-lilac-dot);
    }
    button[aria-pressed='true'] i {
      background: currentColor;
    }
  `,
})
export class FilterPills<T extends string> {
  readonly options = input.required<readonly { id: T; label: string }[]>();
  readonly value = input.required<T>();
  readonly choose = output<T>();
}

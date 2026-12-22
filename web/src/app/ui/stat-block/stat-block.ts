import { ChangeDetectionStrategy, Component, booleanAttribute, input } from '@angular/core';

@Component({
  selector: 'app-stat-block',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div [class]="tone()">
    <strong [class.stacked]="stacked()">{{ value() }}</strong> {{ label() }}
  </div>`,
  styles: `
    strong {
      font: 400 var(--text-numeral)/1 var(--font-serif);
      letter-spacing: -0.01em;
    }
    .stacked {
      display: block;
    }
    div {
      font-size: var(--text-small);
    }
    .mint {
      color: var(--color-forest-deep);
    }
    .butter {
      color: var(--color-butter-ink);
    }
    .sky {
      color: var(--color-sky-ink);
    }
  `,
})
export class StatBlock {
  readonly stacked = input(false, { transform: booleanAttribute });
  readonly value = input.required<number>();
  readonly label = input.required<string>();
  readonly tone = input<'mint' | 'butter' | 'sky' | 'neutral'>('neutral');
}

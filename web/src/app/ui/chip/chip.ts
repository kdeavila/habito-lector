import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-chip',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span [class]="tone()"><ng-content /></span>`,
  styles: `
    :host {
      display: inline-flex;
    }
    span {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: var(--chip-padding, 4px 10px);
      border-radius: var(--radius-pill);
      font-size: var(--text-caption);
      font-weight: 600;
    }
    .mint {
      background: var(--color-mint);
      color: var(--color-forest-deep);
    }
    .sky {
      background: var(--color-sky);
      color: var(--color-sky-ink);
    }
    .butter {
      background: var(--color-butter);
      color: var(--color-butter-ink);
    }
    .lilac {
      background: var(--color-lilac);
      color: var(--color-lilac-ink);
    }
    .blush {
      background: var(--color-blush);
      color: var(--color-blush-ink);
    }
    .neutral {
      background: var(--color-sage);
      color: var(--color-muted);
    }
    .white {
      background: var(--color-surface);
      color: var(--color-ink);
    }
  `,
})
export class Chip {
  readonly tone = input<'mint' | 'sky' | 'butter' | 'lilac' | 'blush' | 'neutral' | 'white'>(
    'neutral',
  );
}

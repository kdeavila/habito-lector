import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-tint-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<section [class]="tone()"><ng-content /></section>`,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
    section {
      height: 100%;
      border-radius: var(--radius-panel);
      padding: clamp(20px, 2.2vw, 32px);
    }
    .mint {
      background: var(--color-mint);
      color: var(--color-forest-deep);
    }
    .butter {
      background: var(--color-butter);
      color: var(--color-butter-ink);
    }
    .sky {
      background: var(--color-sky);
      color: var(--color-sky-ink);
    }
  `,
})
export class TintPanel {
  readonly tone = input<'mint' | 'sky' | 'butter'>('mint');
}

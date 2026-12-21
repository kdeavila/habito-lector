import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-list-row',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div>
      <strong>{{ title() }}</strong>
      <p>{{ meta() }}</p>
    </div>
    <ng-content />`,
  styles: `
    :host {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
      padding: 16px 0;
      border-bottom: 1px solid var(--color-hairline);
    }
    strong {
      font: 400 var(--text-card)/1.2 var(--font-serif);
    }
    p {
      color: var(--color-muted);
      font-size: var(--text-small);
    }
  `,
})
export class ListRow {
  readonly title = input.required<string>();
  readonly meta = input('');
}

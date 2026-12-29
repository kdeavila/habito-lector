import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-list-row',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<article>
    <ng-content select="[leading]" />
    <div class="content">
      <h3>{{ title() }}</h3>
      @if (meta()) {
        <p>{{ meta() }}</p>
      }
      <ng-content />
    </div>
    <ng-content select="[actions]" />
  </article>`,
  styles: `
    :host {
      display: block;
    }
    article {
      display: flex;
      flex-wrap: var(--list-row-wrap, nowrap);
      align-items: flex-start;
      gap: 14px;
      padding: 18px 0;
      border-block-start: var(--list-row-divider, 1px solid var(--color-hairline));
    }
    .content {
      flex: 1;
      min-width: 0;
    }
    h3 {
      overflow-wrap: anywhere;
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

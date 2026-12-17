import { Component, input } from '@angular/core';

@Component({
  selector: 'app-page-header',
  template: `<header [style.align-items]="actionsAlign()">
    <div>
      <h1>{{ title() }}</h1>
      @if (subtitle()) {
        <p>{{ subtitle() }}</p>
      }
    </div>
    <ng-content select="[actions]" />
  </header>`,
  styles: `
    :host {
      display: block;
    }
    header {
      display: flex;
      justify-content: space-between;
      gap: 24px;
      flex-wrap: var(--page-header-wrap, nowrap);
    }
    h1 {
      margin: 0;
      font: 400 var(--text-title)/var(--page-header-title-line-height, 1.15) var(--font-serif);
      letter-spacing: 0;
    }
    p {
      max-width: var(--page-header-subtitle-width, none);
      margin: var(--page-header-subtitle-margin, 10px 0 0);
      color: var(--color-muted);
      line-height: var(--page-header-subtitle-line-height, inherit);
    }
  `,
})
export class PageHeader {
  readonly title = input.required<string>();
  readonly subtitle = input('');
  readonly actionsAlign = input<'start' | 'end'>('end');
}

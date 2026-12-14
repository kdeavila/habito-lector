import { Component, input } from '@angular/core';

@Component({
  selector: 'app-book-cover',
  template: `<div class="book" aria-hidden="true">
    <ng-content select="[book-art]" />
    <div class="spine"></div>
    <span class="author">{{ autor() }}</span>
    <span class="title">{{ titulo() }}</span>
    <span class="rule"></span><span class="bookmark"></span>
  </div>`,
  styles: `
    :host { display: block; }
    .book { position: relative; width: 230px; height: 328px; border-radius: 6px 14px 14px 6px; background: #2f4a3a; transform: rotate(-3deg); box-shadow: var(--shadow-book); text-align: left; }
    .spine { position: absolute; inset: 0 auto 0 0; width: 15px; background: #243b2e; border-radius: 6px 0 0 6px; }
    .author { position: absolute; top: 40px; left: 36px; color: #f4e9d6; font-size: 11px; font-weight: 600; letter-spacing: .1em; text-transform: uppercase; }
    .title { position: absolute; top: 105px; left: 36px; max-width: 160px; color: #fff8f1; font: 400 32px/1.12 var(--font-serif); letter-spacing: 0; }
    .rule { position: absolute; bottom: 38px; left: 36px; width: 44px; height: 2px; background: #e8b06a; }
    .bookmark { position: absolute; right: 31px; bottom: -26px; width: 22px; height: 74px; background: var(--color-primary); clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 82%, 0 100%); }
  `,
})
export class BookCover {
  readonly titulo = input.required<string>();
  readonly autor = input.required<string>();
}

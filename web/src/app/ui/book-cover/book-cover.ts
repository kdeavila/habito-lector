import { Component, computed, input, signal } from '@angular/core';

@Component({
  selector: 'app-book-cover',
  template: `<div
    class="book"
    [class.catalog]="catalogo()"
    [class.hero]="variante() === 'hero'"
    [style.--cover]="colores()[0]"
    [style.--spine]="colores()[1]"
    aria-hidden="true"
  >
    <ng-content select="[book-art]" />
    @if ((catalogo() || variante() === 'hero') && url() && fallo() !== url()) {
      <img [src]="url()" alt="" (error)="fallo.set(url())" />
    } @else {
      <div class="spine"></div>
      <span class="author">{{ autor() }}</span
      ><span class="title">{{ titulo() }}</span
      ><span class="rule"></span>
    }
    @if (!catalogo() && marcapaginas()) {
      <span class="bookmark"></span>
    }
  </div>`,
  styles: `
    :host {
      display: block;
    }
    .book {
      position: relative;
      width: 230px;
      height: 328px;
      border-radius: 6px 14px 14px 6px;
      background: #2f4a3a;
      transform: rotate(-3deg);
      box-shadow: var(--shadow-book);
      text-align: left;
    }
    .spine {
      position: absolute;
      inset: 0 auto 0 0;
      width: 15px;
      background: #243b2e;
      border-radius: 6px 0 0 6px;
    }
    .author {
      position: absolute;
      top: 40px;
      left: 36px;
      color: #f4e9d6;
      font-size: 11px;
      font-weight: 600;
      letter-spacing: 0.1em;
      text-transform: uppercase;
    }
    .title {
      position: absolute;
      top: 105px;
      left: 36px;
      max-width: 160px;
      color: #fff8f1;
      font: 400 32px/1.12 var(--font-serif);
      letter-spacing: 0;
    }
    .rule {
      position: absolute;
      bottom: 38px;
      left: 36px;
      width: 44px;
      height: 2px;
      background: #e8b06a;
    }
    .bookmark {
      position: absolute;
      right: 31px;
      bottom: -26px;
      width: 22px;
      height: 74px;
      background: var(--color-primary);
      clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 82%, 0 100%);
    }
    .book.catalog {
      width: 100%;
      height: auto;
      aspect-ratio: 2/3;
      border-radius: 4px 10px 10px 4px;
      background: var(--cover);
      transform: none;
      overflow: hidden;
    }
    .catalog img,
    .hero img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      border-radius: inherit;
    }
    .book.hero {
      width: 250px;
      height: 356px;
    }
    .catalog .spine {
      width: 6%;
      background: var(--spine);
    }
    .catalog .author {
      top: 9%;
      left: 14%;
      right: 14%;
      font-size: 10px;
    }
    .catalog .title {
      top: 31%;
      left: 14%;
      right: 10%;
      max-width: none;
      font-size: clamp(16px, 1.55vw, 23px);
      overflow-wrap: anywhere;
    }
    .catalog .rule {
      bottom: 9%;
      left: 14%;
      width: 17%;
    }
  `,
})
export class BookCover {
  readonly titulo = input.required<string>();
  readonly autor = input.required<string>();
  readonly catalogo = input(false);
  readonly url = input<string | null>(null);
  readonly variante = input<'acceso' | 'hero'>('acceso');
  readonly marcapaginas = input(true);
  readonly fallo = signal<string | null>(null);
  readonly colores = computed(() => {
    const paleta = [
      ['#2f4a3a', '#243b2e'],
      ['#6b2d2d', '#542222'],
      ['#2b3a55', '#212d44'],
      ['#8a6a2e', '#6e5424'],
      ['#3f4a48', '#2f3836'],
      ['#5a3b5e', '#452e48'],
    ];
    let hash = 0;
    for (const letra of this.titulo()) hash = (Math.imul(hash, 31) + letra.codePointAt(0)!) >>> 0;
    return paleta[hash % paleta.length];
  });
}

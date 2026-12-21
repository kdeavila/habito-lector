import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
const PALETAS = [
  ['#1F6F6B', '#F2C14E', 'sol'],
  ['#B93A5F', '#FDE4EA', 'arco'],
  ['#35407A', '#C9C2F0', 'luna'],
  ['#3A76AB', '#FFE08A', 'estrella'],
  ['#2C6B4F', '#8FCFA8', 'anillos'],
  ['#7A5CB5', '#E3D9FA', 'barras'],
] as const;
export function paletaPortada(titulo: string) {
  let hash = 0;
  for (const letra of titulo) hash = (Math.imul(hash, 31) + letra.codePointAt(0)!) >>> 0;
  return PALETAS[hash % PALETAS.length];
}
@Component({
  selector: 'app-book-cover',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[style.width.px]': 'widthPx()' },
  template: `<div
    class="book"
    aria-hidden="true"
    [style.background]="colores()[0]"
    [style.--accent]="colores()[1]"
  >
    @if (url() && fallo() !== url()) {
      <img [src]="url()" alt="" (error)="fallo.set(url())" />
    } @else {
      <div class="motif">
        <ng-content select="[book-art]"><i [class]="colores()[2]"></i></ng-content>
      </div>
      @if (variante() !== 'mini') {
        <span>{{ autor() }}</span
        ><strong>{{ titulo() }}</strong>
      }
    }
  </div>`,
  styles: `
    :host {
      display: block;
      min-width: 0;
      max-width: 100%;
    }
    .book {
      position: relative;
      aspect-ratio: 2/3;
      container-type: inline-size;
      overflow: hidden;
      border-radius: var(--radius-cover);
      box-shadow: var(--shadow-cover);
      color: var(--color-on-primary);
      text-align: left;
    }
    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    span,
    strong {
      position: relative;
      display: block;
      margin-inline: 12%;
      overflow-wrap: anywhere;
    }
    span {
      margin-top: 13%;
      font-size: max(0.5625rem, 5cqw);
      text-transform: uppercase;
      letter-spacing: 0.08em;
    }
    strong {
      margin-top: 6%;
      font: 400 11.5cqw/1.08 var(--font-serif);
      letter-spacing: -0.01em;
    }
    .motif {
      position: absolute;
      inset: 0;
      overflow: hidden;
    }
    .motif i {
      position: absolute;
      display: block;
      background: var(--accent);
      width: 65%;
      aspect-ratio: 1;
      bottom: -5%;
      right: -15%;
      border-radius: 50%;
    }
    .motif .arco {
      right: 8%;
      bottom: -20%;
      border-radius: 50% 50% 0 0;
    }
    .motif .luna {
      right: 24%;
      bottom: 12%;
      clip-path: polygon(
        50% 0,
        36% 20%,
        32% 40%,
        40% 65%,
        65% 83%,
        100% 88%,
        75% 100%,
        0 100%,
        0 0
      );
    }
    .motif .estrella {
      bottom: 12%;
      right: 8%;
      clip-path: polygon(50% 0, 62% 37%, 100% 50%, 62% 62%, 50% 100%, 37% 62%, 0 50%, 37% 37%);
    }
    .motif .anillos {
      width: 80%;
      right: 10%;
      bottom: -16%;
      border: 9cqw solid var(--accent);
      background: transparent;
    }
    .motif .barras {
      width: 88%;
      right: 6%;
      bottom: 8%;
      height: 17%;
      border-radius: 0;
      clip-path: polygon(
        0 0,
        100% 0,
        100% 20%,
        0 20%,
        0 40%,
        100% 40%,
        100% 60%,
        0 60%,
        0 80%,
        100% 80%,
        100% 100%,
        0 100%
      );
    }
  `,
})
export class BookCover {
  readonly titulo = input.required<string>();
  readonly autor = input.required<string>();
  readonly url = input<string | null>(null);
  readonly widthPx = input<number | null>(null);
  readonly variante = input<'full' | 'mini'>('full');
  readonly fallo = signal<string | null>(null);
  readonly colores = computed(() => paletaPortada(this.titulo()));
}

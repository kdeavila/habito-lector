import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Book } from '../biblioteca/books.service';

const lomos = [
  '#1F6F6B',
  '#B93A5F',
  '#35407A',
  '#E3B23C',
  '#2C6B4F',
  '#7A5CB5',
  '#3A76AB',
  '#C23D65',
  '#1F7F79',
];

@Component({
  selector: 'app-book-spine',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[style.background-color]': 'color()',
    '[style.color]': "indice() === 3 ? '#3D2E00' : 'var(--color-on-primary)'",
    '[class.actual]': 'actual()',
    '[style.flex-basis.px]': '36 + (indice() % 5) * 4',
  },
  template: '<ng-content select="svg" /><span>{{ titulo() }}</span>',
  styles: `
    :host {
      display: flex;
      align-items: center;
      justify-content: center;
      min-width: 0;
      height: 200px;
      flex-shrink: 1;
      border-radius: var(--radius-sm);
    }
    :host(.actual) {
      transform: translateY(-16px);
    }
    span {
      writing-mode: vertical-rl;
      transform: rotate(180deg);
      font: 600 var(--text-caption)/1 var(--font-sans);
      max-height: 90%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  `,
})
export class BookSpine {
  readonly titulo = input.required<string>();
  readonly indice = input.required<number>();
  readonly actual = input(false);
  readonly color = computed(() => lomos[this.indice() % lomos.length]);
}

@Component({
  selector: 'app-shelf',
  imports: [BookSpine, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<section>
    <header>
      <h2>{{ titulo() }}</h2>
      <span>{{ libros().length }} {{ unidad() }}</span
      ><a class="btn-link" routerLink="/biblioteca">Ver biblioteca</a>
    </header>
    <div class="spines">
      @for (libro of visibles(); track libro.id) {
        <app-book-spine [titulo]="libro.title" [indice]="$index" [actual]="libro.id === actual()" />
      }
    </div>
  </section>`,
  styles: `
    header {
      display: flex;
      align-items: baseline;
      flex-wrap: wrap;
      gap: 12px;
    }
    h2 {
      font: 400 var(--text-section)/1.15 var(--font-serif);
    }
    header span {
      font-size: var(--text-small);
      color: var(--color-muted);
    }
    a {
      margin-left: auto;
    }
    .spines {
      display: flex;
      align-items: flex-end;
      gap: 4px;
      padding: 32px 12px 0;
      border-bottom: 10px solid var(--color-shelf);
    }
  `,
})
export class Shelf {
  readonly libros = input.required<readonly Book[]>();
  readonly titulo = input.required<string>();
  readonly unidad = input.required<string>();
  readonly actual = input<string>();
  readonly visibles = computed(() => {
    const libros = this.libros();
    const primeros = libros.slice(0, 9);
    const actual = libros.find((libro) => libro.id === this.actual());
    if (actual && !primeros.includes(actual)) primeros[8] = actual;
    return primeros;
  });
}

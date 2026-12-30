import { ChangeDetectionStrategy, Component, input, computed } from '@angular/core';
import { Book } from '../../pages/biblioteca/books.service';
import { BookCover } from '../book-cover/book-cover';
import { Chip } from '../chip/chip';
import { Icon } from '../icon/icon';
const TONOS = {
  por_leer: 'sky',
  leyendo: 'mint',
  terminado: 'butter',
  en_pausa: 'lilac',
  abandonado: 'neutral',
} as const;
@Component({
  selector: 'app-book-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BookCover, Chip, Icon],
  template: `<article>
    <div class="cover">
      <app-book-cover
        [class.archived]="archivado()"
        [titulo]="book().title"
        [autor]="book().author"
        [url]="book().coverUrl"
      /><ng-content select="[menu]" />
    </div>
    <h2>{{ book().title }}</h2>
    <p>{{ book().author }}</p>
    <div class="meta">
      <app-chip [tone]="tone()">
        @if (!archivado() && book().reading.status === 'terminado') {
          <app-icon nombre="hecho" [tamano]="14" />
        }
        {{ archivado() ? 'Archivado' : label() }}</app-chip
      >
      @if (
        !archivado() && book().reading.status === 'leyendo' && book().reading.currentPage !== null
      ) {
        <small>Página {{ book().reading.currentPage }}</small>
      }
    </div>
    <ng-content />
  </article>`,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
    .cover {
      position: relative;
    }
    .archived {
      filter: saturate(0.55);
    }
    h2 {
      margin: 14px 0 4px;
      font: 400 var(--text-card)/1.2 var(--font-serif);
      overflow-wrap: anywhere;
    }
    p,
    small {
      color: var(--color-muted);
      font-size: var(--text-small);
      overflow-wrap: anywhere;
    }
    .meta {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
      margin: 8px 0;
    }
  `,
})
export class BookCard {
  readonly book = input.required<Book>();
  readonly label = input.required<string>();
  readonly archivado = input(false);
  readonly tone = computed(() =>
    this.archivado() ? 'neutral' : TONOS[this.book().reading.status],
  );
}

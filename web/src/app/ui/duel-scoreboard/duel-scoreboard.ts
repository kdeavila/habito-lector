import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { diaDeSemana, type PuntajeDuelo } from '../../pages/duelos/duelo';
import { hoyBogota } from '../../pages/inicio/fechas';
import { DayMark, dayState } from '../day-mark/day-mark';

const SEMANA = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const LETRAS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

@Component({
  selector: 'app-duel-scoreboard',
  imports: [DayMark],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.compact]': "size() === 'compact'" },
  template: `
    <div class="tabla">
      <div class="dias" aria-hidden="true">
        @for (letra of letras; track letra) {
          <span>{{ letra }}</span>
        }
      </div>
      @for (fila of filas(); track $index) {
        <div class="fila" role="group" [attr.aria-label]="fila.etiqueta">
          <span class="nombre" aria-hidden="true">{{ fila.nombre }}</span>
          <div class="marcas" aria-hidden="true">
            @for (marca of fila.marcas; track marca.fecha) {
              <div class="marca">
                <span>{{ letras[$index] }}</span>
                <app-day-mark variant="week" [dia]="marca.numero" [state]="marca.estado" />
              </div>
            }
          </div>
          <span class="puntos" aria-hidden="true"
            ><strong>{{ fila.puntos }}</strong> pts</span
          >
        </div>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
      container-type: inline-size;
      --week-day-size: calc(var(--spacing) * 11);
      --score-size: var(--text-duel-score);
    }
    :host(.compact) {
      --week-day-size: calc(var(--spacing) * 9);
      --score-size: var(--text-duel-score-compact);
      --week-empty-border: var(--color-hairline);
    }
    .tabla {
      display: grid;
      grid-template-columns: minmax(0, 6rem) minmax(0, 1fr) max-content;
      column-gap: calc(var(--spacing) * 4);
    }
    .dias,
    .marcas {
      display: grid;
      grid-template-columns: repeat(7, minmax(0, var(--week-day-size)));
      column-gap: clamp(var(--spacing), 1.3cqi, calc(var(--spacing) * 4));
      justify-items: center;
    }
    .dias {
      grid-column: 2;
    }
    .dias,
    .marca span {
      color: var(--color-muted);
      font-size: var(--text-caption);
      font-weight: 600;
    }
    .marca {
      display: grid;
      width: 100%;
      min-width: 0;
      justify-items: center;
    }
    .marca span {
      display: none;
    }
    .fila {
      display: grid;
      grid-column: 1 / -1;
      grid-template-columns: subgrid;
      align-items: center;
      row-gap: calc(var(--spacing) * 2);
      margin-block: var(--duel-row-margin, calc(var(--spacing) * 3));
    }
    .fila + .fila {
      margin-block-start: var(--duel-row-next, calc(var(--spacing) * 4));
    }
    .nombre {
      font-size: var(--text-ui);
      font-weight: 600;
      overflow-wrap: anywhere;
    }
    .puntos {
      justify-self: end;
      font-size: var(--text-small);
      white-space: nowrap;
    }
    strong {
      font: 600 var(--score-size)/1 var(--font-serif);
      color: var(--color-forest-deep);
    }
    @container (max-width: 34rem) {
      .dias {
        display: none;
      }
      .marca span {
        display: block;
        margin-block-end: var(--spacing);
      }
      .marcas {
        grid-column: 1 / -1;
        grid-row: 2;
      }
      .puntos {
        grid-column: 2 / -1;
      }
    }
  `,
})
export class DuelScoreboard {
  readonly size = input<'normal' | 'compact'>('normal');
  readonly weekStart = input.required<string>();
  readonly now = input.required<string>();
  readonly me = input.required<PuntajeDuelo>();
  readonly partner = input.required<PuntajeDuelo>();
  readonly partnerName = input.required<string>();
  readonly letras = LETRAS;

  readonly filas = computed(() => {
    const hoy = hoyBogota(new Date(this.now()));
    const lectores = [
      { nombre: 'Tú', marcador: this.me() },
      { nombre: this.partnerName(), marcador: this.partner() },
    ];
    return lectores.map(({ nombre, marcador }) => {
      const leidos = new Set(marcador.days);
      const dias: string[] = [];
      const marcas = SEMANA.map((dia, indice) => {
        const fecha = diaDeSemana(this.weekStart(), indice);
        const leido = leidos.has(fecha);
        if (leido) dias.push(dia);
        return { fecha, numero: Number(fecha.slice(-2)), estado: dayState(fecha, hoy, leido) };
      });
      return {
        nombre,
        marcas,
        puntos: marcador.points,
        etiqueta: `${nombre}: ${marcador.points} ${marcador.points === 1 ? 'punto' : 'puntos'}; ${dias.join(', ') || 'sin días registrados'}.`,
      };
    });
  });
}

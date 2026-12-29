import { ChangeDetectionStrategy, Component, input, computed } from '@angular/core';
export function iniciales(nombre: string) {
  const partes = nombre
    .trim()
    .split(/\s+/)
    .filter((p) => p && !['de', 'del', 'la', 'las', 'los', 'y'].includes(p.toLowerCase()));
  return [partes[0], partes.length > 1 ? partes.at(-1) : undefined]
    .filter(Boolean)
    .map((p) => Array.from(p!)[0].toLocaleUpperCase('es'))
    .join('');
}
@Component({
  selector: 'app-avatar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span aria-hidden="true" [class]="tone()" [class.large]="size() === 'large'">{{
    letters()
  }}</span>`,
  styles: `
    :host {
      display: inline-flex;
    }
    span {
      display: grid;
      place-items: center;
      width: 36px;
      aspect-ratio: 1;
      border-radius: var(--radius-pill);
      font: 600 var(--text-small)/1 var(--font-sans);
    }
    .large {
      width: 72px;
      font-size: var(--text-card);
      border: 4px solid var(--color-canvas);
    }
    .blush {
      background: var(--color-blush);
      color: var(--color-blush-ink);
    }
    .sky {
      background: var(--color-sky);
      color: var(--color-sky-ink);
    }
  `,
})
export class Avatar {
  readonly size = input<'normal' | 'large'>('normal');
  readonly name = input.required<string>();
  readonly tone = input<'blush' | 'sky'>('blush');
  readonly letters = computed(() => iniciales(this.name()));
}

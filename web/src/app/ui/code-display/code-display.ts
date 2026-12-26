import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { agruparCodigo } from '../../core/codigo-invitacion';

@Component({
  selector: 'app-code-display',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="code" role="group" [attr.aria-label]="code()">
      @for (block of blocks(); track $index) {
        <span aria-hidden="true">{{ block }}</span>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
      container-type: inline-size;
      min-inline-size: 0;
    }
    .code {
      display: flex;
      flex-wrap: wrap;
      gap: 8px 22px;
      padding-block-end: 10px;
      border-block-end: 2px dashed var(--color-invite-code-divider);
      color: var(--color-forest-deep);
      font: 600 clamp(var(--text-section), 9cqi, var(--text-invite-code))/1.1 var(--font-serif);
      letter-spacing: 0.04em;
      user-select: all;
    }
  `,
})
export class CodeDisplay {
  readonly code = input.required<string>();
  protected readonly blocks = computed(() => agruparCodigo(this.code()));
}

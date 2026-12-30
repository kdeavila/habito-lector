import { Icon } from '../icon/icon';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-form-error',
  imports: [Icon],
  host: {
    '[attr.id]': 'id() || null',
    '[attr.role]': "variant() === 'form' ? 'alert' : null",
    '[attr.aria-live]': "variant() === 'field' ? 'polite' : null",
  },
  template: `<p><app-icon nombre="aviso" [tamano]="18" />{{ message() }}</p>`,
  styles: `
    :host {
      display: block;
    }
    p {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      margin: 0;
      color: var(--color-danger);
      font-size: var(--text-small);
      line-height: var(--form-error-line-height, inherit);
    }
  `,
})
export class FormError {
  readonly message = input.required<string>();
  readonly variant = input<'form' | 'field'>('form');
  readonly id = input('');
}

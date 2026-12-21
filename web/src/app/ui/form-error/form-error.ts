import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-form-error',
  host: {
    '[attr.id]': 'id() || null',
    '[attr.role]': "variant() === 'form' ? 'alert' : null",
    '[attr.aria-live]': "variant() === 'field' ? 'polite' : null",
  },
  template: `<p>
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v6m0 3v1" /></svg
    >{{ message() }}
  </p>`,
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
    svg {
      flex: none;
    }
  `,
})
export class FormError {
  readonly message = input.required<string>();
  readonly variant = input<'form' | 'field'>('form');
  readonly id = input('');
}

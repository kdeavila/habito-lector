import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

@Component({
  selector: 'app-code-box',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p class="code">{{ code() }}</p>
    <button
      type="button"
      class="btn btn-primary btn-sm"
      [disabled]="disabled()"
      (click)="copyRequested.emit()"
    >
      <svg
        aria-hidden="true"
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.8"
        stroke-linejoin="round"
      >
        <rect x="8" y="8" width="12" height="12" rx="2" />
        <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
      </svg>
      {{ copied() ? 'Copiado' : 'Copiar código' }}
    </button>
    <span class="sr-only" aria-live="polite">{{ copied() ? 'Copiado' : '' }}</span>
    <time [attr.datetime]="expiresAt()">Caduca el {{ expiration() }}</time>
  `,
  styles: `
    :host {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 10px 14px;
      border: 1px dashed var(--color-control-border);
      border-radius: var(--radius-control);
      background: var(--color-surface);
      padding: 14px;
    }
    .code {
      width: 100%;
      font: 600 var(--text-panel)/1.15 var(--font-sans);
      letter-spacing: 0.1em;
      color: var(--color-ink);
      overflow-wrap: anywhere;
      user-select: all;
    }
    time {
      color: var(--color-muted);
      font-size: var(--text-caption);
    }
  `,
})
export class CodeBox {
  readonly code = input.required<string>();
  readonly expiration = input.required<string>();
  readonly expiresAt = input.required<string>();
  readonly copied = input(false);
  readonly disabled = input(false);
  readonly copyRequested = output<void>();
}

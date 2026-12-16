import { Component, input, output } from '@angular/core';
import { FocusTrap } from '../modal/focus-trap';
@Component({
  selector: 'app-confirm-dialog',
  imports: [FocusTrap],
  template: `<div class="overlay">
    <div class="backdrop" aria-hidden="true" (click)="cancelar.emit()"></div>
    <section
      role="dialog"
      aria-modal="true"
      [attr.aria-labelledby]="id()"
      class="dialog"
      appFocusTrap
      (escape)="cancelar.emit()"
    >
      <h2 [id]="id()">{{ titulo() }}</h2>
      <p>{{ texto() }}</p>
      <div class="actions">
        <button type="button" class="secondary" (click)="cancelar.emit()">
          {{ textoCancelar() }}</button
        ><button type="button" class="primary" [disabled]="ocupado()" (click)="confirmar.emit()">
          {{ textoConfirmar() }}
        </button>
      </div>
      @if (error()) {
        <p role="alert" class="error">{{ error() }}</p>
      }
    </section>
  </div>`,
  styles: `
    .overlay {
      position: fixed;
      inset: 0;
      z-index: 40;
      display: grid;
      place-items: center;
      padding: 20px;
    }
    .backdrop {
      position: absolute;
      inset: 0;
      background: rgb(29 30 28 / 0.32);
    }
    .dialog {
      position: relative;
      width: min(420px, 100%);
      padding: 28px;
      background: var(--color-surface);
      border-radius: var(--radius-panel);
      box-shadow: var(--shadow-card);
    }
    h2 {
      font: 400 24px/1.2 var(--font-serif);
      letter-spacing: 0;
    }
    p {
      margin: 14px 0 24px;
      color: var(--color-muted);
    }
    .actions {
      display: flex;
      gap: 12px;
      justify-content: flex-end;
      flex-wrap: wrap;
    }
    button {
      min-height: 44px;
      padding: 10px 16px;
      border-radius: var(--radius-control);
      font-weight: 600;
      cursor: pointer;
    }
    .primary {
      background: var(--color-primary);
      color: var(--color-on-primary);
      box-shadow: var(--shadow-button);
    }
    .secondary {
      border: 1px solid var(--color-control-border);
    }
    .error {
      color: var(--color-danger);
      margin-bottom: 0;
    }
  `,
})
export class ConfirmDialog {
  readonly id = input.required<string>();
  readonly titulo = input.required<string>();
  readonly texto = input.required<string>();
  readonly textoConfirmar = input.required<string>();
  readonly textoCancelar = input.required<string>();
  readonly ocupado = input(false);
  readonly error = input('');
  readonly confirmar = output<void>();
  readonly cancelar = output<void>();
}

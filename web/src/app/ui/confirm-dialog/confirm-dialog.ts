import { Component, input, output } from '@angular/core';
import { FormError } from '../form-error/form-error';
import { FocusTrap } from '../modal/focus-trap';
@Component({
  selector: 'app-confirm-dialog',
  imports: [FocusTrap, FormError],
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
        <button
          type="button"
          class="btn btn-secondary btn-transparent btn-dialog"
          (click)="cancelar.emit()"
        >
          {{ textoCancelar() }}</button
        ><button
          type="button"
          class="btn btn-primary btn-dialog btn-static"
          [disabled]="ocupado()"
          (click)="confirmar.emit()"
        >
          {{ textoConfirmar() }}
        </button>
      </div>
      @if (error()) {
        <app-form-error [message]="error()" />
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
      font: 400 var(--text-subheading)/1.2 var(--font-serif);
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
    app-form-error {
      margin-top: 14px;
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

import { Icon, type IconName } from '../icon/icon';
import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { FormError } from '../form-error/form-error';
import { FocusTrap } from '../modal/focus-trap';
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-confirm-dialog',
  imports: [FocusTrap, FormError, NgTemplateOutlet, Icon],
  template: `<div class="overlay">
    <div class="backdrop" aria-hidden="true" (click)="cancelar.emit()"></div>
    <section
      role="dialog"
      aria-modal="true"
      [attr.aria-labelledby]="id() + '-heading'"
      [attr.aria-describedby]="id() + '-description'"
      class="dialog"
      appFocusTrap
      (escape)="cancelar.emit()"
    >
      <div class="dialog-icon" [class]="tone()">
        <ng-content select="[icon]"
          ><app-icon [nombre]="icono() ?? iconoPorTono()" [tamano]="22"
        /></ng-content>
      </div>
      <h2 [id]="id() + '-heading'">{{ titulo() }}</h2>
      <p [id]="id() + '-description'">{{ texto() }}</p>
      <ng-template #cancelButton>
        <button
          data-modal-initial-focus
          type="button"
          class="btn"
          [class.btn-primary]="tone() === 'caution' && !destructiveConfirm()"
          [class.btn-secondary]="tone() !== 'caution' || destructiveConfirm()"
          (click)="cancelar.emit()"
        >
          {{ textoCancelar() }}
        </button>
      </ng-template>
      <ng-template #confirmButton>
        <button
          type="button"
          class="btn"
          [class.btn-primary]="tone() === 'neutral' && !destructiveConfirm()"
          [class.btn-danger]="tone() === 'destructive' || destructiveConfirm()"
          [class.btn-secondary]="tone() === 'caution' && !destructiveConfirm()"
          [disabled]="ocupado()"
          (click)="confirmar.emit()"
        >
          {{ textoConfirmar() }}
        </button>
      </ng-template>
      <div class="actions">
        @if (tone() === 'caution' && !destructiveConfirm()) {
          <ng-container [ngTemplateOutlet]="confirmButton" />
          <ng-container [ngTemplateOutlet]="cancelButton" />
        } @else {
          <ng-container [ngTemplateOutlet]="cancelButton" />
          <ng-container [ngTemplateOutlet]="confirmButton" />
        }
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
      background: var(--color-scrim);
    }
    .dialog {
      position: relative;
      width: min(470px, 100%);
      padding: 32px;
      max-height: calc(100dvh - 40px);
      overflow: auto;
      background: var(--color-surface);
      border-radius: var(--radius-panel);
      box-shadow: var(--shadow-dialog);
    }
    h2 {
      font: 400 var(--text-section)/1.2 var(--font-serif);
      letter-spacing: -0.01em;
    }
    p {
      margin: 14px 0 24px;
      color: var(--color-muted);
      overflow-wrap: anywhere;
    }
    .dialog-icon {
      width: 52px;
      height: 52px;
      border-radius: var(--radius-pill);
      display: grid;
      place-items: center;
      background: var(--color-lilac);
      color: var(--color-lilac-ink);
      margin-bottom: 20px;
    }
    .caution {
      background: var(--color-butter);
      color: var(--color-butter-ink);
    }
    .destructive {
      background: var(--color-blush);
      color: var(--color-blush-ink);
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
  readonly tone = input<'neutral' | 'caution' | 'destructive'>('neutral');
  readonly destructiveConfirm = input(false);
  readonly icono = input<IconName>();
  protected readonly iconoPorTono = computed(() => {
    const iconos = { neutral: 'aviso', caution: 'editar', destructive: 'eliminar' } as const;
    return iconos[this.tone()];
  });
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

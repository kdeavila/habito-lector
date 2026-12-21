import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { FocusTrap } from '../modal/focus-trap';
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-drawer',
  imports: [FocusTrap],
  template: `<div class="overlay">
    <div class="backdrop" aria-hidden="true" (click)="cerrar.emit()"></div>
    <section
      class="drawer"
      role="dialog"
      aria-modal="true"
      [attr.aria-labelledby]="tituloId()"
      appFocusTrap
      (escape)="cerrar.emit()"
    >
      <ng-content />
    </section>
  </div>`,
  styles: `
    .overlay {
      position: fixed;
      inset: 0;
      z-index: 30;
    }
    .backdrop {
      position: absolute;
      inset: 0;
      z-index: 0;
      background: var(--color-scrim);
      animation: fade 150ms ease-out;
    }
    .drawer {
      position: absolute;
      z-index: 1;
      right: 0;
      top: 0;
      bottom: 0;
      width: min(480px, 100%);
      overflow-y: auto;
      background: var(--color-surface);
      border-radius: var(--radius-panel) 0 0 var(--radius-panel);
      box-shadow: var(--shadow-drawer);
      animation: slide 200ms ease-out;
    }
    @keyframes fade {
      from {
        opacity: 0;
      }
    }
    @keyframes slide {
      from {
        transform: translateX(100%);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .backdrop,
      .drawer {
        animation: none;
      }
    }
  `,
})
export class Drawer {
  readonly tituloId = input.required<string>();
  readonly cerrar = output<void>();
}

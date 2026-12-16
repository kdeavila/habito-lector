import { Component, input, output } from '@angular/core';
import { FocusTrap } from '../modal/focus-trap';
@Component({
  selector: 'app-drawer',
  imports: [FocusTrap],
  template: `<div class="overlay" (click)="cerrar.emit()">
    <div class="backdrop" aria-hidden="true"></div>
    <section
      class="drawer"
      role="dialog"
      aria-modal="true"
      [attr.aria-labelledby]="tituloId()"
      appFocusTrap
      (escape)="cerrar.emit()"
      (click)="$event.stopPropagation()"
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
      background: rgb(29 30 28 / 0.32);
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
      background: var(--color-surface, #fff);
      border-left: 1px solid var(--color-hairline);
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

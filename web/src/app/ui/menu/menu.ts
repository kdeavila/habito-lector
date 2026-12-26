import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  Directive,
  ElementRef,
  Injector,
  ViewEncapsulation,
  afterNextRender,
  booleanAttribute,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';

let nextMenuId = 0;

@Component({
  selector: 'app-menu',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-content select="[appMenuTrigger]" />
    @if (open()) {
      <div
        #panel
        class="panel"
        role="menu"
        tabindex="-1"
        [id]="id"
        [attr.aria-labelledby]="triggerId"
        (keydown)="navigate($event)"
      >
        <ng-content />
      </div>
    }
  `,
  encapsulation: ViewEncapsulation.None,
  styleUrls: ['./menu.css', './menu-item.css'],
})
export class Menu {
  readonly width = input(300);
  readonly minWidth = input(180);
  readonly maxWidth = input(360);
  readonly align = input<'start' | 'end'>('start');
  readonly above = input(false, { transform: booleanAttribute });
  readonly opened = output<void>();
  private readonly expanded = signal(false);
  readonly open = this.expanded.asReadonly();
  readonly id = `menu-${++nextMenuId}`;
  readonly triggerId = `${this.id}-trigger`;

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');
  private trigger?: HTMLButtonElement;

  constructor() {
    effect((onCleanup) => {
      if (!this.open()) return;
      const closeOutside = (event: Event) => {
        if (event.target instanceof Node && !this.host.contains(event.target)) {
          const active = this.document.activeElement;
          this.close(active === this.document.body || this.host.contains(active));
        }
      };
      const reposition = () => this.place();
      this.document.addEventListener('click', closeOutside);
      this.document.defaultView?.addEventListener('resize', reposition);
      onCleanup(() => {
        this.document.removeEventListener('click', closeOutside);
        this.document.defaultView?.removeEventListener('resize', reposition);
      });
    });
  }

  toggle(trigger: HTMLButtonElement) {
    if (this.open()) this.close();
    else this.show(trigger);
  }

  show(trigger: HTMLButtonElement, last = false) {
    if (this.open()) return;
    this.trigger = trigger;
    this.expanded.set(true);
    this.opened.emit();
    afterNextRender(
      () => {
        if (!this.open()) return;
        this.place();
        const items = this.items();
        (items[last ? items.length - 1 : 0] ?? this.panel()?.nativeElement)?.focus();
      },
      { injector: this.injector },
    );
  }

  close(restoreFocus = true) {
    if (!this.open()) return;
    this.expanded.set(false);
    if (restoreFocus) this.trigger?.focus();
  }

  navigate(event: KeyboardEvent) {
    switch (event.key) {
      case 'Escape':
        event.preventDefault();
        event.stopPropagation();
        this.close();
        return;
      case 'Tab':
        this.close();
        return;
      case 'ArrowDown':
      case 'ArrowUp':
      case 'Home':
      case 'End':
        break;
      default:
        return;
    }
    event.preventDefault();
    const items = this.items();
    if (!items.length) return;
    const index = items.findIndex((item) => item === this.document.activeElement);
    const next =
      event.key === 'Home' || (event.key === 'ArrowDown' && index === -1)
        ? 0
        : event.key === 'End' || index === -1
          ? items.length - 1
          : (index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
    items[next].focus();
  }

  private items() {
    return Array.from(
      this.panel()?.nativeElement.querySelectorAll<HTMLButtonElement>(
        'button[role="menuitem"]:not([disabled], [aria-disabled="true"])',
      ) ?? [],
    );
  }

  private place() {
    const panel = this.panel()?.nativeElement;
    const anchor = this.trigger?.getBoundingClientRect();
    if (!panel || !anchor) return;

    const gap = 8;
    const viewport = this.document.documentElement;
    const host = this.host.getBoundingClientRect();
    const width = Math.min(
      Math.max(this.width(), this.minWidth()),
      this.maxWidth(),
      Math.max(0, viewport.clientWidth - gap * 2),
    );
    const idealLeft = this.align() === 'end' ? anchor.right - width : anchor.left;
    const left = Math.max(gap, Math.min(idealLeft, viewport.clientWidth - width - gap));
    panel.style.width = `${width}px`;
    panel.style.left = `${left - host.left}px`;
    const roomBelow = viewport.clientHeight - anchor.bottom - gap * 2;
    const roomAbove = anchor.top - gap * 2;
    const naturalHeight = Math.min(panel.scrollHeight + 2, 320);
    const above = this.above() || (roomBelow < naturalHeight && roomAbove > roomBelow);
    panel.style.maxHeight = `${Math.max(0, Math.min(320, above ? roomAbove : roomBelow))}px`;
    panel.style.top = `${(above ? anchor.top - gap - panel.offsetHeight : anchor.bottom + gap) - host.top}px`;
  }
}

@Directive({
  selector: 'button[appMenuTrigger]',
  standalone: true,
  host: {
    type: 'button',
    'aria-haspopup': 'menu',
    '[id]': 'menu.triggerId',
    '[attr.aria-controls]': 'menu.open() ? menu.id : null',
    '[attr.aria-expanded]': 'menu.open()',
    '(click)': 'menu.toggle(button)',
    '(keydown)': 'key($event)',
  },
})
export class MenuTrigger {
  protected readonly menu = inject(Menu);
  protected readonly button = inject<ElementRef<HTMLButtonElement>>(ElementRef).nativeElement;

  key(event: KeyboardEvent) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      this.menu.show(this.button, event.key === 'ArrowUp');
    } else if (event.key === 'Escape' && this.menu.open()) {
      event.preventDefault();
      event.stopPropagation();
      this.menu.close();
    }
  }
}

@Directive({
  selector: 'button[appMenuItem]',
  standalone: true,
  host: {
    type: 'button',
    role: 'menuitem',
    tabindex: '-1',
    class: 'menu-item',
    '[class.destructive]': 'destructive()',
    '(click)': 'choose()',
  },
})
export class MenuItem {
  readonly destructive = input(false, { transform: booleanAttribute });
  readonly keepOpen = input(false, { transform: booleanAttribute });
  readonly chosen = output<void>();
  private readonly menu = inject(Menu);
  private readonly button = inject<ElementRef<HTMLButtonElement>>(ElementRef).nativeElement;

  choose() {
    if (this.button.getAttribute('aria-disabled') === 'true') return;
    if (!this.keepOpen()) this.menu.close();
    this.chosen.emit();
  }
}

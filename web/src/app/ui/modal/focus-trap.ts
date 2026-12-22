import {
  AfterViewInit,
  Directive,
  ElementRef,
  HostListener,
  OnDestroy,
  inject,
  output,
} from '@angular/core';

let modalCount = 0;
let previousOverflow = '';
@Directive({ selector: '[appFocusTrap]' })
export class FocusTrap implements AfterViewInit, OnDestroy {
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);
  private readonly previous =
    document.activeElement instanceof HTMLElement ? document.activeElement : null;
  readonly escape = output<void>();
  ngAfterViewInit(): void {
    if (modalCount++ === 0) {
      previousOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    setTimeout(() => {
      const elements = this.focusables();
      (
        elements.find((element) => element.hasAttribute('data-modal-initial-focus')) ?? elements[0]
      )?.focus();
    });
  }
  ngOnDestroy(): void {
    if (--modalCount === 0) document.body.style.overflow = previousOverflow;
    if (this.previous?.isConnected) this.previous.focus();
  }
  private focusables(): HTMLElement[] {
    return Array.from(
      this.host.nativeElement.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
      ),
    ).filter((el) => el.getClientRects().length > 0);
  }
  @HostListener('keydown', ['$event']) key(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      this.escape.emit();
      return;
    }
    if (event.key !== 'Tab') return;
    const items = this.focusables();
    if (!items.length) {
      event.preventDefault();
      return;
    }
    const i = items.indexOf(document.activeElement as HTMLElement);
    if (event.shiftKey && i <= 0) {
      event.preventDefault();
      items[items.length - 1].focus();
    } else if (!event.shiftKey && (i === -1 || i === items.length - 1)) {
      event.preventDefault();
      items[0].focus();
    }
  }
}

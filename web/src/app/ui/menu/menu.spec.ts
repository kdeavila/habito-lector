import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Menu, MenuItem, MenuTrigger } from './menu';

@Component({
  imports: [Menu, MenuItem, MenuTrigger],
  template: `
    <app-menu>
      <button appMenuTrigger>Acciones</button>
      <button appMenuItem (chosen)="chosen.set(true)">
        <span class="menu-title">Editar</span>
      </button>
      <button appMenuItem disabled><span class="menu-title">No disponible</span></button>
      <button appMenuItem destructive><span class="menu-title">Archivar</span></button>
    </app-menu>
    <button id="outside">Fuera</button>
  `,
})
class PruebaMenu {
  readonly chosen = signal(false);
}

function key(target: Element, name: string) {
  target.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
  );
}

it('navega con flechas, Inicio y Fin, omite deshabilitados y devuelve el foco con Escape', async () => {
  const fixture = TestBed.createComponent(PruebaMenu);
  fixture.detectChanges();
  const element: HTMLElement = fixture.nativeElement;
  const trigger = element.querySelector<HTMLButtonElement>('[aria-haspopup="menu"]')!;
  trigger.focus();
  key(trigger, 'ArrowDown');
  fixture.detectChanges();
  await fixture.whenStable();

  const [first, , last] = element.querySelectorAll<HTMLButtonElement>('[role="menuitem"]');
  expect(trigger.getAttribute('aria-expanded')).toBe('true');
  expect(document.activeElement).toBe(first);
  key(first, 'ArrowDown');
  expect(document.activeElement).toBe(last);
  key(last, 'Home');
  expect(document.activeElement).toBe(first);
  key(first, 'End');
  expect(document.activeElement).toBe(last);
  key(last, 'ArrowDown');
  expect(document.activeElement).toBe(first);
  key(first, 'ArrowUp');
  expect(document.activeElement).toBe(last);
  key(last, 'Escape');
  fixture.detectChanges();

  expect(element.querySelector('[role="menu"]')).toBeNull();
  expect(document.activeElement).toBe(trigger);
  expect(trigger.getAttribute('aria-expanded')).toBe('false');
  fixture.destroy();
});

it('cierra al elegir o pulsar fuera sin quitar el foco de otro control', async () => {
  const fixture = TestBed.createComponent(PruebaMenu);
  fixture.detectChanges();
  const el: HTMLElement = fixture.nativeElement;
  const trigger = el.querySelector<HTMLButtonElement>('[aria-haspopup="menu"]')!;
  const outside = el.querySelector<HTMLButtonElement>('#outside')!;
  trigger.click();
  fixture.detectChanges();
  await fixture.whenStable();
  el.querySelector<HTMLButtonElement>('[role="menuitem"]')!.click();
  fixture.detectChanges();

  expect(fixture.componentInstance.chosen()).toBe(true);
  expect(document.activeElement).toBe(trigger);
  trigger.click();
  fixture.detectChanges();
  await fixture.whenStable();
  outside.focus();
  outside.click();
  fixture.detectChanges();

  expect(el.querySelector('[role="menu"]')).toBeNull();
  expect(document.activeElement).toBe(outside);
  fixture.destroy();
});

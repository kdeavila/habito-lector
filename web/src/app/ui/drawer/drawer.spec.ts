import { TestBed } from '@angular/core/testing';
import { Drawer } from './drawer';

describe('Drawer', () => {
  it('mantiene el panel separado del velo y solo cierra al pulsar fuera', () => {
    const fixture = TestBed.createComponent(Drawer);
    fixture.componentRef.setInput('tituloId', 'title');
    let cierres = 0;
    fixture.componentInstance.cerrar.subscribe(() => cierres++);
    fixture.detectChanges();
    const overlay: HTMLElement = fixture.nativeElement.querySelector('.overlay');
    const backdrop: HTMLElement = fixture.nativeElement.querySelector('.backdrop');
    const panel: HTMLElement = fixture.nativeElement.querySelector('[role="dialog"]');
    expect(backdrop.parentElement).toBe(overlay);
    expect(panel.parentElement).toBe(overlay);
    expect(backdrop.contains(panel)).toBe(false);
    panel.click();
    expect(cierres).toBe(0);
    backdrop.click();
    expect(cierres).toBe(1);
    fixture.destroy();
  });
});

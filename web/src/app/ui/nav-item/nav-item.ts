import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { Icon, IconName } from '../icon/icon';
@Component({
  selector: 'app-nav-item',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive, Icon],
  template: `<a [routerLink]="ruta()" routerLinkActive="active" ariaCurrentWhenActive="page"
    ><app-icon [nombre]="icono()" /><ng-content
  /></a>`,
  styles: `
    :host {
      display: block;
    }
    a {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 11px 16px;
      border-radius: var(--radius-nav);
      font-size: var(--text-ui);
      font-weight: 500;
    }
    a:hover {
      background: var(--color-nav-hover);
    }
    a.active {
      background: var(--color-mint);
      color: var(--color-forest-deep);
      font-weight: 600;
    }
  `,
})
export class NavItem {
  readonly ruta = input.required<string>();
  readonly icono = input.required<IconName>();
}

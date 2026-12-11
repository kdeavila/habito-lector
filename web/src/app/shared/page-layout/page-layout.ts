import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-page-layout',
  templateUrl: './page-layout.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PageLayout {
  readonly title = input.required<string>();
  readonly lead = input.required<string>();
}

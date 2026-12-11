import { ChangeDetectionStrategy, Component } from '@angular/core';
import { EmptyState } from '../../shared/empty-state/empty-state';
import { PageLayout } from '../../shared/page-layout/page-layout';

@Component({
  selector: 'app-pareja',
  imports: [PageLayout, EmptyState],
  templateUrl: './pareja.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ParejaPage {}

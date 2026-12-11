import { ChangeDetectionStrategy, Component } from '@angular/core';
import { EmptyState } from '../../shared/empty-state/empty-state';
import { PageLayout } from '../../shared/page-layout/page-layout';

@Component({
  selector: 'app-club',
  imports: [PageLayout, EmptyState],
  templateUrl: './club.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClubPage {}

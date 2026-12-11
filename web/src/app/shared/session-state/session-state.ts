import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

@Component({
  selector: 'app-session-state',
  templateUrl: './session-state.html',
  styleUrl: './session-state.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SessionState {
  readonly title = input.required<string>();
  readonly message = input.required<string>();
  readonly busy = input(false);
  readonly actionLabel = input<string | null>(null);
  readonly action = output<void>();
}

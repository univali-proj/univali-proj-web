import { Component, input, output } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import type { ICONS } from '../icons';

@Component({
  selector: 'app-content-header',
  imports: [NgIcon],
  templateUrl: './content-header.html',
  styleUrl: './content-header.css',
})
export class ContentHeader {
  readonly title = input.required<string>();
  readonly subtitle = input.required<string>();
  readonly primaryActionLabel = input<string | undefined>(undefined, { alias: 'primary-action-label' });
  readonly primaryActionIcon = input<keyof typeof ICONS | undefined>(undefined, { alias: 'primary-action-icon' });
  readonly primaryActionDisabled = input(false, { alias: 'primary-action-disabled' });
  readonly primaryAction = output<void>({ alias: 'primary-action' });
  readonly secondaryActionLabel = input<string | undefined>(undefined, { alias: 'secondary-action-label' });
  readonly secondaryActionIcon = input<keyof typeof ICONS | undefined>(undefined, { alias: 'secondary-action-icon' });
  readonly secondaryAction = output<void>({ alias: 'secondary-action' });
}

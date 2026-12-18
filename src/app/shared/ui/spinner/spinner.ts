import { Component, input } from '@angular/core';

@Component({
  selector: 'app-spinner',
  template: '',
  styleUrl: './spinner.css',
  host: {
    role: 'status',
    'aria-label': 'Carregando',
    '[style.width.px]': 'diameter()',
    '[style.height.px]': 'diameter()',
  },
})
export class Spinner {
  readonly diameter = input(24);
}

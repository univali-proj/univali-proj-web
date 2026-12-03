import { Component, input, output } from '@angular/core';
import { NgIcon } from '@ng-icons/core';

@Component({
  selector: 'app-user-pagination',
  imports: [NgIcon],
  template: `
    <nav class="pagination" aria-label="Paginação">
      <span>{{ description() }}</span>
      <div class="pagination-controls">
        <button class="icon-button" type="button" aria-label="Página anterior" title="Página anterior"
          [disabled]="disabled() || page() <= 1" (click)="changePage.emit(page() - 1)">
          <ng-icon name="matChevronLeftRound" aria-hidden="true" />
        </button>
        <span>Página {{ page() }} de {{ totalPages() }}</span>
        <button class="icon-button" type="button" aria-label="Próxima página" title="Próxima página"
          [disabled]="disabled() || page() >= totalPages()" (click)="changePage.emit(page() + 1)">
          <ng-icon name="matChevronRightRound" aria-hidden="true" />
        </button>
      </div>
    </nav>
  `,
  styleUrl: './user-pages.css',
})
export class UserPagination {
  readonly page = input.required<number>();
  readonly totalPages = input.required<number>();
  readonly disabled = input(false);
  readonly description = input('');
  readonly changePage = output<number>();
}

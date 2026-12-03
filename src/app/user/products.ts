import { Component } from '@angular/core';
import { formatReais } from '../shared/currency';
import { PageHeader } from '../shared/ui/page-header/page-header';
import { Spinner } from '../shared/ui/spinner/spinner';
import { createPaginatedResource, isPositiveInteger, isRecord } from './paginated-resource';
import { UserPagination } from './pagination';

interface CakeSize {
  id: number;
  name: string;
  active: boolean;
  price: number | bigint | null;
}

function isCakeSize(value: unknown): value is CakeSize {
  return isRecord(value) && isPositiveInteger(value['id']) &&
    typeof value['name'] === 'string' && typeof value['active'] === 'boolean' &&
    (value['price'] === null ||
      (typeof value['price'] === 'number' && Number.isSafeInteger(value['price']) && value['price'] >= 0) ||
      (typeof value['price'] === 'bigint' && value['price'] >= 0n));
}

@Component({
  selector: 'app-user-products',
  imports: [PageHeader, Spinner, UserPagination],
  templateUrl: './products.html',
  styleUrl: './user-pages.css',
})
export class UserProducts {
  protected readonly sizes = createPaginatedResource('/cake-sizes', isCakeSize, 'Não foi possível carregar os tamanhos.');

  protected formatPrice(price: number | bigint): string {
    return formatReais(BigInt(price));
  }
}

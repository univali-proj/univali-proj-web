import { isPositiveInteger, isRecord } from './paginated-resource';

interface NamedItem {
  id: number;
  name: string;
}

export interface CheckoutOrder {
  id: number;
  uuid: string | null;
  paid: boolean;
  paid_at: string | null;
  cancelled_at: string | null;
  active: boolean;
  cake_size: NamedItem;
  cake_flavor: NamedItem;
  cake_decoration: NamedItem | null;
  accompaniment: NamedItem | null;
  accompaniment_quantity: number | null;
  delivery: boolean;
  address: string | null;
  contact_phone?: string | null;
  ready_at?: string | null;
}

function isNamedItem(value: unknown): value is NamedItem {
  return isRecord(value) && isPositiveInteger(value['id']) && typeof value['name'] === 'string';
}

function isDate(value: unknown): value is string | null {
  return value === null || (typeof value === 'string' && !Number.isNaN(Date.parse(value)));
}

export function isCheckoutOrder(value: unknown): value is CheckoutOrder {
  return isRecord(value) && isPositiveInteger(value['id']) &&
    (value['uuid'] === null || typeof value['uuid'] === 'string') &&
    typeof value['paid'] === 'boolean' && isDate(value['paid_at']) && isDate(value['cancelled_at']) &&
    typeof value['active'] === 'boolean' &&
    isNamedItem(value['cake_size']) && isNamedItem(value['cake_flavor']) &&
    (value['cake_decoration'] === null || isNamedItem(value['cake_decoration'])) &&
    (value['accompaniment'] === null || isNamedItem(value['accompaniment'])) &&
    (value['accompaniment_quantity'] === null || isPositiveInteger(value['accompaniment_quantity'])) &&
    typeof value['delivery'] === 'boolean' && (value['address'] === null || typeof value['address'] === 'string') &&
    (value['contact_phone'] === undefined || value['contact_phone'] === null || typeof value['contact_phone'] === 'string') &&
    (value['ready_at'] === undefined || isDate(value['ready_at']));
}

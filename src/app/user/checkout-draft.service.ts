import { DOCUMENT } from '@angular/common';
import { inject, Injectable, signal } from '@angular/core';
import { isPositiveInteger, isRecord } from './paginated-resource';

export interface DraftItem {
  id: number;
  name: string;
}

export interface CheckoutDraft {
  step: number;
  size: DraftItem | null;
  flavor: DraftItem | null;
  decoration: DraftItem | null;
  decorationSelected: boolean;
  accompaniment: DraftItem | null;
  accompanimentSelected: boolean;
  quantity: string;
  delivery: boolean;
  address: string;
  /** Telefone de contato opcional do pedido (issue #18), como digitado. */
  contactPhone: string;
  uncertain: boolean;
}

function emptyDraft(): CheckoutDraft {
  return {
    step: 0, size: null, flavor: null, decoration: null, decorationSelected: false,
    accompaniment: null, accompanimentSelected: false, quantity: '1', delivery: false,
    address: '', contactPhone: '', uncertain: false,
  };
}

function isDraftItem(value: unknown): value is DraftItem | null {
  return value === null || (isRecord(value) && isPositiveInteger(value['id']) &&
    value['id'] <= 2147483647 && typeof value['name'] === 'string');
}

function isDraft(value: unknown): value is CheckoutDraft {
  return isRecord(value) && typeof value['step'] === 'number' &&
    Number.isInteger(value['step']) && value['step'] >= 0 && value['step'] <= 4 &&
    isDraftItem(value['size']) && isDraftItem(value['flavor']) &&
    isDraftItem(value['decoration']) && typeof value['decorationSelected'] === 'boolean' &&
    isDraftItem(value['accompaniment']) && typeof value['accompanimentSelected'] === 'boolean' &&
    typeof value['quantity'] === 'string' && typeof value['delivery'] === 'boolean' &&
    typeof value['address'] === 'string' && typeof value['uncertain'] === 'boolean' &&
    // Rascunhos antigos (antes da issue #18) não têm contactPhone.
    (value['contactPhone'] === undefined || typeof value['contactPhone'] === 'string');
}

@Injectable({ providedIn: 'root' })
export class CheckoutDraftService {
  private readonly document = inject(DOCUMENT);
  private key = '';
  private readonly draftState = signal<CheckoutDraft>(emptyDraft());
  readonly draft = this.draftState.asReadonly();
  readonly warning = signal('');

  initialize(userId: number): void {
    const key = `confitto_checkout_draft_${userId}`;
    if (this.key === key) {
      return;
    }
    this.key = key;
    this.draftState.set(emptyDraft());
    this.warning.set('');
    try {
      const raw = this.document.defaultView?.sessionStorage.getItem(key);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (isDraft(parsed)) {
          this.draftState.set({ ...emptyDraft(), ...parsed });
        } else {
          this.warning.set('Não foi possível restaurar o rascunho anterior.');
        }
      }
    } catch {
      this.warning.set('Não foi possível acessar o rascunho salvo nesta aba.');
    }
  }

  update(changes: Partial<CheckoutDraft>): void {
    this.draftState.update((draft) => ({ ...draft, ...changes }));
    this.persist();
  }

  reset(): void {
    this.draftState.set(emptyDraft());
    this.persist();
  }

  private persist(): void {
    try {
      const storage = this.document.defaultView?.sessionStorage;
      if (!storage || !this.key) {
        this.warning.set('O rascunho não pôde ser salvo nesta aba.');
        return;
      }
      storage.setItem(this.key, JSON.stringify(this.draftState()));
    } catch {
      this.warning.set('O rascunho não pôde ser salvo nesta aba.');
    }
  }
}

import { Component } from '@angular/core';
import { PageHeader } from '../shared/ui/page-header/page-header';

@Component({
  selector: 'app-cart',
  imports: [PageHeader],
  template: `<app-page-header title="Carrinho" description="Confira os itens do seu carrinho." />`,
})
export class Cart {}

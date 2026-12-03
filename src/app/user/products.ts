import { Component } from '@angular/core';
import { PageHeader } from '../shared/ui/page-header/page-header';

@Component({
  selector: 'app-user-products',
  imports: [PageHeader],
  template: `<app-page-header title="Faça um pedido" description="Escolha os produtos para o seu pedido." />`,
})
export class UserProducts {}

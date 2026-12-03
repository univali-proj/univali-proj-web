import { Component } from '@angular/core';
import { ContentHeader } from '../shared/ui/content-header/content-header';

@Component({
  selector: 'app-orders',
  imports: [ContentHeader],
  template: `
    <app-content-header title="Pedidos" subtitle="Pedidos ativos e pagos dos clientes." />
  `,
})
export class Orders {}

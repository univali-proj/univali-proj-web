import { Component } from '@angular/core';
import { Catalog } from './catalog';

@Component({
  selector: 'app-cakes',
  imports: [Catalog],
  template: '<app-catalog mode="cakes" />',
})
export class Cakes {}

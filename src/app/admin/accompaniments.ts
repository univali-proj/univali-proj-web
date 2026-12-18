import { Component } from '@angular/core';
import { Catalog } from './catalog';

@Component({
  selector: 'app-accompaniments',
  imports: [Catalog],
  template: '<app-catalog mode="accompaniments" />',
})
export class Accompaniments {}

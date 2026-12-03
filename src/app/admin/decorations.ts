import { Component } from '@angular/core';
import { Catalog } from './catalog';

@Component({
  selector: 'app-decorations',
  imports: [Catalog],
  template: '<app-catalog mode="decorations" />',
})
export class Decorations {}

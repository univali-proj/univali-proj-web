import { Component } from '@angular/core';
import { ContentHeader } from '../shared/ui/content-header/content-header';

@Component({
  selector: 'app-dashboard',
  imports: [ContentHeader],
  template: `
    <app-content-header title="Dashboard" subtitle="Visão geral do painel administrativo." />
  `,
})
export class Dashboard {}

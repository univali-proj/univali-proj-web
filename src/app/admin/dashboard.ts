import { Component } from '@angular/core';
import { AdminSidebar } from '../shared/ui/admin-sidebar/admin-sidebar';
import { ContentHeader } from '../shared/ui/content-header/content-header';

@Component({
  selector: 'app-dashboard',
  imports: [AdminSidebar, ContentHeader],
  template: `
    <div class="flex min-h-screen">
      <app-admin-sidebar />
      <main class="min-w-0 flex-1 p-8">
        <app-content-header title="Dashboard" subtitle="Visão geral do painel administrativo." />
      </main>
    </div>
  `,
})
export class Dashboard {}

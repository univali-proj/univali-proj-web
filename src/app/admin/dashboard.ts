import { Component } from '@angular/core';
import { AdminSidebar } from '../shared/ui/admin-sidebar/admin-sidebar';

@Component({
  selector: 'app-dashboard',
  imports: [AdminSidebar],
  template: `
    <div class="flex min-h-screen">
      <app-admin-sidebar />
      <main class="min-w-0 flex-1"></main>
    </div>
  `,
})
export class Dashboard {}

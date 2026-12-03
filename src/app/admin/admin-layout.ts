import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AdminSidebar } from '../shared/ui/admin-sidebar/admin-sidebar';

@Component({
  selector: 'app-admin-layout',
  imports: [AdminSidebar, RouterOutlet],
  template: `
    <div class="flex min-h-screen">
      <app-admin-sidebar />
      <main class="min-w-0 flex-1 p-8">
        <router-outlet />
      </main>
    </div>
  `,
})
export class AdminLayout {}

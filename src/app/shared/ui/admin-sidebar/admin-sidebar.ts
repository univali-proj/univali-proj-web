import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { NgIcon } from '@ng-icons/core';

@Component({
  selector: 'app-admin-sidebar',
  imports: [NgIcon, RouterLink, RouterLinkActive],
  templateUrl: './admin-sidebar.html',
  styleUrl: './admin-sidebar.css',
})
export class AdminSidebar {
  protected readonly sections = [
    {
      label: 'Principal',
      links: [
        { label: 'Dashboard', route: '/admin/dashboard', icon: 'matDashboardRound' },
      ],
    },
  ];
}

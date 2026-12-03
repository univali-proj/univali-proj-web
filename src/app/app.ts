import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ToastContainer } from './shared/ui/toast/toast-container';
import { ToastMobile } from './shared/ui/toast/toast-mobile';

@Component({
  imports: [RouterOutlet, ToastContainer, ToastMobile],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {}

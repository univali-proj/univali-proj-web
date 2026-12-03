import { Component, inject } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { ToastService, ToastType } from './toast.service';
import type { ICONS } from '../icons';

@Component({
  selector: 'app-toast-container',
  imports: [NgIcon],
  templateUrl: './toast-container.html',
  styleUrl: './toast-container.css',
})
export class ToastContainer {
  protected readonly toast = inject(ToastService);
  protected readonly types: Record<ToastType, { icon: keyof typeof ICONS; label: string }> = {
    success: { icon: 'matCheckCircleRound', label: 'Sucesso' },
    warning: { icon: 'matWarningRound', label: 'Aviso' },
    error: { icon: 'matErrorRound', label: 'Erro' },
  };
}

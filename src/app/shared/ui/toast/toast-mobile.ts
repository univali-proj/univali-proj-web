import { Component, signal } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { ToastContainer } from './toast-container';

@Component({
  selector: 'app-toast-mobile',
  imports: [NgIcon],
  templateUrl: './toast-mobile.html',
  styleUrls: ['./toast-container.css', './toast-mobile.css'],
})
export class ToastMobile extends ToastContainer {
  private readonly swipe = signal<{ id: number; pointerId: number; startX: number; offset: number } | null>(null);

  protected swipeOffset(id: number): number {
    const swipe = this.swipe();
    return swipe?.id === id ? swipe.offset : 0;
  }

  protected startSwipe(event: PointerEvent, id: number): void {
    if (event.pointerType !== 'touch' || !event.isPrimary ||
      (event.target instanceof Element && event.target.closest('button'))) {
      return;
    }

    this.swipe.set({ id, pointerId: event.pointerId, startX: event.clientX, offset: 0 });
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  }

  protected moveSwipe(event: PointerEvent): void {
    this.swipe.update((swipe) =>
      swipe && swipe.pointerId === event.pointerId
        ? { ...swipe, offset: event.clientX - swipe.startX }
        : swipe,
    );
  }

  protected endSwipe(event: PointerEvent, cancelled = false): void {
    const swipe = this.swipe();
    if (!swipe || swipe.pointerId !== event.pointerId) {
      return;
    }

    this.swipe.set(null);
    const threshold = Math.min(80, (event.currentTarget as HTMLElement).offsetWidth * 0.25);
    if (!cancelled && Math.abs(event.clientX - swipe.startX) >= threshold) {
      this.toast.dismiss(swipe.id);
    }
  }
}

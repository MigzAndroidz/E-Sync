import { ErrorHandler, Injectable, Injector, inject } from '@angular/core';
import { FeedbackService } from './feedback.service';

/** Logs unexpected errors and shows a non-blocking toast instead of failing silently. */
@Injectable()
export class GlobalErrorHandler implements ErrorHandler {
  private readonly injector = inject(Injector);
  private lastShown = 0;

  handleError(error: unknown): void {
    console.error(error);
    const now = Date.now();
    if (now - this.lastShown < 4000) return; // avoid toast storms
    this.lastShown = now;
    try {
      void this.injector.get(FeedbackService).toast('Unexpected error. Please try again.', 'danger');
    } catch {
      /* feedback unavailable during bootstrap */
    }
  }
}

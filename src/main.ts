import { ErrorHandler } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { PreloadAllModules, RouteReuseStrategy, provideRouter, withPreloading } from '@angular/router';
import { IonicRouteStrategy, provideIonicAngular } from '@ionic/angular';

import { routes } from './app/app.routes';
import { AppComponent } from './app/app.component';
import { provideBackend } from './app/core/data/providers';
import { GlobalErrorHandler } from './app/core/services/global-error-handler';

bootstrapApplication(AppComponent, {
  providers: [
    { provide: RouteReuseStrategy, useClass: IonicRouteStrategy },
    { provide: ErrorHandler, useClass: GlobalErrorHandler },
    provideIonicAngular(),
    provideRouter(routes, withPreloading(PreloadAllModules)),
    provideBackend()
  ]
}).catch((err) => {
  console.error('E-Sync failed to start', err);
  document.body.innerHTML =
    '<p style="padding:24px;font-family:sans-serif">E-Sync failed to start. Please reload the app.</p>';
});

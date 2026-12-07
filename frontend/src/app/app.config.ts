import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling, withNavigationErrorHandler, withPreloading } from '@angular/router';
import { routes } from './app.routes';
import { authInterceptor } from './core/auth.service';
import { demoAuthInterceptor, demoTraceInterceptor } from './features/demo-login/demo-auth';
import { IdlePreloading } from './core/idle-preloading';
import { reloadOnMissingCode } from './core/missing-code';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // withComponentInputBinding: route params such as :id arrive as component input() values.
    provideRouter(routes, withComponentInputBinding(), withInMemoryScrolling({ scrollPositionRestoration: 'top', anchorScrolling: 'enabled' }),
      // Lazy pages download in the background after start-up (see IdlePreloading).
      withPreloading(IdlePreloading),
      // A page whose code can't be downloaded (CDN unreachable, or a deploy under an open tab) opens again (core/missing-code.ts).
      withNavigationErrorHandler((error) => reloadOnMissingCode(error))),
    // authInterceptor sends the session cookie to the API and notices when the session ends.
    // demoAuthInterceptor and demoTraceInterceptor act only on /api/demo/* (the login demo of the Angular lessons).
    provideHttpClient(withFetch(), withInterceptors([authInterceptor, demoAuthInterceptor, demoTraceInterceptor])),
    // To point the app at a different API: { provide: API_BASE_URL, useValue: 'http://localhost:5080/api' }
  ],
};

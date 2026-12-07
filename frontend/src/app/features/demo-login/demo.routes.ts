import { Routes } from '@angular/router';
import { demoAuthGuard } from './demo-auth';
import { provideDemoI18n } from './demo-i18n';
import { DemoLoginPage, DemoProjectsPage, DemoReportsPage } from './demo-login.pages';

const data = { titleKey: 'demoLogin.tabTitle', layout: 'auth', appLayoutWhenSignedIn: true, skin: 'bird' };

/**
 * The login demo's pages under /demo/login-flow, loaded on demand. The empty parent route carries the demo's
 * Transloco providers, so they exist only while one of these pages is open.
 */
export const DEMO_ROUTES: Routes = [
  {
    path: '',
    providers: provideDemoI18n(),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'projects' },
      { path: 'login', component: DemoLoginPage, data },
      { path: 'projects', canActivate: [demoAuthGuard], component: DemoProjectsPage, data },
      { path: 'reports', canActivate: [demoAuthGuard], component: DemoReportsPage, data },
    ],
  },
];

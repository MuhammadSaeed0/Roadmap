import type { Translation } from '@jsverse/transloco';

/**
 * The login demo's English text, loaded by Transloco only when the demo is open in English.
 * A key with plural forms is an object: the demo picks the form with Intl.PluralRules (see DemoLocale.plural).
 * ar.ts has the same keys; demo-i18n.spec.ts fails when they drift.
 */
export const DEMO_EN: Translation = {
  eyebrow: 'A live demo from the integration lessons',
  title: 'Login end to end: from the form to the refresh',
  intro: 'The code from the lessons, running for real: a login form, an interceptor that adds the token, a guard that brings you back to the page you asked for, and a refresh token that renews the session by itself when the access token expires. The access token lives only 30 seconds here, so you can watch it happen.',
  account: 'Demo account:',
  navProjects: 'Projects',
  navReports: 'Reports',
  navLogin: 'Sign in',
  signedInAs: 'Signed in as {{name}}',
  logout: 'Sign out',
  settings: 'Display settings',
  language: 'Language',
  digits: 'Digits',
  digitsHint: 'Arabic only: English always uses 123.',
  traceTitle: 'Requests sent',
  traceHint: 'Every call to the demo API shows here with its method, path and status only, never a token.',
  traceEmpty: 'No requests yet.',
  expiresIn: { zero: 'The token has expired', one: 'Token expires in {{n}} second', other: 'Token expires in {{n}} seconds' },
  lessonsHint: 'This code is explained step by step in the Angular + ASP.NET Core integration lessons, and you build it yourself in stage 5 of the project dashboard project. The language and digit switches are the Arabic UI stage of the same project.',
  loginTitle: 'Sign in with the demo account',
  returnHint: 'After signing in you go back to:',
  invalid: 'The email or password is incorrect.',
  email: 'Email',
  password: 'Password',
  required: 'This field is required.',
  emailInvalid: 'Enter a valid email address.',
  signIn: 'Sign in',
  signingIn: 'Signing in…',
  projectsTitle: 'Your projects',
  reload: 'Load again',
  reloadHint: 'Wait until the token expires, then press "Load again": you will see a 401, then a refresh, then the same request again, with no error on the screen.',
  loadError: 'The session has ended. Sign in again.',
  openTasks: { zero: 'No open tasks', one: '{{n}} open task', other: '{{n}} open tasks' },
  projectNames: { 1: 'Website redesign', 2: 'Mobile app launch', 3: 'Customer portal' },
  reportsTitle: 'Reports',
  reportsBody: 'A second protected page. Open it signed out: you land on the login page, and after signing in you come straight back here.',
  weekTitle: 'Your last three days',
  colDay: 'Day',
  colDone: 'Tasks done',
  colRate: 'Done',
  tasksDone: { zero: 'None', one: '{{n}} task', other: '{{n}} tasks' },
};

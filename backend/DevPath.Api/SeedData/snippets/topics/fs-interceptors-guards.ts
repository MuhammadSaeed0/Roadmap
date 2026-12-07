// Bearer header for your own API only
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(API)) return next(req);
  const token = inject(AuthService).token();
  return next(token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req);
};

// Signed-out visitors go to login and come back to the same page
export const authGuard: CanActivateFn = (_route, state) =>
  inject(AuthService).isLoggedIn()
    ? true
    : inject(Router).createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });

// Only in-app paths: blocks //evil.example and https://...
export const safeReturnUrl = (v: string | null) =>
  v && v.startsWith('/') && !v.startsWith('//') ? v : '/projects';

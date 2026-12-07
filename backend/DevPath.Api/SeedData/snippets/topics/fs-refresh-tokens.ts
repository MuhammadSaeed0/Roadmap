const RETRIED = new HttpContextToken<boolean>(() => false);

// On 401: refresh once (shared), retry once, log out if the refresh fails
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(API)) return next(req);
  const auth = inject(AuthService);
  const router = inject(Router);
  const send = (r: HttpRequest<unknown>) =>
    next(auth.token() ? r.clone({ setHeaders: { Authorization: `Bearer ${auth.token()}` } }) : r);

  return send(req).pipe(catchError((e: HttpErrorResponse) => {
    if (e.status !== 401 || req.url.startsWith(`${API}/auth/`) || req.context.get(RETRIED)) return throwError(() => e);
    return auth.refresh().pipe(                          // one shared call (shareReplay)
      catchError(err => {
        auth.clear();
        router.navigate(['/login'], { queryParams: { returnUrl: router.url } });
        return throwError(() => err);
      }),
      switchMap(() => send(req.clone({ context: req.context.set(RETRIED, true) }))),
    );
  }));
};

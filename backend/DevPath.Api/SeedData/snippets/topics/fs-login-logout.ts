// Access token in memory, refresh token in an HttpOnly cookie set by the API
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private accessToken: string | null = null;          // never localStorage
  readonly user = signal<User | null>(null);
  readonly isLoggedIn = computed(() => this.user() !== null);

  token(): string | null { return this.accessToken; }

  login(email: string, password: string): Observable<User> {
    return this.http.post<TokenResponse>(`${API}/auth/token`, { email, password }, { withCredentials: true })
      .pipe(map(r => { this.accessToken = r.accessToken; this.user.set(r.user); return r.user; }));
  }

  logout(): void {
    this.accessToken = null;                            // clear the client first
    this.user.set(null);
    this.http.post(`${API}/auth/logout`, {}, { withCredentials: true }).subscribe({ error: () => {} });
  }
}

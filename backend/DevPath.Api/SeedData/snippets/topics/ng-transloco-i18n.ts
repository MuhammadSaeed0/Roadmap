// One build, two languages: Transloco switches at run time and loads each language when it is first shown.
export const appConfig: ApplicationConfig = {
  providers: [
    provideHttpClient(),
    provideTransloco({
      config: { availableLangs: ['en', 'ar'], defaultLang: 'ar', reRenderOnLangChange: true, prodMode: !isDevMode() },
      loader: TranslocoHttpLoader,
    }),
  ],
};

@Injectable({ providedIn: 'root' })
export class TranslocoHttpLoader implements TranslocoLoader {
  private readonly http = inject(HttpClient);
  getTranslation(lang: string) {
    return this.http.get<Translation>(`/assets/i18n/${lang}.json`);
  }
}

// The switch: save where the server reads it, keep ?lang= in step, no reload.
export function setLanguage(lang: 'en' | 'ar', transloco: TranslocoService): void {
  document.cookie = `app.lang=${lang}; max-age=31536000; path=/; samesite=lax`;
  const url = new URL(location.href);
  if (url.searchParams.has('lang')) {
    url.searchParams.set('lang', lang);
    history.replaceState(history.state, '', url);
  }
  transloco.setActiveLang(lang);
}

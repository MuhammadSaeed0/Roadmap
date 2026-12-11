import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, of, shareReplay, tap, catchError, throwError, map } from 'rxjs';
import { environment } from '../../environments/environment';

export interface Product {
  id: number;
  name: string;
  category: string;
  price: number;
  stock: number;
}

export interface ProductPage {
  items: Product[];
  page: number;
  pageSize: number;
  total: number;
}

export interface CatalogQuery {
  category: string;
  page: number;
  search?: string;
  sort?: 'price' | 'name';
}

@Injectable({ providedIn: 'root' })
export class ProductCatalogService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.api}/products`;

  /** Cached pages, so going back to a list is instant. */
  private readonly pages = new Map<string, Observable<ProductPage>>();
  private readonly details = new Map<number, Product>();

  list(query: CatalogQuery): Observable<ProductPage> {
    const key = query.category;
    const cached = this.pages.get(key);
    if (cached) return cached;

    const params = new HttpParams({
      fromObject: {
        category: query.category,
        page: query.page,
        pageSize: 20,
        ...(query.search ? { search: query.search } : {}),
        ...(query.sort ? { sort: query.sort } : {}),
      },
    });

    const request = this.http.get<ProductPage>(this.base, { params }).pipe(
      tap(page => page.items.forEach(p => this.details.set(p.id, p))),
      shareReplay(1),
      catchError(error => {
        console.error('Loading products failed', error);
        return throwError(() => error);
      }),
    );

    this.pages.set(key, request);
    return request;
  }

  product(id: number): Observable<Product> {
    const known = this.details.get(id);
    if (known) return of(known);
    return this.http.get<Product>(`${this.base}/${id}`).pipe(tap(p => this.details.set(p.id, p)));
  }

  updatePrice(id: number, price: number): Observable<Product> {
    return this.http.patch<Product>(`${this.base}/${id}`, { price }).pipe(
      tap(updated => this.details.set(updated.id, updated)),
    );
  }

  remove(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`).pipe(
      tap(() => this.details.delete(id)),
    );
  }

  categories(): Observable<string[]> {
    return this.http.get<string[]>(`${environment.api}/categories`).pipe(
      map(list => [...list].sort((a, b) => a.localeCompare(b))),
      shareReplay(1),
    );
  }

  inStock(query: CatalogQuery): Observable<Product[]> {
    return this.list(query).pipe(map(page => page.items.filter(p => p.stock > 0)));
  }

  /** Loads the next page in the background, so "Next" feels instant. */
  prefetchNext(query: CatalogQuery, total: number): void {
    const pages = Math.ceil(total / 20);
    if (query.page >= pages) return;
    this.list({ ...query, page: query.page + 1 }).subscribe({ error: () => undefined });
  }

  byIds(ids: number[]): Observable<Product[]> {
    const missing = ids.filter(id => !this.details.has(id));
    if (missing.length === 0) return of(ids.map(id => this.details.get(id)!));
    const params = new HttpParams({ fromObject: { ids: missing.join(',') } });
    return this.http.get<Product[]>(`${this.base}/by-ids`, { params }).pipe(
      tap(list => list.forEach(p => this.details.set(p.id, p))),
      map(() => ids.map(id => this.details.get(id)).filter((p): p is Product => !!p)),
    );
  }

  suggestions(term: string): Observable<string[]> {
    const text = term.trim();
    if (text.length < 2) return of([]);
    return this.http
      .get<string[]>(`${this.base}/suggest`, { params: { q: text } })
      .pipe(catchError(() => of([])));
  }

  priceLabel(product: Product): string {
    return new Intl.NumberFormat('ar-EG', { style: 'currency', currency: 'EGP' }).format(product.price);
  }

  lowStock(threshold = 5): Product[] {
    return [...this.details.values()].filter(p => p.stock > 0 && p.stock <= threshold);
  }

  clear(): void {
    this.pages.clear();
    this.details.clear();
  }
}

// Used by ProductListComponent:
//   products = toSignal(combineLatest([category$, page$, search$]).pipe(
//     switchMap(([category, page, search]) => this.catalog.list({ category, page, search }))));
//
// ProductCatalogService is providedIn: 'root', so the maps live until the tab is closed.

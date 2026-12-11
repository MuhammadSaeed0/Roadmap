import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { interval, switchMap, startWith, fromEvent, debounceTime, map } from 'rxjs';
import { OrdersApi, Order, OrderStatus } from '../orders.api';
import { NotificationsService } from '../../core/notifications.service';
import { SessionStore } from '../../core/session.store';

@Component({
  selector: 'app-order-board',
  standalone: true,
  imports: [RouterLink],
  template: `
    <header class="board-head">
      <h1>Orders</h1>
      <span class="badge">{{ unread() }} new</span>
      <input placeholder="Search" #search />
    </header>
    <nav class="filters">
      @for (b of branches; track b) {
        <button type="button" [class.active]="b === branch" (click)="pickBranch(b)">{{ b }}</button>
      }
      <button type="button" (click)="refresh()">Refresh (r)</button>
      <button type="button" (click)="exportCsv()">Export CSV</button>
    </nav>
    <section class="columns">
      @for (status of statuses; track status) {
        <div class="column">
          <h2>{{ status }}</h2>
          @for (order of byStatus(status); track order.id) {
            <a class="card" [routerLink]="['/orders', order.id]">#{{ order.id }} · {{ order.customer }}</a>
          }
        </div>
      }
    </section>
  `,
})
export class OrderBoardComponent implements OnInit {
  private readonly api = inject(OrdersApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationsService);
  private readonly session = inject(SessionStore);
  private readonly destroyRef = inject(DestroyRef);

  readonly branches = ['all', 'cairo', 'giza', 'alex'];
  readonly statuses: OrderStatus[] = ['New', 'Packing', 'Shipped'];
  readonly orders = signal<Order[]>([]);
  readonly unread = signal(0);
  private branch = 'all';
  private term = '';

  ngOnInit(): void {
    this.route.queryParamMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(params => {
        this.branch = params.get('branch') ?? 'all';
        this.term = params.get('q') ?? '';
      });

    interval(15_000)
      .pipe(
        startWith(0),
        switchMap(() => this.api.board(this.branch, this.term)),
      )
      .subscribe(orders => this.orders.set(orders));

    this.notifications.unread$.subscribe(count => this.unread.set(count));

    this.session.user$.subscribe(user => {
      if (!user) this.router.navigate(['/login']);
    });

    fromEvent<KeyboardEvent>(document, 'keydown')
      .pipe(map(e => e.key))
      .subscribe(key => {
        if (key === 'r') this.refresh();
      });
  }

  ngAfterViewInit(): void {
    const input = document.querySelector<HTMLInputElement>('.board-head input')!;
    fromEvent(input, 'input')
      .pipe(
        debounceTime(300),
        map(() => input.value.trim()),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(term => this.router.navigate([], { queryParams: { q: term || null }, queryParamsHandling: 'merge' }));
  }

  byStatus(status: OrderStatus): Order[] {
    return this.orders().filter(o => o.status === status);
  }

  pickBranch(branch: string): void {
    this.router.navigate([], { queryParams: { branch: branch === 'all' ? null : branch }, queryParamsHandling: 'merge' });
  }

  exportCsv(): void {
    const rows = this.orders().map(o => [o.id, o.customer, o.status].join(','));
    const blob = new Blob([['id,customer,status', ...rows].join('\n')], { type: 'text/csv' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `orders-${this.branch}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  countFor(status: OrderStatus): number {
    return this.byStatus(status).length;
  }

  refresh(): void {
    this.api.board(this.branch, this.term).subscribe(orders => this.orders.set(orders));
  }

  moveTo(order: Order, status: OrderStatus): void {
    this.api.move(order.id, status).subscribe({
      next: updated => this.orders.update(list => list.map(o => (o.id === updated.id ? updated : o))),
      error: () => alert('Could not move the order, try again.'),
    });
  }
}

// OrdersApi.board() returns HttpClient.get(...): it emits once and completes.
// NotificationsService.unread$ and SessionStore.user$ are BehaviorSubjects that live as long as the app.

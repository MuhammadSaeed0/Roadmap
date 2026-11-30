import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_BASE_URL, ApiService } from './api.service';

function setup() {
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting(), { provide: API_BASE_URL, useValue: '/api' }],
  });
  return { api: TestBed.inject(ApiService), http: TestBed.inject(HttpTestingController) };
}

describe('ApiService prefetching', () => {
  it('starts a topic page’s requests early and hands each one out once, without a second request', async () => {
    const { api, http } = setup();
    api.prefetchTopic(7);
    const lessons = http.expectOne('/api/topics/7/lessons');
    http.expectOne('/api/topics/7/videos');
    http.expectOne(r => r.url === '/api/discussions' && r.params.get('topicId') === '7' && r.params.get('sort') === 'votes');

    const fromPage = api.lessons(7);
    http.expectNone('/api/topics/7/lessons');   // served by the early request
    lessons.flush([{ id: 1 }]);
    expect(await fromPage).toEqual([{ id: 1 }]);

    // Used up: asking again goes to the server.
    void api.lessons(7);
    http.expectOne('/api/topics/7/lessons').flush([]);
  });

  it('reports a failed early request only when the page asks for it', async () => {
    const { api, http } = setup();
    api.prefetchTopic(8);
    http.expectOne('/api/topics/8/videos').flush({}, { status: 500, statusText: 'Server error' });
    http.expectOne('/api/topics/8/lessons').flush([]);
    http.expectOne(r => r.url === '/api/discussions').flush({ items: [] });
    await expect(api.topicVideos(8)).rejects.toBeTruthy();
  });
});

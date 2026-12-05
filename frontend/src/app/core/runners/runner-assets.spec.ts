import { cdnCopy, loadRunnerAsset, runnerAssetUrl } from './runner-assets';

describe('runnerAssetUrl', () => {
  const base = 'https://devpath.test/';

  it('accepts the runners’ own files', () => {
    expect(runnerAssetUrl('https://devpath.test/runners/csharp/_framework/System.Linq.4ax3k1b9z2.wasm', base)?.pathname)
      .toBe('/runners/csharp/_framework/System.Linq.4ax3k1b9z2.wasm');
    expect(runnerAssetUrl('https://devpath.test/runners/sql/sql-wasm.wasm', base)).not.toBeNull();
  });

  it('refuses anything the sandbox must not read with the site’s origin', () => {
    for (const url of [
      'https://devpath.test/api/auth/me',
      'https://devpath.test/runners/../api/notes',
      'https://devpath.test/runners/%2e%2e/api/notes',
      'https://devpath.test/runners/sql/sql-wasm.wasm?x=1',
      'https://evil.test/runners/sql/sql-wasm.wasm',
      'not a url',
    ]) expect(runnerAssetUrl(url, base), url).toBeNull();
  });
});

describe('the C# engine from the CDN', () => {
  const site = 'https://devpath.test';
  const cdn = 'https://abc123.devpath-cdn.pages.dev';
  const ref = new URL(`${site}/runners/csharp/refs/System.Linq.dll`);

  function page(mainSrc: string): Document {
    const doc = document.implementation.createHTMLDocument('t');
    const base = doc.createElement('base');
    base.href = `${site}/`;
    doc.head.appendChild(base);
    const script = doc.createElement('script');
    script.type = 'module';
    script.src = mainSrc;
    doc.body.appendChild(script);
    return doc;
  }

  /** A Cache Storage with one cache, enough for runner-assets.ts. */
  function fakeCaches() {
    const store = new Map<string, Response>();
    const cache = {
      match: async (key: string) => store.get(key)?.clone(),
      put: async (key: string, response: Response) => void store.set(key, response),
      keys: async () => [...store.keys()].map((k) => new Request(k)),
      delete: async (key: string) => store.delete(key),
    };
    vi.stubGlobal('caches', { open: async () => cache });
    return store;
  }

  afterEach(() => vi.unstubAllGlobals());

  it('maps the C#, Python and SQL engines, and only when the app itself came from the CDN', () => {
    const fromCdn = page(`${cdn}/main-A.js`);
    expect(cdnCopy(ref, fromCdn)?.href).toBe(`${cdn}/runners/csharp/refs/System.Linq.dll`);
    expect(cdnCopy(new URL(`${site}/runners/python/pyodide.asm.wasm`), fromCdn)?.href).toBe(`${cdn}/runners/python/pyodide.asm.wasm`);
    expect(cdnCopy(new URL(`${site}/runners/sql/sql-wasm.wasm`), fromCdn)?.href).toBe(`${cdn}/runners/sql/sql-wasm.wasm`);
    expect(cdnCopy(ref, page(`${site}/main-A.js`))).toBeNull();
    expect(cdnCopy(new URL(`${site}/runners/angular/vendor/core.js`), fromCdn)).toBeNull();
  });

  it('downloads from the CDN, keeps the copy under the site address, and checks it later with HEAD', async () => {
    const store = fakeCaches();
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) =>
      new Response(init?.method === 'HEAD' ? null : 'dll', { headers: { etag: 'W/"h1"', 'content-type': 'application/octet-stream' } }));
    vi.stubGlobal('fetch', fetchMock);
    const doc = page(`${cdn}/main-A.js`);

    const first = await loadRunnerAsset(ref, doc);
    expect(new TextDecoder().decode(first.body)).toBe('dll');
    expect(fetchMock.mock.calls[0][0]).toBe(`${cdn}/runners/csharp/refs/System.Linq.dll`);
    await vi.waitFor(() => expect(store.has(ref.href)).toBe(true));

    const again = await loadRunnerAsset(ref, doc);
    expect(new TextDecoder().decode(again.body)).toBe('dll');
    expect(fetchMock.mock.calls[1][1]?.method).toBe('HEAD');
    expect(fetchMock).toHaveBeenCalledTimes(2);   // the same ETag: no second download
  });

  it('falls back to the site when the CDN cannot be reached', async () => {
    fakeCaches();
    const fetchMock = vi.fn(async (url: string) => {
      if (url.startsWith(cdn)) throw new TypeError('Failed to fetch');
      return new Response('from site');
    });
    vi.stubGlobal('fetch', fetchMock);
    const asset = await loadRunnerAsset(ref, page(`${cdn}/main-A.js`));
    expect(new TextDecoder().decode(asset.body)).toBe('from site');
    expect(fetchMock.mock.calls.at(-1)?.[0]).toBe(ref.href);
  });
});

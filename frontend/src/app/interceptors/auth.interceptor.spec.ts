import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
  let http: HttpClient;
  let requests: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withInterceptors([authInterceptor])), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpClient);
    requests = TestBed.inject(HttpTestingController);
    localStorage.setItem('token', 'test-token');
  });

  afterEach(() => {
    localStorage.removeItem('token');
    requests.verify();
  });

  it('sends the token to the same-origin API', () => {
    http.get('/api/users/me').subscribe();
    const request = requests.expectOne('/api/users/me');
    expect(request.request.headers.get('Authorization')).toBe('Bearer test-token');
    request.flush({});
  });

  it('does not send the token to another origin', () => {
    http.get('https://example.test/api/users/me').subscribe();
    const request = requests.expectOne('https://example.test/api/users/me');
    expect(request.request.headers.has('Authorization')).toBeFalse();
    request.flush({});
  });
});

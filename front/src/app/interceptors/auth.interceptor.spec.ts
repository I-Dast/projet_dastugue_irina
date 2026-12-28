import {
  HttpClient,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideStore } from '@ngxs/store';
import { environment } from '../../environments/environment';
import { UserService } from '../services/user.service';
import { AuthState } from '../store/auth.state';
import { authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
  let http: HttpClient;
  let httpTesting: HttpTestingController;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        provideStore([AuthState]),
      ],
    });
    http = TestBed.inject(HttpClient);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('adds the stored bearer token to API calls but not unrelated origins', () => {
    TestBed.inject(UserService).startSession(
      {
        id: 1,
        login: 'ada.lovelace',
        nom: 'Lovelace',
        prenom: 'Ada',
        email: 'ada@example.com',
        telephone: '',
        isAdmin: false,
      },
      'access-token',
      'refresh-token',
    );

    http.get(`${environment.apiUrl.replace(/\/$/, '')}/api/pollutions`).subscribe();
    http.get('https://example.com/data').subscribe();

    const apiRequest = httpTesting.expectOne(
      `${environment.apiUrl.replace(/\/$/, '')}/api/pollutions`,
    );
    expect(apiRequest.request.headers.get('Authorization')).toBe(
      'Bearer access-token',
    );
    apiRequest.flush([]);

    const unrelatedRequest = httpTesting.expectOne('https://example.com/data');
    expect(unrelatedRequest.request.headers.has('Authorization')).toBe(false);
    unrelatedRequest.flush({});
  });
});

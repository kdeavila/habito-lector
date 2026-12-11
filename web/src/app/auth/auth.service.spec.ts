import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });

    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('creates an account for any valid email and loads that session', async () => {
    const email = 'lectora.nueva@example.org';
    const user = { id: 'user-99', email, name: 'Lectora Nueva' };

    const request = firstValueFrom(
      service.signUp({ name: user.name, email, password: 'secreto123' }),
    );

    const signUp = http.expectOne('/api/auth/sign-up/email');
    expect(signUp.request.method).toBe('POST');
    expect(signUp.request.body).toEqual({
      name: user.name,
      email,
      password: 'secreto123',
    });
    signUp.flush({ user });

    const me = http.expectOne('/api/me');
    expect(me.request.method).toBe('GET');
    me.flush({ user });

    await expect(request).resolves.toBeUndefined();
    expect(service.user()).toEqual(user);
    expect(service.status()).toBe('authenticated');
  });
});

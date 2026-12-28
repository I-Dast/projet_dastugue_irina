import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { Router, provideRouter } from '@angular/router';
import { provideStore, Store } from '@ngxs/store';
import { App } from './app';
import { AddFavorite } from './core/states/favorites/favorites.actions';
import { FavoritesState } from './core/states/favorites/favorites.state';
import { UserService } from './services/user.service';
import { AuthState } from './store/auth.state';

describe('App', () => {
  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideHttpClient(),
        provideRouter([]),
        provideStore([AuthState, FavoritesState]),
      ],
    }).compileComponents();
  });

  it('should create the app shell', () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('hides the account navigation until a token-backed session starts', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.user-navigation')).toBeNull();
  });

  it('shows the logout icon for a signed-in user and hides it after logout', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    const users = TestBed.inject(UserService);
    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    users.startSession({
      id: 1,
      login: 'ada',
      nom: 'Lovelace',
      prenom: 'Ada',
      email: 'ada@example.com',
      telephone: '',
      isAdmin: false,
    }, 'signed-user-token');
    fixture.detectChanges();

    const button: HTMLButtonElement | null =
      fixture.nativeElement.querySelector('.logout-button');
    expect(button).not.toBeNull();
    expect(button?.getAttribute('aria-label')).toBe('Se déconnecter');
    expect(fixture.nativeElement.querySelector('a[routerLink="/pollutions"]')?.getAttribute('aria-label'))
      .toBe('Accueil');
    expect(fixture.nativeElement.querySelector('a[routerLink="/account"]')?.getAttribute('aria-label'))
      .toBe('Mon compte');
    const favoritesLink: HTMLAnchorElement | null =
      fixture.nativeElement.querySelector('a[routerLink="/favoris"]');
    expect(favoritesLink?.getAttribute('aria-label')).toBe('Mes favoris, 0');
    expect(favoritesLink?.querySelector('.favorites-count')?.textContent).toBe('0');
    TestBed.inject(Store).dispatch(
      new AddFavorite({
        id: 12,
        titreDeclarationDePollution: 'Déchets sur les berges',
        typePollution: 'Plastique',
        description: 'Des déchets sont visibles près de la berge.',
        dateObservation: '2026-11-30',
        lieu: 'Strasbourg',
        latitude: 48.58,
        longitude: 7.75,
        photoUrl: '',
      }),
    );
    fixture.detectChanges();
    expect(favoritesLink?.getAttribute('aria-label')).toBe('Mes favoris, 1');
    expect(favoritesLink?.querySelector('.favorites-count')?.textContent).toBe('1');
    app.showLogoutWave({
      pointerType: 'mouse',
      clientX: 120,
      clientY: 80,
    } as PointerEvent);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.logout-wave')).not.toBeNull();

    button?.click();
    fixture.detectChanges();

    expect(users.isAuthenticated()).toBe(false);
    expect(fixture.nativeElement.querySelector('.logout-button')).toBeNull();
    expect(fixture.nativeElement.querySelector('.logout-wave')).toBeNull();
    expect(navigateSpy).toHaveBeenCalledWith('/login');
  });

  it('shows the waving hand for a mouse hover but not for touch', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;

    app.showLogoutWave({
      pointerType: 'mouse',
      clientX: 120,
      clientY: 80,
    } as PointerEvent);
    fixture.detectChanges();

    const hand: HTMLElement | null =
      fixture.nativeElement.querySelector('.logout-wave');
    expect(hand).not.toBeNull();
    expect(hand?.style.left).toBe('72px');
    expect(hand?.style.top).toBe('96px');
    expect(hand?.querySelector('.logout-wave__message')?.textContent).toBe('Bye bye !');

    app.hideLogoutWave();
    app.showLogoutWave({
      pointerType: 'touch',
      clientX: 120,
      clientY: 80,
    } as PointerEvent);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.logout-wave')).toBeNull();
  });
});

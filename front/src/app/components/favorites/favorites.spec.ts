import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideStore, Store } from '@ngxs/store';
import { firstValueFrom } from 'rxjs';
import { AddFavorite } from '../../core/states/favorites/favorites.actions';
import { FavoritesState } from '../../core/states/favorites/favorites.state';
import type { Pollution } from '../../models/pollution';
import { Favorites } from './favorites';

describe('Favorites', () => {
  const pollution: Pollution = {
    id: 12,
    titreDeclarationDePollution: 'Déchets sur les berges',
    typePollution: 'Plastique',
    description: 'Des déchets sont visibles près de la berge.',
    dateObservation: '2026-11-30',
    lieu: 'Strasbourg',
    latitude: 48.58,
    longitude: 7.75,
    photoUrl: '',
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [Favorites],
      providers: [provideRouter([]), provideStore([FavoritesState])],
    });
  });

  it('shows an explanatory empty state', () => {
    const fixture = TestBed.createComponent(Favorites);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Aucun favori enregistré');
    expect(fixture.nativeElement.querySelector('.clear-favorites-button')).toBeNull();
  });

  it('shows favorites and clears them only after confirmation', async () => {
    const store = TestBed.inject(Store);
    await firstValueFrom(store.dispatch(new AddFavorite(pollution)));
    const fixture = TestBed.createComponent(Favorites);
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Déchets sur les berges');
    expect(fixture.nativeElement.querySelector('.detail-link')?.getAttribute('href')).toBe(
      '/pollutions/12',
    );

    fixture.nativeElement.querySelector('.clear-favorites-button').click();
    fixture.detectChanges();

    expect(confirmSpy).toHaveBeenCalledWith(
      'Voulez-vous vraiment vider tous vos favoris ?',
    );
    expect(store.selectSnapshot(FavoritesState.items)).toEqual([]);
    expect(fixture.nativeElement.textContent).toContain('Aucun favori enregistré');
    confirmSpy.mockRestore();
  });
});

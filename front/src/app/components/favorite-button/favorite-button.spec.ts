import { TestBed } from '@angular/core/testing';
import { provideStore, Store } from '@ngxs/store';
import type { Pollution } from '../../models/pollution';
import { FavoritesState } from '../../core/states/favorites/favorites.state';
import { FavoriteButton } from './favorite-button';

describe('FavoriteButton', () => {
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
      imports: [FavoriteButton],
      providers: [provideStore([FavoritesState])],
    });
  });

  it('toggles the favorite state and updates its accessible label', async () => {
    const fixture = TestBed.createComponent(FavoriteButton);
    const store = TestBed.inject(Store);
    fixture.componentRef.setInput('pollution', pollution);
    fixture.detectChanges();

    const button: HTMLButtonElement = fixture.nativeElement.querySelector('button');
    expect(button.getAttribute('aria-pressed')).toBe('false');
    expect(button.getAttribute('aria-label')).toBe(
      'Ajouter aux favoris : Déchets sur les berges',
    );

    button.click();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(store.selectSnapshot(FavoritesState.countFavorites)).toBe(1);
    expect(button.getAttribute('aria-pressed')).toBe('true');
    expect(button.getAttribute('aria-label')).toBe(
      'Retirer des favoris : Déchets sur les berges',
    );
  });
});

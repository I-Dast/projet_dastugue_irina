import { TestBed } from '@angular/core/testing';
import { withNgxsStoragePlugin } from '@ngxs/storage-plugin';
import { provideStore, Store } from '@ngxs/store';
import { firstValueFrom } from 'rxjs';
import type { Pollution } from '../../../models/pollution';
import {
  AddFavorite,
  ClearFavorites,
  RemoveFavorite,
  ToggleFavorite,
} from './favorites.actions';
import { FavoritesState } from './favorites.state';

describe('FavoritesState', () => {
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
    localStorage.removeItem('favorites');
    TestBed.configureTestingModule({
      providers: [
        provideStore(
          [FavoritesState],
          withNgxsStoragePlugin({ keys: [FavoritesState] }),
        ),
      ],
    });
  });

  it('adds immutably, ignores duplicate IDs, and updates memoized selectors', async () => {
    const store = TestBed.inject(Store);
    const emptyItems = store.selectSnapshot(FavoritesState.items);

    await firstValueFrom(store.dispatch(new AddFavorite(pollution)));
    await firstValueFrom(
      store.dispatch(
        new AddFavorite({
          ...pollution,
          id: String(pollution.id),
          titreDeclarationDePollution: 'Doublon',
        }),
      ),
    );

    expect(store.selectSnapshot(FavoritesState.items)).toEqual([pollution]);
    expect(store.selectSnapshot(FavoritesState.items)).not.toBe(emptyItems);
    expect(store.selectSnapshot(FavoritesState.countFavorites)).toBe(1);
    expect(store.selectSnapshot(FavoritesState.isFavorite)(12)).toBe(true);
    expect(store.selectSnapshot(FavoritesState.isFavorite)('12')).toBe(true);
    expect(store.selectSnapshot(FavoritesState.isFavorite)(99)).toBe(false);
    expect(JSON.parse(localStorage.getItem('favorites') ?? 'null')).toEqual({
      items: [pollution],
    });
  });

  it('toggles, removes, and clears favorites', async () => {
    const store = TestBed.inject(Store);

    await firstValueFrom(
      store.dispatch(new ToggleFavorite({ ...pollution, id: String(pollution.id) })),
    );
    expect(store.selectSnapshot(FavoritesState.items)).toEqual([
      { ...pollution, id: String(pollution.id) },
    ]);

    await firstValueFrom(store.dispatch(new ToggleFavorite(pollution)));
    expect(store.selectSnapshot(FavoritesState.items)).toEqual([]);

    await firstValueFrom(store.dispatch(new AddFavorite(pollution)));
    await firstValueFrom(store.dispatch(new RemoveFavorite('12')));
    expect(store.selectSnapshot(FavoritesState.items)).toEqual([]);

    await firstValueFrom(store.dispatch(new AddFavorite(pollution)));
    await firstValueFrom(store.dispatch(new ClearFavorites()));
    expect(store.selectSnapshot(FavoritesState.items)).toEqual([]);
    expect(store.selectSnapshot(FavoritesState.countFavorites)).toBe(0);
    expect(JSON.parse(localStorage.getItem('favorites') ?? 'null')).toEqual({
      items: [],
    });
  });

  it('rejects unsaved pollutions without changing the state', async () => {
    const store = TestBed.inject(Store);

    await expect(
      firstValueFrom(store.dispatch(new AddFavorite({ ...pollution, id: undefined }))),
    ).rejects.toThrow('Une pollution doit être enregistrée avant d’être ajoutée aux favoris.');
    expect(store.selectSnapshot(FavoritesState.items)).toEqual([]);
  });

  it('restores favorites from localStorage when the state initializes', () => {
    localStorage.setItem('favorites', JSON.stringify({ items: [pollution] }));
    const store = TestBed.inject(Store);

    expect(store.selectSnapshot(FavoritesState.items)).toEqual([pollution]);
    expect(store.selectSnapshot(FavoritesState.countFavorites)).toBe(1);
  });
});

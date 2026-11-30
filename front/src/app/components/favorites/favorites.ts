import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Store } from '@ngxs/store';
import { ClearFavorites } from '../../core/states/favorites/favorites.actions';
import { FavoritesState } from '../../core/states/favorites/favorites.state';
import { FavoriteButton } from '../favorite-button/favorite-button';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FavoriteButton, RouterLink],
  selector: 'app-favorites',
  styleUrl: './favorites.css',
  templateUrl: './favorites.html',
})
export class Favorites {
  private readonly store = inject(Store);
  readonly favorites = this.store.selectSignal(FavoritesState.items);

  clearFavorites(): void {
    if (
      this.favorites().length > 0 &&
      window.confirm('Voulez-vous vraiment vider tous vos favoris ?')
    ) {
      this.store.dispatch(new ClearFavorites());
    }
  }
}

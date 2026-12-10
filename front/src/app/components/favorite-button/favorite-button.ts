import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { Store } from '@ngxs/store';
import type { Pollution } from '../../models/pollution';
import { ToggleFavorite } from '../../core/states/favorites/favorites.actions';
import { FavoritesState } from '../../core/states/favorites/favorites.state';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-favorite-button',
  styleUrl: './favorite-button.css',
  templateUrl: './favorite-button.html',
})
export class FavoriteButton {
  private readonly store = inject(Store);
  readonly pollution = input.required<Pollution>();
  private readonly isFavoriteForId = this.store.selectSignal(FavoritesState.isFavorite);
  readonly isFavorite = computed(() => {
    const id = this.pollution().id;
    return id !== undefined && this.isFavoriteForId()(id);
  });

  toggle(): void {
    const pollution = this.pollution();
    if (pollution.id !== undefined) {
      this.store.dispatch(new ToggleFavorite(pollution));
    }
  }
}

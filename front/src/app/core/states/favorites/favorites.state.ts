import { Injectable } from '@angular/core';
import { Action, Selector, State, StateContext } from '@ngxs/store';
import type { Pollution } from '../../../models/pollution';
import {
  AddFavorite,
  ClearFavorites,
  RemoveFavorite,
  ToggleFavorite,
} from './favorites.actions';

export interface FavoritesStateModel {
  items: Pollution[];
}

@State<FavoritesStateModel>({
  name: 'favorites',
  defaults: {
    items: [],
  },
})
@Injectable()
export class FavoritesState {
  @Selector()
  static items(state: FavoritesStateModel): Pollution[] {
    return state.items;
  }

  @Selector()
  static countFavorites(state: FavoritesStateModel): number {
    return state.items.length;
  }

  @Selector()
  static isFavorite(
    state: FavoritesStateModel,
  ): (pollutionId: number | string) => boolean {
    const ids = new Set(
      state.items
        .map((pollution) => pollution.id)
        .filter((id): id is number | string => id !== undefined)
        .map(String),
    );
    return (pollutionId) => ids.has(String(pollutionId));
  }

  @Action(AddFavorite)
  add(ctx: StateContext<FavoritesStateModel>, action: AddFavorite): void {
    const id = requirePollutionId(action.pollution);
    const state = ctx.getState();
    if (state.items.some((item) => item.id !== undefined && sameId(item.id, id))) {
      return;
    }

    ctx.patchState({ items: [...state.items, action.pollution] });
  }

  @Action(RemoveFavorite)
  remove(ctx: StateContext<FavoritesStateModel>, action: RemoveFavorite): void {
    const items = ctx.getState().items;
    ctx.patchState({
      items: items.filter(
        (item) => item.id === undefined || !sameId(item.id, action.pollutionId),
      ),
    });
  }

  @Action(ClearFavorites)
  clear(ctx: StateContext<FavoritesStateModel>): void {
    ctx.patchState({ items: [] });
  }

  @Action(ToggleFavorite)
  toggle(ctx: StateContext<FavoritesStateModel>, action: ToggleFavorite): void {
    const id = requirePollutionId(action.pollution);
    const items = ctx.getState().items;
    const isFavorite = items.some(
      (item) => item.id !== undefined && sameId(item.id, id),
    );

    ctx.patchState({
      items: isFavorite
        ? items.filter((item) => item.id === undefined || !sameId(item.id, id))
        : [...items, action.pollution],
    });
  }
}

function sameId(left: number | string, right: number | string): boolean {
  return String(left) === String(right);
}

function requirePollutionId(pollution: Pollution): number | string {
  if (pollution.id === undefined) {
    throw new Error('Une pollution doit être enregistrée avant d’être ajoutée aux favoris.');
  }

  return pollution.id;
}

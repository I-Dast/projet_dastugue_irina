import { Injectable } from '@angular/core';
import { Action, Selector, State, StateContext } from '@ngxs/store';
import {
  getStoredAccessToken,
} from '../services/auth-session';
import type { UserProfile } from '../services/user.service';
import { Login, Logout } from './auth.actions';

export interface AuthStateModel {
  user: UserProfile | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
}

const initialAuthState: AuthStateModel = {
  user: null,
  accessToken: null,
  refreshToken: null,
  isAuthenticated: false,
};

@State<AuthStateModel>({
  name: 'auth',
  defaults: initialAuthState,
})
@Injectable()
export class AuthState {
  ngxsOnInit(ctx: StateContext<AuthStateModel>): void {
    const state = ctx.getState();
    const accessToken = getStoredAccessToken();
    const isAuthenticated = accessToken !== null;
    ctx.patchState({
      isAuthenticated,
      accessToken: isAuthenticated ? accessToken : null,
      refreshToken: isAuthenticated ? state.refreshToken : null,
      user: isAuthenticated ? state.user : null,
    });
  }

  @Selector()
  static user(state: AuthStateModel): UserProfile | null {
    return state.user;
  }

  @Selector()
  static username(state: AuthStateModel): string | null {
    return state.user?.login ?? null;
  }

  @Selector()
  static isAuthenticated(state: AuthStateModel): boolean {
    return state.isAuthenticated;
  }

  @Selector()
  static accessToken(state: AuthStateModel): string | null {
    return state.accessToken;
  }

  @Selector()
  static refreshToken(state: AuthStateModel): string | null {
    return state.refreshToken;
  }

  @Selector()
  static isAdmin(state: AuthStateModel): boolean {
    return state.isAuthenticated && state.user?.isAdmin === true;
  }

  @Action(Login)
  login(ctx: StateContext<AuthStateModel>, action: Login): void {
    const state = ctx.getState();
    ctx.patchState({
      user: action.user,
      isAuthenticated: true,
      accessToken: action.accessToken === undefined
        ? state.accessToken
        : action.accessToken,
      refreshToken: action.refreshToken === undefined
        ? state.refreshToken
        : action.refreshToken,
    });
  }

  @Action(Logout)
  logout(ctx: StateContext<AuthStateModel>): void {
    ctx.setState({ ...initialAuthState });
  }
}

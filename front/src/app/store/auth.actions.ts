import type { UserProfile } from '../services/user.service';

export class Login {
  static readonly type = '[Auth] Login';

  constructor(
    readonly user: UserProfile,
    readonly accessToken?: string | null,
    readonly refreshToken?: string | null,
  ) {}
}

export class Logout {
  static readonly type = '[Auth] Logout';
}

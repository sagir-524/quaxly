import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-local';
import type { User } from '../../../core/database/schema';
import { AuthService } from '../auth.service';
import { LOCAL_STRATEGY } from '../auth.types';

/** Email + password login. */
@Injectable()
export class LocalStrategy extends PassportStrategy(Strategy, LOCAL_STRATEGY) {
  constructor(private readonly auth: AuthService) {
    super({ usernameField: 'email', passwordField: 'password' });
  }

  /** Throws 401 on bad credentials. */
  validate(email: string, password: string): Promise<User> {
    return this.auth.validateCredentials(email, password);
  }
}

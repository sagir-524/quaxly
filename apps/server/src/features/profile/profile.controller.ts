import { Body, Controller, Get, Patch } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCookieAuth,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ZodResponse } from 'nestjs-zod';
import { type AuthUser, CurrentUser } from '../auth';
import { ProfileDto, UpdateProfileDto } from './profile.dto';
import { ProfileService } from './profile.service';

/** The signed-in user's own profile. (GET /api/auth/me stays lean and never includes it.) */
@ApiTags('profile')
@ApiCookieAuth()
@ApiUnauthorizedResponse()
@Controller('profile')
export class ProfileController {
  constructor(private readonly profiles: ProfileService) {}

  @Get()
  @ZodResponse({ type: ProfileDto })
  get(@CurrentUser() user: AuthUser) {
    return this.profiles.get(user.id);
  }

  @Patch()
  @ZodResponse({
    type: ProfileDto,
    description:
      'Omitted fields are unchanged, null clears a field, address: null removes the address',
  })
  @ApiBadRequestResponse({ description: 'Validation failed' })
  update(@CurrentUser() user: AuthUser, @Body() body: UpdateProfileDto) {
    return this.profiles.update(user.id, body);
  }
}

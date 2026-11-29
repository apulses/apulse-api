import { Body, Controller, Patch, Req, UseGuards } from '@nestjs/common';

import { UpdateProfileDto } from './dto/update-profile.dto';
import { UserService } from './user.service';
import { AccessTokenGuard } from '../auth/guards/access-token.guard';
import type { AuthenticatedRequest, AuthenticatedUser } from 'src/types';

@Controller('users')
@UseGuards(AccessTokenGuard)
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Patch('/me')
  patchUser(
    @Req() request: AuthenticatedRequest,
    @Body() updateProfilePayload: UpdateProfileDto,
  ): Promise<AuthenticatedUser> {
    return this.userService.patchUser(request.user.id, updateProfilePayload);
  }
}

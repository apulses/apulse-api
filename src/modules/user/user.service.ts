import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { User } from './entities/user.entity';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { AuthService, hashPassword } from '../auth/auth.service';
import { randomBytes } from 'crypto';
import { AuthenticatedUser } from 'src/types';

@Injectable()
export class UserService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly authService: AuthService,
  ) {}

  async patchUser(
    userId: string,
    dto: UpdateProfileDto,
  ): Promise<AuthenticatedUser> {
    const hasCurrentPassword = dto.currentPassword !== undefined;
    const hasNewPassword = dto.newPassword !== undefined;

    // Password fields must be provided together.
    if (hasCurrentPassword !== hasNewPassword) {
      throw new BadRequestException(
        'Current password and new password must be provided together.',
      );
    }

    // Ensure at least one field was provided.
    const hasUpdates = Object.values(dto).some((value) => value !== undefined);

    if (!hasUpdates) {
      throw new BadRequestException('At least one field must be provided.');
    }

    const user = await this.userRepository
      .createQueryBuilder('user')
      .addSelect(['user.password', 'user.saltPass'])
      .leftJoinAndSelect('user.role', 'role')
      .leftJoinAndSelect('role.permissions', 'permission')
      .where('user.id = :userId', { userId })
      .getOne();

    if (!user) {
      throw new NotFoundException('User not found.');
    }

    if (hasCurrentPassword && hasNewPassword) {
      const isPasswordValid = await this.authService.verifyPassword(
        dto.currentPassword!,
        user.password,
        user.saltPass,
      );

      if (!isPasswordValid) {
        throw new BadRequestException('Current password is incorrect.');
      }

      const salt = randomBytes(16).toString('hex');
      const passwordHash = await hashPassword(dto.newPassword!, salt);

      user.password = passwordHash.toString('hex');
      user.saltPass = salt;
    }

    // Update first name only when provided.
    if (dto.firstName !== undefined) {
      const firstName = dto.firstName?.trim();

      if (!firstName) {
        throw new BadRequestException('First name cannot be empty.');
      }

      user.firstName = firstName;
    }

    // Update last name only when provided.
    if (dto.lastName !== undefined) {
      const lastName = dto.lastName?.trim();

      if (!lastName) {
        throw new BadRequestException('Last name cannot be empty.');
      }

      user.lastName = lastName;
    }

    // An omitted phone leaves it unchanged.
    // null or an empty string clears it.
    if (dto.phone !== undefined) {
      user.phone = dto.phone?.trim() || null;
    }

    if (dto.avatar !== undefined) {
      user.avatar = dto.avatar?.trim() || null;
    }

    const updatedUser = await this.userRepository.save(user);
    return this.authService.toAuthenticatedUser(updatedUser);
  }
}

import {
  ConflictException,
  Injectable,
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';
import {
  createHash,
  createHmac,
  randomBytes,
  randomUUID,
  scrypt as scryptCallback,
  timingSafeEqual,
} from 'node:crypto';
import { DataSource, IsNull, QueryFailedError } from 'typeorm';
import type { EntityManager } from 'typeorm';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { User } from '../user/entities/user.entity';
import { Role } from '../role/entities/role.entity';
import { RefreshToken } from './entities/refresh-token.entity';
import type { AuthSession } from '../../types/auth.type';
import type { AuthenticatedUser } from '../../types/authenticated-user/authenticated-user';

const ACCESS_TOKEN_LIFETIME_SECONDS = 15 * 60;
const REFRESH_TOKEN_LIFETIME_DAYS = 30;
const SCRYPT_KEY_LENGTH = 64;
const REFRESH_TOKEN_LIFETIME_MS =
  REFRESH_TOKEN_LIFETIME_DAYS * 24 * 60 * 60 * 1000;

export function hashPassword(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCallback(password, salt, SCRYPT_KEY_LENGTH, (error, derivedKey) => {
      if (error) reject(error);
      else resolve(derivedKey);
    });
  });
}

function signAccessToken(user: User, secret: string): string {
  const now = Math.floor(Date.now() / 1000);
  const encode = (value: unknown) =>
    Buffer.from(JSON.stringify(value)).toString('base64url');
  const unsignedToken = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({
    sub: user.id,
    roleId: user.roleId,
    roleCode: user.role.code,
    iat: now,
    exp: now + ACCESS_TOKEN_LIFETIME_SECONDS,
  })}`;
  const signature = createHmac('sha256', secret)
    .update(unsignedToken)
    .digest('base64url');

  return `${unsignedToken}.${signature}`;
}

function getAccessTokenSecret(): string {
  const secret = process.env.JWT_ACCESS_SECRET;
  if (!secret) {
    throw new InternalServerErrorException(
      'JWT_ACCESS_SECRET is not configured',
    );
  }
  return secret;
}

@Injectable()
export class AuthService {
  constructor(private readonly dataSource: DataSource) {}

  async getCurrentUser(accessToken: string): Promise<AuthenticatedUser> {
    const payload = this.verifyAccessToken(accessToken);
    const user = await this.dataSource
      .getRepository(User)
      .createQueryBuilder('user')
      .leftJoinAndSelect('user.role', 'role')
      .leftJoinAndSelect('role.permissions', 'permission')
      .where('user.id = :id', { id: payload.sub })
      .getOne();

    if (!user) {
      throw new UnauthorizedException('Invalid access token');
    }

    return this.toAuthenticatedUser(user);
  }

  toAuthenticatedUser(user: User): AuthenticatedUser {
    return {
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      phone: user.phone,
      createdAt: user.createdAt.toISOString(),
      updatedAt: user.updatedAt.toISOString(),
      roleId: user.roleId,
      roleCode: user.role.code,
      permissions: user.role.permissions?.map((permission) => permission.code),
      name: user.name,
      avatar: user.avatar,
    };
  }

  async logout(refreshToken?: string): Promise<void> {
    if (!refreshToken) {
      return;
    }

    const tokenHash = createHash('sha256').update(refreshToken).digest('hex');
    await this.dataSource.transaction(async (manager) => {
      const refreshRepository = manager.getRepository(RefreshToken);
      const sessionCandidate = await refreshRepository.findOne({
        where: { tokenHash },
      });

      if (!sessionCandidate) {
        return;
      }

      await this.lockRefreshSession(manager, sessionCandidate.sessionId);
      const session = await refreshRepository.findOne({
        where: { tokenHash },
        lock: { mode: 'pessimistic_write' },
      });

      if (session) {
        await refreshRepository.update(
          { sessionId: session.sessionId, revokedAt: IsNull() },
          { revokedAt: new Date() },
        );
      }
    });
  }

  async refresh(refreshToken: string): Promise<AuthSession> {
    const accessTokenSecret = getAccessTokenSecret();
    const tokenHash = createHash('sha256').update(refreshToken).digest('hex');
    const now = new Date();

    const session = await this.dataSource.transaction(async (manager) => {
      const refreshRepository = manager.getRepository(RefreshToken);
      const tokenCandidate = await refreshRepository.findOne({
        where: { tokenHash },
      });

      if (!tokenCandidate) {
        return null;
      }

      await this.lockRefreshSession(manager, tokenCandidate.sessionId);
      const currentToken = await refreshRepository.findOne({
        where: { tokenHash },
        lock: { mode: 'pessimistic_write' },
      });

      if (!currentToken) {
        return null;
      }

      if (currentToken.revokedAt || currentToken.expiresAt <= now) {
        await refreshRepository.update(
          { sessionId: currentToken.sessionId, revokedAt: IsNull() },
          { revokedAt: now },
        );
        return null;
      }

      const user = await manager.getRepository(User).findOne({
        where: { id: currentToken.userId },
        relations: { role: { permissions: true } },
      });

      if (!user) {
        await refreshRepository.update(
          { sessionId: currentToken.sessionId, revokedAt: IsNull() },
          { revokedAt: now },
        );
        return null;
      }

      currentToken.revokedAt = now;
      await refreshRepository.save(currentToken);
      const nextRefreshToken = await this.createRefreshToken(
        manager,
        user,
        currentToken.sessionId,
      );

      return {
        accessToken: signAccessToken(user, accessTokenSecret),
        refreshToken: nextRefreshToken,
      };
    });

    if (!session) {
      throw new UnauthorizedException('Invalid or expired refresh session');
    }

    return session;
  }

  async login(dto: LoginDto): Promise<AuthSession> {
    const accessTokenSecret = getAccessTokenSecret();

    const user = await this.dataSource
      .getRepository(User)
      .createQueryBuilder('user')
      .addSelect(['user.password', 'user.saltPass'])
      .leftJoinAndSelect('user.role', 'role')
      .where('LOWER(user.email) = :email', {
        email: dto.email.toLowerCase(),
      })
      .getOne();

    if (
      !user ||
      !user.password ||
      !user.saltPass ||
      !(await this.verifyPassword(dto.password, user.password, user.saltPass))
    ) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const refreshToken = await this.dataSource.transaction(async (manager) => {
      user.lastLoginAt = new Date();
      await manager.getRepository(User).save(user);

      return this.createRefreshToken(manager, user, randomUUID());
    });

    return {
      accessToken: signAccessToken(user, accessTokenSecret),
      refreshToken,
    };
  }

  async register(dto: RegisterDto): Promise<AuthSession> {
    const accessTokenSecret = getAccessTokenSecret();

    const userRepository = this.dataSource.getRepository(User);
    const roleRepository = this.dataSource.getRepository(Role);
    const email = dto.email.toLowerCase();
    const existingUser = await userRepository.findOneBy({ email });

    if (existingUser) {
      throw new ConflictException('An account with this email already exists');
    }

    const customerRoleCode = 'customer' as Role['code'];
    await roleRepository.upsert(
      {
        name: 'Customer',
        code: customerRoleCode,
        description: 'Customer account access.',
      },
      { conflictPaths: ['code'], skipUpdateIfNoValuesChanged: true },
    );
    const customerRole = await roleRepository.findOneByOrFail({
      code: customerRoleCode,
    });

    const salt = randomBytes(16).toString('hex');
    const passwordHash = await hashPassword(dto.password, salt);
    try {
      const user = userRepository.create({
        firstName: dto.firstName,
        lastName: dto.lastName,
        name: `${dto.firstName} ${dto.lastName}`.trim(),
        email,
        password: passwordHash.toString('hex'),
        phone: dto.phone ?? null,
        roleId: customerRole.id,
        role: customerRole,
        lastLoginAt: new Date(),
        avatar: null,
        saltPass: salt,
      });

      const savedSession = await this.dataSource.transaction(
        async (manager) => {
          const saved = await manager.getRepository(User).save(user);
          const refreshToken = await this.createRefreshToken(
            manager,
            saved,
            randomUUID(),
          );
          return { user: saved, refreshToken };
        },
      );

      return {
        accessToken: signAccessToken(savedSession.user, accessTokenSecret),
        refreshToken: savedSession.refreshToken,
      };
    } catch (error) {
      if (
        error instanceof QueryFailedError &&
        (error as QueryFailedError & { driverError?: { code?: string } })
          .driverError?.code === '23505'
      ) {
        throw new ConflictException(
          'An account with this email already exists',
        );
      }

      throw error;
    }
  }

  private async createRefreshToken(
    manager: EntityManager,
    user: User,
    sessionId: string,
  ): Promise<string> {
    const token = randomBytes(48).toString('base64url');
    const tokenHash = createHash('sha256').update(token).digest('hex');

    await manager.getRepository(RefreshToken).save({
      userId: user.id,
      user,
      sessionId,
      tokenHash,
      expiresAt: new Date(Date.now() + REFRESH_TOKEN_LIFETIME_MS),
      revokedAt: null,
      deviceInfo: null,
    });

    return token;
  }

  private async lockRefreshSession(
    manager: EntityManager,
    sessionId: string,
  ): Promise<void> {
    await manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', [
      sessionId,
    ]);
  }

  public async verifyPassword(
    password: string,
    storedHash: string,
    salt: string,
  ): Promise<boolean> {
    if (!storedHash || !salt) {
      return false;
    }

    const expected = Buffer.from(storedHash, 'hex');

    if (expected.length !== SCRYPT_KEY_LENGTH) {
      return false;
    }

    const actual = await hashPassword(password, salt);
    return timingSafeEqual(actual, expected);
  }

  private verifyAccessToken(token: string): { sub: string } {
    const secret = process.env.JWT_ACCESS_SECRET;

    if (!secret) {
      throw new InternalServerErrorException(
        'JWT_ACCESS_SECRET is not configured',
      );
    }

    const [encodedHeader, encodedPayload, encodedSignature, ...extraParts] =
      token.split('.');

    if (
      !encodedHeader ||
      !encodedPayload ||
      !encodedSignature ||
      extraParts.length > 0
    ) {
      throw new UnauthorizedException('Invalid access token');
    }

    try {
      const header = JSON.parse(
        Buffer.from(encodedHeader, 'base64url').toString('utf8'),
      ) as { alg?: string };
      const payload = JSON.parse(
        Buffer.from(encodedPayload, 'base64url').toString('utf8'),
      ) as { sub?: string; exp?: number };
      const expectedSignature = createHmac('sha256', secret)
        .update(`${encodedHeader}.${encodedPayload}`)
        .digest();
      const suppliedSignature = Buffer.from(encodedSignature, 'base64url');

      if (
        header.alg !== 'HS256' ||
        suppliedSignature.length !== expectedSignature.length ||
        !timingSafeEqual(suppliedSignature, expectedSignature) ||
        typeof payload.sub !== 'string' ||
        typeof payload.exp !== 'number' ||
        payload.exp <= Math.floor(Date.now() / 1000)
      ) {
        throw new UnauthorizedException('Invalid or expired access token');
      }

      return { sub: payload.sub };
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }

      throw new UnauthorizedException('Invalid access token');
    }
  }
}

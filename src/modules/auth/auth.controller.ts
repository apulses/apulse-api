import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
  UnauthorizedException,
} from '@nestjs/common';
import type { CookieOptions, Request, Response } from 'express';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import type { AuthTokenResponse } from '../../types/auth.type';
import { LoginDto } from './dto/login.dto';
import { AccessTokenGuard } from './guards/access-token.guard';
import {
  type AuthenticatedUser,
  RoleCode,
  type AuthenticatedRequest,
} from '../../types';
import { getCorsOrigins } from '../../core/config/cors-config';
import { RolesGuard } from './guards/roles.guard';
import { Roles } from '../../decorators/roles.decorator';

const REFRESH_COOKIE_NAME = 'apulse_refresh';
const REFRESH_COOKIE_PATH = '/api/auth';

function refreshCookieOptions(): CookieOptions {
  const isProduction = process.env.NODE_ENV === 'production';

  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    path: REFRESH_COOKIE_PATH,
  };
}

function readRefreshCookie(cookieHeader?: string): string | undefined {
  if (!cookieHeader) {
    return undefined;
  }

  for (const cookie of cookieHeader.split(';')) {
    const separatorIndex = cookie.indexOf('=');
    if (separatorIndex < 0) {
      continue;
    }

    if (cookie.slice(0, separatorIndex).trim() !== REFRESH_COOKIE_NAME) {
      continue;
    }

    const token = cookie.slice(separatorIndex + 1).trim();
    return /^[A-Za-z0-9_-]{64}$/.test(token) ? token : undefined;
  }

  return undefined;
}

function assertTrustedOrigin(origin: string | undefined): void {
  if (!origin || !getCorsOrigins().includes(origin)) {
    throw new ForbiddenException('Untrusted request origin');
  }
}

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthTokenResponse> {
    const session = await this.authService.register(dto);
    response.cookie(
      REFRESH_COOKIE_NAME,
      session.refreshToken,
      refreshCookieOptions(),
    );
    return { accessToken: session.accessToken };
  }

  @Post('login')
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthTokenResponse> {
    const session = await this.authService.login(dto);
    response.cookie(
      REFRESH_COOKIE_NAME,
      session.refreshToken,
      refreshCookieOptions(),
    );
    return { accessToken: session.accessToken };
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthTokenResponse> {
    assertTrustedOrigin(request.headers.origin);
    const refreshToken = readRefreshCookie(request.headers.cookie);

    if (!refreshToken) {
      response.clearCookie(REFRESH_COOKIE_NAME, refreshCookieOptions());
      throw new UnauthorizedException('Refresh session is required');
    }

    try {
      const session = await this.authService.refresh(refreshToken);
      response.cookie(
        REFRESH_COOKIE_NAME,
        session.refreshToken,
        refreshCookieOptions(),
      );
      return { accessToken: session.accessToken };
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        response.clearCookie(REFRESH_COOKIE_NAME, refreshCookieOptions());
      }
      throw error;
    }
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    assertTrustedOrigin(request.headers.origin);
    await this.authService.logout(readRefreshCookie(request.headers.cookie));
    response.clearCookie(REFRESH_COOKIE_NAME, refreshCookieOptions());
  }

  @Get('me')
  @UseGuards(AccessTokenGuard, RolesGuard)
  @Roles(RoleCode.ADMIN)
  getCurrentUser(@Req() request: AuthenticatedRequest): AuthenticatedUser {
    return request.user;
  }
}

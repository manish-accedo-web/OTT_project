
import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { Request } from 'express';
import { SubscriptionTier } from '../../schemas/user.schema/user.schema.js';
const ACCESS_TTL = process.env.JWT_ACCESS_EXPIRES_IN
  ? parseInt(process.env.JWT_ACCESS_EXPIRES_IN, 10) * 60
  : 900;
const REFRESH_TTL = process.env.JWT_REFRESH_EXPIRES_IN
  ? parseInt(process.env.JWT_REFRESH_EXPIRES_IN, 10) * 24 * 60 * 60
  : 604800;
interface AccessTokenPayload {
  sub: string;
  email: string;
  subscriptionTier: SubscriptionTier;
  typ: string;
}

interface AuthenticatedRequest extends Request {
  user: {
    userId: string;
    email: string;
    subscriptionTier: SubscriptionTier;
  };
}

@Injectable()
export class AccessTokenGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async canActivate(
    context: ExecutionContext,
  ): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<AuthenticatedRequest>();

    const authHeader = request.headers.authorization;

    if (!authHeader?.startsWith('Bearer ')) {
      throw new UnauthorizedException(
        'Access token is required',
      );
    }

    const token = authHeader.substring(7).trim();

    if (!token) {
      throw new UnauthorizedException(
        'Access token is required',
      );
    }

    try {
      const payload =
        await this.jwtService.verifyAsync<AccessTokenPayload>(
          token,
          {
            secret: this.configService.getOrThrow<string>(
              'JWT_ACCESS_SECRET',
            ),
            algorithms: ['HS256'],
          },
        );

      if (
        !payload.sub ||
        !payload.email ||
        payload.typ !== 'access' ||
        !Object.values(SubscriptionTier).includes(
          payload.subscriptionTier,
        )
      ) {
        throw new UnauthorizedException(
          'Invalid access token payload',
        );
      }

      request.user = {
        userId: payload.sub,
        email: payload.email,
        subscriptionTier: payload.subscriptionTier,
      };

      return true;
    } catch {
      throw new UnauthorizedException(
        'Invalid or expired access token',
      );
    }
  }
}

export {ACCESS_TTL, REFRESH_TTL};

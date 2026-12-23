
import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import * as bcrypt from 'bcrypt';

import { User, UserDocument } from './schemas/user.schema/user.schema.js';
import { SignupDto } from './dto/signup.dto/signup.dto.js';
import { LoginDto } from './dto/login.dto/login.dto.js';
import { randomUUID } from 'crypto';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { RedisService } from '../redis/redis.service.js';
import { createHash } from 'crypto';
import { RefreshTokenDto } from './dto/refresh-token.dto/refresh-token.dto.js';
import { ACCESS_TTL, REFRESH_TTL } from './guards/access-token/access-token.guard.ts';

@Injectable()
export class AuthService {
  constructor(
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly redisService: RedisService,
  ) {}

  async signup(signupDto: SignupDto) {
    const { email, password } = signupDto;

    // Hash password before saving
    const hashedPassword = await bcrypt.hash(password, 12);

    try {
      const user = await this.userModel.create({
        email,
        password: hashedPassword,
      });

      // Never return the password hash
      return {
        message: 'User registered successfully',
        user: {
          id: user._id.toString(),
          email: user.email,
          subscriptionTier: user.subscriptionTier,
        },
      };
    } catch (error: unknown) {
      // MongoDB duplicate key error
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 11000
      ) {
        throw new ConflictException(
          'Email is already registered',
        );
      }

      throw error;
    }
  }

  //login
  async login(loginDto: LoginDto) {
    const { email, password } = loginDto;

    // 1. Find user by email
    const user = await this.userModel
      .findOne({ email })
      .select('+password')
      .exec();

    if (!user) {
      throw new UnauthorizedException(
        'Incorrect email',
      );
    }

    // 2. Verify password
    const isPasswordValid = await bcrypt.compare(
      password,
      user.password,
    );

    if (!isPasswordValid) {
      throw new UnauthorizedException(
        'Incorrect password',
      );
    }

    // 3. Generate unique session ID
    const sessionId = randomUUID();

    // 4. Prepare JWT payloads
    const accessPayload = {
      sub: user._id.toString(),
      email: user.email,
      subscriptionTier: user.subscriptionTier,
      typ: 'access',
    };

    const refreshPayload = {
      sub: user._id.toString(),
      jti: sessionId,
      typ: 'refresh',
    };

    // 5. Generate access token
    const accessToken = await this.jwtService.signAsync(
      accessPayload,
      {
        secret: this.configService.getOrThrow<string>(
          'JWT_ACCESS_SECRET',
        ),
        expiresIn: ACCESS_TTL,
      },
    );

    // 6. Generate refresh token
    const refreshToken = await this.jwtService.signAsync(
      refreshPayload,
      {
        secret: this.configService.getOrThrow<string>(
          'JWT_REFRESH_SECRET',
        ),
        expiresIn: 604800,
      },
    );

    // 7. Hash refresh token before Redis storage
    const refreshTokenHash = createHash('sha256')
      .update(refreshToken)
      .digest('hex');

    // 8. Store refresh-token session in Redis
    await this.redisService.set(
      `refresh:${sessionId}`,
      refreshTokenHash,
      REFRESH_TTL,
    );

    // 9. Return authentication response
    return {
      message: 'Login successful',

      accessToken,
      refreshToken,

      tokenType: 'Bearer',
      expiresIn: ACCESS_TTL,

      user: {
        id: user._id.toString(),
        email: user.email,
        subscriptionTier: user.subscriptionTier,
      },
    };
  }


  //refresh token

  async refresh(refreshTokenDto: RefreshTokenDto) {
    const { refreshToken } = refreshTokenDto;

    const refreshSecret =
      this.configService.getOrThrow<string>(
        'JWT_REFRESH_SECRET',
      );

    // 1. Verify refresh token signature and expiration
    let payload: {
      sub: string;
      jti: string;
      typ: string;
    };

    try {
      payload = await this.jwtService.verifyAsync(
        refreshToken,
        {
          secret: refreshSecret,
          algorithms: ['HS256'],
        },
      );
    } catch {
      throw new UnauthorizedException(
        'Invalid or expired refresh token',
      );
    }

    // 2. Validate required JWT claims
    if (
      !payload.sub ||
      !payload.jti ||
      payload.typ !== 'refresh'
    ) {
      throw new UnauthorizedException(
        'Invalid refresh token payload',
      );
    }

    // 3. Calculate hash of supplied refresh token
    const oldHash = createHash('sha256')
      .update(refreshToken)
      .digest('hex');

    const oldKey = `refresh:${payload.jti}`;

    // 4. Verify that the user still exists
    const user = await this.userModel
      .findById(payload.sub)
      .exec();

    if (!user) {
      throw new UnauthorizedException(
        'User no longer exists',
      );
    }

    // 5. Generate a new session ID
    const newSessionId = randomUUID();

    // 6. Generate new access token
    const accessToken = await this.jwtService.signAsync(
      {
        sub: user._id.toString(),
        email: user.email,
        subscriptionTier: user.subscriptionTier,
        typ: 'access',
      },
      {
        secret: this.configService.getOrThrow<string>(
          'JWT_ACCESS_SECRET',
        ),
        expiresIn: ACCESS_TTL,
        algorithm: 'HS256',
      },
    );

    // 7. Generate new refresh token
    const newRefreshToken =
      await this.jwtService.signAsync(
        {
          sub: user._id.toString(),
          jti: newSessionId,
          typ: 'refresh',
        },
        {
          secret: refreshSecret,
          expiresIn: REFRESH_TTL,
          algorithm: 'HS256',
        },
      );

    // 8. Hash the new refresh token
    const newHash = createHash('sha256')
      .update(newRefreshToken)
      .digest('hex');

    // 9. Atomically rotate the Redis session
    const rotated = await this.redisService.rotateSession(
      oldKey,
      oldHash,
      `refresh:${newSessionId}`,
      newHash,
      REFRESH_TTL,
    );

    if (!rotated) {
      throw new UnauthorizedException(
        'Refresh token has already been used or revoked',
      );
    }

    // 10. Return new token pair
    return {
      message: 'Token refreshed successfully',
      accessToken,
      refreshToken: newRefreshToken,
      tokenType: 'Bearer',
      expiresIn: ACCESS_TTL,
    };
  }
  //logout
  async logout(refreshTokenDto: RefreshTokenDto) {
  const { refreshToken } = refreshTokenDto;

  const refreshSecret =
    this.configService.getOrThrow<string>(
      'JWT_REFRESH_SECRET',
    );

  let payload: {
    sub: string;
    jti: string;
    typ: string;
  };

  // Verify refresh token
  try {
    payload = await this.jwtService.verifyAsync(
      refreshToken,
      {
        secret: refreshSecret,
        algorithms: ['HS256'],
      },
    );
  } catch {
    throw new UnauthorizedException(
      'Invalid or expired refresh token',
    );
  }

  // Validate token payload
  if (
    !payload.sub ||
    !payload.jti ||
    payload.typ !== 'refresh'
  ) {
    throw new UnauthorizedException(
      'Invalid refresh token payload',
    );
  }

  // Generate SHA256 hash of the supplied token
  const tokenHash = createHash('sha256')
    .update(refreshToken)
    .digest('hex');

  const sessionKey = `refresh:${payload.jti}`;

  // Atomically revoke the matching Redis session
  await this.redisService.revokeSession(
    sessionKey,
    tokenHash,
  );

  return {
    message: 'Logged out successfully',
  };
}
}

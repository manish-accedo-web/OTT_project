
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
        expiresIn: 900,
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
      604800,
    );

    // 9. Return authentication response
    return {
      message: 'Login successful',

      accessToken,
      refreshToken,

      tokenType: 'Bearer',
      expiresIn: 900,

      user: {
        id: user._id.toString(),
        email: user.email,
        subscriptionTier: user.subscriptionTier,
      },
    };
  }
}


import {
  ConflictException,
  Injectable,
} from '@nestjs/common';

import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import * as bcrypt from 'bcrypt';

import { User, UserDocument } from './schemas/user.schema/user.schema.js';
import { SignupDto } from './dto/signup.dto/signup.dto.js';

@Injectable()
export class AuthService {
  constructor(
    @InjectModel(User.name)
    private readonly userModel: Model<UserDocument>,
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
}

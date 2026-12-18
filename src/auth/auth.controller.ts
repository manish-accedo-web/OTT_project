
import {
  Body,
  Controller,
  Post,
} from '@nestjs/common';

import { AuthService } from './auth.service.js';
import { SignupDto } from './dto/signup.dto/signup.dto.js';
import { LoginDto } from './dto/login.dto/login.dto.js';
import { RefreshTokenDto } from './dto/refresh-token.dto/refresh-token.dto.js';

@Controller('api/v1/auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
  ) {}

  @Post('signup')
  async signup(@Body() signupDto: SignupDto) {
    return this.authService.signup(signupDto);
  }

  @Post('login')
  async login(@Body() loginDto: LoginDto) {
    return this.authService.login(loginDto);
  }


  @Post('refresh')
  async refresh(
    @Body() refreshTokenDto: RefreshTokenDto,
  ) {
    return this.authService.refresh(refreshTokenDto);
  }

    @Post('logout')
    async logout(
    @Body() refreshTokenDto: RefreshTokenDto,
    ) {
    return this.authService.logout(refreshTokenDto);
    }
}

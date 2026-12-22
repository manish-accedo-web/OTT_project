
import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';

import { AuthService } from './auth.service.js';
import { SignupDto } from './dto/signup.dto/signup.dto.js';
import { LoginDto } from './dto/login.dto/login.dto.js';
import { RefreshTokenDto } from './dto/refresh-token.dto/refresh-token.dto.js';
import { AccessTokenGuard } from './guards/access-token/access-token.guard.js';

@Controller('api/v1/auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
  ) {}

  @Post('signup') //signup endpoint for user registration
  async signup(@Body() signupDto: SignupDto) {
    return this.authService.signup(signupDto);
  }

  @Post('login') //login endpoint for user authentication
  async login(@Body() loginDto: LoginDto) {
    return this.authService.login(loginDto);
  }


  @Post('refresh') //refresh endpoint for refreshing access token using refresh token
  async refresh(
    @Body() refreshTokenDto: RefreshTokenDto,
  ) {
    return this.authService.refresh(refreshTokenDto);
  }

  @Post('logout') //logout endpoint for invalidating refresh token and logging out user
  async logout(
    @Body() refreshTokenDto: RefreshTokenDto,
  ) {
    return this.authService.logout(refreshTokenDto);
  }

  @Get('protected-test')
  @UseGuards(AccessTokenGuard)
  protectedTest(@Req() req: Request & { user: any }) {
    return {
      message: 'Access token verified',
      user: req.user,
    };
  }

}

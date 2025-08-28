import { Controller, UseFilters } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login-dto';
import { RegisterDto } from './dto/register-dto';
import { RefreshTokenDto, LogoutDto } from './dto/refresh-token.dto';
import { AuthResponse, RefreshTokenResponse, LogoutResponse } from './dto/auth-response.dto';

@Controller()
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @MessagePattern('auth.register')
  async register(@Payload() registerDto: RegisterDto): Promise<AuthResponse> {
    return this.authService.register(registerDto);
  }

  @MessagePattern('auth.login')
  async login(@Payload() loginDto: LoginDto): Promise<AuthResponse> {
    return this.authService.login(loginDto);
  }

  @MessagePattern('auth.refresh-token')
  async refreshToken(@Payload() refreshTokenDto: RefreshTokenDto): Promise<RefreshTokenResponse> {
    return this.authService.refreshToken(refreshTokenDto);
  }

  @MessagePattern('auth.logout')
  async logout(@Payload() logoutDto: LogoutDto): Promise<LogoutResponse> {
    return this.authService.logout(logoutDto);
  }

  @MessagePattern('auth.validate-user')
  async validateUser(@Payload() payload: { userId: string }) {
    return this.authService.validateUser(payload.userId);
  }
}

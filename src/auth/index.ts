// Module
export { AuthModule } from './auth.module';

// Services
export { AuthService } from './auth.service';

// Controllers
export { AuthController } from './auth.controller';

// DTOs
export { LoginDto } from './dto/login-dto';
export { RegisterDto } from './dto/register-dto';
export { RefreshTokenDto, LogoutDto } from './dto/refresh-token.dto';
export {
  AuthResponse,
  UserResponse,
  RefreshTokenResponse,
  LogoutResponse,
} from './dto/auth-response.dto';

// Entities
export { User } from './entities/user.entity';

// Guards
export { JwtAuthGuard } from './guards/jwt-auth.guard';

// Strategies
export { JwtStrategy } from './strategies/jwt-strategy';
export type { JwtPayload } from './strategies/jwt-strategy';

// Decorators
export { Public } from './decorators/public.decorator';
export { CurrentUser } from './decorators/current-user.decorator';
export type { CurrentUserData } from './decorators/current-user.decorator';

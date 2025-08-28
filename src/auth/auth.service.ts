import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './entities/user.entity';
import { LoginDto } from './dto/login-dto';
import { RegisterDto } from './dto/register-dto';
import { RefreshTokenDto, LogoutDto } from './dto/refresh-token.dto';
import {
  AuthResponse,
  UserResponse,
  RefreshTokenResponse,
  LogoutResponse,
} from './dto/auth-response.dto';
import * as bcrypt from 'bcrypt';
import { JwtService } from '@nestjs/jwt';

@Injectable()
export class AuthService {
  private readonly SALT_ROUNDS = 12;
  private readonly ACCESS_TOKEN_EXPIRY = '15m';
  private readonly REFRESH_TOKEN_EXPIRY = '7d';

  constructor(
    @InjectRepository(User) private readonly userRepository: Repository<User>,
    private readonly jwtService: JwtService,
  ) {}

  async register(registerDto: RegisterDto): Promise<AuthResponse> {
    const { email, phone, password } = registerDto;

    // Verificar si el usuario ya existe
    const existingUser = await this.userRepository.findOne({
      where: [{ email }, { phone }],
    });

    if (existingUser) {
      if (existingUser.email === email) {
        throw new ConflictException('El email ya está registrado');
      }
      if (existingUser.phone === phone) {
        throw new ConflictException('El teléfono ya está registrado');
      }
    }

    // Hash de la contraseña
    const hashedPassword = await bcrypt.hash(password, this.SALT_ROUNDS);

    // Crear usuario
    const user = this.userRepository.create({
      email,
      phone,
      password: hashedPassword,
    });

    const savedUser = await this.userRepository.save(user);

    // Generar tokens
    const tokens = await this.generateTokens(savedUser);

    // Guardar refresh token
    await this.updateRefreshToken(savedUser.id, tokens.refresh_token);

    return {
      ...tokens,
      user: this.mapToUserResponse(savedUser),
    };
  }

  async login(loginDto: LoginDto): Promise<AuthResponse> {
    const { email, phone, password } = loginDto;

    if (!email && !phone) {
      throw new BadRequestException('Email o teléfono es requerido');
    }

    const user = await this.userRepository.findOne({
      where: [{ email }, { phone }],
      select: ['id', 'email', 'phone', 'password', 'isActive', 'createdAt'],
    });

    if (!user) {
      throw new UnauthorizedException('Credenciales incorrectas');
    }

    if (!user.isActive) {
      throw new ForbiddenException('Cuenta desactivada');
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
      throw new UnauthorizedException('Credenciales incorrectas');
    }

    // Generar tokens
    const tokens = await this.generateTokens(user);

    // Guardar refresh token
    await this.updateRefreshToken(user.id, tokens.refresh_token);

    return {
      ...tokens,
      user: this.mapToUserResponse(user),
    };
  }

  async refreshToken(refreshTokenDto: RefreshTokenDto): Promise<RefreshTokenResponse> {
    const { refresh_token } = refreshTokenDto;

    try {
      const payload = this.jwtService.verify(refresh_token);

      const user = await this.userRepository.findOne({
        where: { id: payload.sub, refreshToken: refresh_token, isActive: true },
      });

      if (!user) {
        throw new UnauthorizedException('Refresh token inválido');
      }

      // Generar nuevo access token
      const accessToken = this.jwtService.sign(
        {
          sub: user.id,
          email: user.email,
          phone: user.phone,
          type: 'access',
        },
        { expiresIn: this.ACCESS_TOKEN_EXPIRY },
      );

      const expiresIn = this.getTokenExpiryTime(this.ACCESS_TOKEN_EXPIRY);

      return {
        access_token: accessToken,
        expires_in: expiresIn,
        token_type: 'Bearer',
      };
    } catch (error) {
      throw new UnauthorizedException('Refresh token inválido o expirado');
    }
  }

  async logout(logoutDto: LogoutDto): Promise<LogoutResponse> {
    const { refresh_token } = logoutDto;

    try {
      const payload = this.jwtService.verify(refresh_token);

      await this.userRepository.update(
        { id: payload.sub, refreshToken: refresh_token },
        { refreshToken: undefined },
      );

      return {
        message: 'Sesión cerrada exitosamente',
        success: true,
      };
    } catch (error) {
      throw new UnauthorizedException('Token inválido');
    }
  }

  async validateUser(userId: string): Promise<User | null> {
    return await this.userRepository.findOne({
      where: { id: userId, isActive: true },
    });
  }

  private async generateTokens(user: User): Promise<Omit<AuthResponse, 'user'>> {
    const payload = {
      sub: user.id,
      email: user.email,
      phone: user.phone,
      type: 'access',
    };

    const refreshPayload = {
      sub: user.id,
      type: 'refresh',
    };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload, { expiresIn: this.ACCESS_TOKEN_EXPIRY }),
      this.jwtService.signAsync(refreshPayload, { expiresIn: this.REFRESH_TOKEN_EXPIRY }),
    ]);

    const expiresIn = this.getTokenExpiryTime(this.ACCESS_TOKEN_EXPIRY);

    return {
      access_token: accessToken,
      refresh_token: refreshToken,
      expires_in: expiresIn,
      token_type: 'Bearer',
    };
  }

  private async updateRefreshToken(userId: string, refreshToken: string): Promise<void> {
    const hashedRefreshToken = await bcrypt.hash(refreshToken, this.SALT_ROUNDS);
    await this.userRepository.update(userId, { refreshToken: hashedRefreshToken });
  }

  private mapToUserResponse(user: User): UserResponse {
    return {
      id: user.id,
      email: user.email,
      phone: user.phone,
      isActive: user.isActive,
      createdAt: user.createdAt,
    };
  }

  private getTokenExpiryTime(expiry: string): number {
    const unit = expiry.slice(-1);
    const value = parseInt(expiry.slice(0, -1));

    switch (unit) {
      case 's':
        return value;
      case 'm':
        return value * 60;
      case 'h':
        return value * 60 * 60;
      case 'd':
        return value * 24 * 60 * 60;
      default:
        return 900; // 15 minutes default
    }
  }
}

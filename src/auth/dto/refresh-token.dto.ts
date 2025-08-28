import { IsNotEmpty, IsString } from 'class-validator';

export class RefreshTokenDto {
  @IsString()
  @IsNotEmpty()
  refresh_token: string;
}

export class LogoutDto {
  @IsString()
  @IsNotEmpty()
  refresh_token: string;
}

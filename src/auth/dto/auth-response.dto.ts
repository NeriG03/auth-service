export class AuthResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  token_type: string = 'Bearer';
  user: UserResponse;
}

export class UserResponse {
  id: string;
  email: string;
  phone: string;
  isActive: boolean;
  createdAt: Date;
}

export class RefreshTokenResponse {
  access_token: string;
  expires_in: number;
  token_type: string = 'Bearer';
}

export class LogoutResponse {
  message: string;
  success: boolean;
}

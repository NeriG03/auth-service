# Módulo de Autenticación

Este módulo proporciona un sistema completo de autenticación JWT para microservicios NestJS con soporte para registro, login, refresh tokens y logout.

## Características

✅ **Registro y Login** con email o teléfono  
✅ **JWT Tokens** con access y refresh tokens  
✅ **Validaciones robustas** con class-validator  
✅ **Seguridad avanzada** con bcrypt y validación de tokens  
✅ **TypeORM** para persistencia de datos  
✅ **Microservicios** con @MessagePattern  
✅ **Guards y Decoradores** para protección de rutas  
✅ **Manejo de errores** profesional

## Instalación

```bash
npm install @nestjs/jwt @nestjs/passport passport passport-jwt bcrypt class-validator class-transformer
npm install -D @types/bcrypt @types/passport-jwt
```

## Configuración

### Variables de Entorno

```env
JWT_SECRET=tu-secreto-jwt-super-seguro
JWT_EXPIRES_IN=15m
```

### Importar el Módulo

```typescript
import { AuthModule } from './auth/auth.module';

@Module({
  imports: [AuthModule],
})
export class AppModule {}
```

## Uso en Microservicios

### Endpoints Disponibles

| Patrón               | Descripción             | DTO                  |
| -------------------- | ----------------------- | -------------------- |
| `auth.register`      | Registrar nuevo usuario | `RegisterDto`        |
| `auth.login`         | Iniciar sesión          | `LoginDto`           |
| `auth.refresh-token` | Renovar access token    | `RefreshTokenDto`    |
| `auth.logout`        | Cerrar sesión           | `LogoutDto`          |
| `auth.validate-user` | Validar usuario por ID  | `{ userId: string }` |

### Ejemplo de Cliente

```typescript
// Registro
const registerResponse = await client
  .send('auth.register', {
    email: 'usuario@example.com',
    phone: '+521234567890',
    password: 'MiContraseña123!',
  })
  .toPromise();

// Login
const loginResponse = await client
  .send('auth.login', {
    email: 'usuario@example.com', // O phone: '+521234567890'
    password: 'MiContraseña123!',
  })
  .toPromise();

// Refresh Token
const refreshResponse = await client
  .send('auth.refresh-token', {
    refresh_token: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  })
  .toPromise();

// Logout
await client
  .send('auth.logout', {
    refresh_token: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  })
  .toPromise();
```

## Protección de Rutas

### Guard JWT

```typescript
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard';

@Controller('protected')
@UseGuards(JwtAuthGuard)
export class ProtectedController {
  @Get('profile')
  getProfile(@CurrentUser() user: CurrentUserData) {
    return user;
  }
}
```

### Rutas Públicas

```typescript
import { Public } from './auth/decorators/public.decorator';

@Controller('public')
export class PublicController {
  @Get('health')
  @Public()
  health() {
    return { status: 'OK' };
  }
}
```

## DTOs y Validaciones

### RegisterDto

```typescript
{
  phone: string; // Teléfono MX válido
  email: string; // Email válido
  password: string; // Mín 8 chars, mayús, minús, número, especial
}
```

### LoginDto

```typescript
{
  email?: string;    // Email O teléfono requerido
  phone?: string;    // Teléfono O email requerido
  password: string;  // Mínimo 6 caracteres
}
```

### Respuestas

```typescript
// AuthResponse (register/login)
{
  access_token: string;
  refresh_token: string;
  expires_in: number;
  token_type: 'Bearer';
  user: {
    id: string;
    email: string;
    phone: string;
    isActive: boolean;
    createdAt: Date;
  }
}

// RefreshTokenResponse
{
  access_token: string;
  expires_in: number;
  token_type: 'Bearer';
}
```

## Seguridad

- **Contraseñas hasheadas** con bcrypt (12 rounds)
- **Refresh tokens hasheados** en base de datos
- **Tokens tipados** (access/refresh) para prevenir abuso
- **Validación de usuario activo** en cada request
- **Invalidación de tokens** en logout
- **UUIDs** como identificadores de usuario
- **Validaciones robustas** en todos los DTOs

## Base de Datos

### Entidad User

```sql
CREATE TABLE users (
  id UUID PRIMARY KEY,
  phone VARCHAR(15) UNIQUE,
  email VARCHAR(255) UNIQUE,
  password VARCHAR(255),
  refreshToken TEXT,
  isActive BOOLEAN DEFAULT true,
  createdAt TIMESTAMP,
  updatedAt TIMESTAMP
);
```

## Mejores Prácticas

1. **Rotación de secrets**: Cambia `JWT_SECRET` regularmente
2. **HTTPS obligatorio**: Nunca usar HTTP en producción
3. **Rate limiting**: Implementa límites en endpoints auth
4. **Logging**: Registra intentos de login fallidos
5. **Monitoreo**: Supervisa tokens expirados y renovaciones
6. **Backup**: Respalda refresh tokens para recuperación

## Troubleshooting

### Error: "Token inválido"

- Verifica que el token no haya expirado
- Confirma que `JWT_SECRET` sea el mismo
- Asegúrate de enviar el token en el header: `Authorization: Bearer <token>`

### Error: "Usuario no encontrado"

- El usuario puede estar desactivado (`isActive: false`)
- Verifica que el ID en el token sea válido

### Error: "Credenciales incorrectas"

- Contraseña incorrecta
- Usuario no existe
- Email/teléfono mal formateado

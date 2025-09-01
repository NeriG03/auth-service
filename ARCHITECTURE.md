# Arquitectura de Autenticación: Cliente → API REST → Auth Microservice

## 🏗️ Capas de Responsabilidad

### 1. **Cliente (Frontend)**

- Almacena **solo el access_token** en memoria (variable/state)
- Envía access_token en header `Authorization: Bearer <token>`
- NO maneja refresh_tokens directamente
- Recibe cookies automáticamente del navegador

### 2. **API REST (Gateway/BFF)**

- Maneja **cookies seguras** con refresh_tokens
- Comunicación con Auth Microservice vía TCP/Redis
- Middleware de autenticación
- Renovación automática de tokens
- Proxy de requests protegidos

### 3. **Auth Microservice**

- Lógica pura de autenticación
- Generación y validación de tokens
- Gestión de usuarios en base de datos
- NO maneja HTTP cookies directamente

---

## 🔄 Casos de Uso Detallados

### 📝 **1. REGISTRO**

```
Cliente → API REST → Auth Microservice
1. Cliente: Envía datos de registro
2. API REST: Valida y reenvía al microservicio
3. Auth MS: Crea usuario, genera tokens
4. API REST: Guarda refresh_token en cookie segura
5. Cliente: Recibe access_token + cookie automática
```

### 🚪 **2. LOGIN**

```
Cliente → API REST → Auth Microservice
1. Cliente: Envía credenciales
2. API REST: Reenvía al microservicio
3. Auth MS: Valida, genera tokens
4. API REST: Cookie + access_token al cliente
5. Cliente: Almacena access_token en memoria
```

### 🔄 **3. RENOVAR TOKEN (Transparente)**

```
Cliente → API REST → Auth Microservice
1. Cliente: Hace request con access_token expirado
2. API REST: Detecta expiración, extrae refresh de cookie
3. Auth MS: Valida refresh, genera nuevo access
4. API REST: Retorna nuevo access_token
5. Cliente: Recibe token renovado automáticamente
```

### 🚪 **4. LOGOUT**

```
Cliente → API REST → Auth Microservice
1. Cliente: Solicita logout
2. API REST: Extrae refresh_token de cookie
3. Auth MS: Invalida refresh_token en BD
4. API REST: Limpia cookie + confirma logout
5. Cliente: Limpia access_token de memoria
```

### 🛡️ **5. REQUESTS PROTEGIDOS**

```
Cliente → API REST → Auth Microservice
1. Cliente: Envía request + access_token
2. API REST: Valida token con microservicio
3. Auth MS: Confirma validez + datos usuario
4. API REST: Procesa request + responde
5. Cliente: Recibe respuesta autorizada
```

---

## 🍪 Configuración de Cookies Seguras

### En tu API REST:

```typescript
// Configuración de cookie para refresh_token
const cookieOptions = {
  httpOnly: true, // No accesible desde JavaScript
  secure: true, // Solo HTTPS en producción
  sameSite: 'strict', // Protección CSRF
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 días
  path: '/', // Disponible en toda la app
};

// Al hacer login/register
response.cookie('refresh_token', refreshToken, cookieOptions);

// Al hacer logout
response.clearCookie('refresh_token');
```

---

## 🔐 Ventajas de esta Arquitectura

### ✅ **Seguridad**

- Refresh tokens en cookies `httpOnly` (no accesibles por XSS)
- Access tokens en memoria (se pierden al recargar página)
- Separación de responsabilidades clara

### ✅ **Escalabilidad**

- Microservicio auth reutilizable por múltiples APIs
- Cache de validaciones en API REST
- Balanceador de carga independiente

### ✅ **Experiencia de Usuario**

- Renovación transparente de tokens
- Logout automático en pestañas múltiples
- Sesión persistente (refresh en cookie)

---

## 🚨 Consideraciones de Seguridad

### **Variables de Entorno (API REST)**

```env
# JWT para validación local (mismo secret que auth microservice)
JWT_SECRET=mismo-secret-que-auth-microservice

# Configuración de cookies
COOKIE_DOMAIN=tudominio.com
COOKIE_SECURE=true

# Microservicio auth
AUTH_SERVICE_HOST=localhost
AUTH_SERVICE_PORT=3001
```

### **Headers de Seguridad**

```typescript
// En tu API REST
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'"],
      },
    },
  }),
);
```

---

## 🛠️ Implementación en API REST

### **Middleware de Autenticación**

```typescript
async function authMiddleware(req, res, next) {
  const accessToken = req.headers.authorization?.replace('Bearer ', '');

  if (!accessToken) {
    return res.status(401).json({ error: 'Token requerido' });
  }

  try {
    // Verificar token localmente (más rápido)
    const payload = jwt.verify(accessToken, JWT_SECRET);

    // Opcional: Validar con microservicio para datos frescos
    const user = await authClient
      .send('auth.validate-user', {
        userId: payload.sub,
      })
      .toPromise();

    req.user = user;
    next();
  } catch (error) {
    // Token expirado: intentar renovar
    const refreshToken = req.cookies.refresh_token;

    if (refreshToken) {
      try {
        const newTokens = await authClient
          .send('auth.refresh-token', {
            refresh_token: refreshToken,
          })
          .toPromise();

        // Retornar nuevo token al cliente
        res.setHeader('X-New-Token', newTokens.access_token);

        // Continuar con el request
        const newPayload = jwt.verify(newTokens.access_token, JWT_SECRET);
        req.user = { id: newPayload.sub };
        next();
      } catch (refreshError) {
        res.clearCookie('refresh_token');
        return res.status(401).json({ error: 'Sesión expirada' });
      }
    } else {
      return res.status(401).json({ error: 'Token inválido' });
    }
  }
}
```

### **Controller de Autenticación**

```typescript
@Controller('auth')
export class AuthController {
  constructor(private authClient: ClientProxy) {}

  @Post('register')
  async register(@Body() registerDto: RegisterDto, @Res() res: Response) {
    const result = await this.authClient.send('auth.register', registerDto).toPromise();

    // Guardar refresh token en cookie
    res.cookie('refresh_token', result.refresh_token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 días
    });

    // Retornar solo access token y usuario
    res.json({
      access_token: result.access_token,
      user: result.user,
      expires_in: result.expires_in,
    });
  }

  @Post('login')
  async login(@Body() loginDto: LoginDto, @Res() res: Response) {
    const result = await this.authClient.send('auth.login', loginDto).toPromise();

    res.cookie('refresh_token', result.refresh_token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    res.json({
      access_token: result.access_token,
      user: result.user,
      expires_in: result.expires_in,
    });
  }

  @Post('logout')
  async logout(@Req() req: Request, @Res() res: Response) {
    const refreshToken = req.cookies.refresh_token;

    if (refreshToken) {
      await this.authClient.send('auth.logout', { refresh_token: refreshToken }).toPromise();
    }

    res.clearCookie('refresh_token');
    res.json({ success: true, message: 'Logout exitoso' });
  }

  @Post('refresh')
  async refresh(@Req() req: Request, @Res() res: Response) {
    const refreshToken = req.cookies.refresh_token;

    if (!refreshToken) {
      return res.status(401).json({ error: 'Refresh token no encontrado' });
    }

    try {
      const result = await this.authClient
        .send('auth.refresh-token', {
          refresh_token: refreshToken,
        })
        .toPromise();

      res.json({
        access_token: result.access_token,
        expires_in: result.expires_in,
      });
    } catch (error) {
      res.clearCookie('refresh_token');
      res.status(401).json({ error: 'Refresh token inválido' });
    }
  }
}
```

---

## 📱 Implementación en Cliente (Frontend)

### **Store/Context de Autenticación**

```typescript
class AuthStore {
  private accessToken: string | null = null;

  async login(credentials: LoginDto) {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(credentials),
      credentials: 'include', // Incluir cookies automáticamente
    });

    const data = await response.json();
    this.accessToken = data.access_token;
    return data;
  }

  async makeAuthenticatedRequest(url: string, options = {}) {
    let response = await fetch(url, {
      ...options,
      headers: {
        ...options.headers,
        Authorization: `Bearer ${this.accessToken}`,
      },
      credentials: 'include',
    });

    // Si token expirado, renovar automáticamente
    if (response.status === 401) {
      const newToken = response.headers.get('X-New-Token');
      if (newToken) {
        this.accessToken = newToken;
        // Repetir request con nuevo token
        response = await fetch(url, {
          ...options,
          headers: {
            ...options.headers,
            Authorization: `Bearer ${this.accessToken}`,
          },
          credentials: 'include',
        });
      } else {
        // Redirect a login
        this.logout();
      }
    }

    return response;
  }

  logout() {
    this.accessToken = null;
    fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'include',
    });
    // Redirect a login page
  }
}
```

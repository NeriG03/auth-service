import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsPhoneNumber,
  IsString,
  MinLength,
  ValidateIf,
} from 'class-validator';

export class LoginDto {
  @IsOptional()
  @IsEmail({}, { message: 'El email debe tener un formato válido' })
  @ValidateIf(o => !o.phone || o.email)
  email?: string;

  @IsOptional()
  @IsPhoneNumber('MX', { message: 'El teléfono debe ser un número válido de México' })
  @ValidateIf(o => !o.email || o.phone)
  phone?: string;

  @IsString({ message: 'La contraseña debe ser una cadena de texto' })
  @IsNotEmpty({ message: 'La contraseña es requerida' })
  @MinLength(6, { message: 'La contraseña debe tener al menos 6 caracteres' })
  password: string;
}

import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

function trimString(value: unknown): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

function emptyStringToNull(value: unknown): unknown {
  return value === '' ? null : value;
}

function parseProductNumber(value: unknown): number {
  if (typeof value === 'number') return value;
  if (typeof value === 'string' && value.trim()) return Number(value);
  return Number.NaN;
}

function parseBoolean(value: unknown): unknown {
  if (value === true || value === 'true') return true;
  if (value === false || value === 'false') return false;
  return value;
}

export class CreateProductDto {
  @IsUUID()
  categoryId!: string;

  @Transform(({ value }) => trimString(value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name!: string;

  @Transform(({ value }) => emptyStringToNull(value))
  @IsOptional()
  @IsString()
  description?: string | null;

  @Transform(({ value }) => parseProductNumber(value))
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(9_999_999_999.99)
  price!: number;

  @Transform(({ value }) => parseProductNumber(value))
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(9_999_999_999.99)
  costPrice!: number;

  @Transform(({ value }) => parseProductNumber(value))
  @IsInt()
  @Min(0)
  stockQuantity!: number;

  @Transform(({ value }) => parseBoolean(value))
  @IsBoolean()
  isActive!: boolean;
}

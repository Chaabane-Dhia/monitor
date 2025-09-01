import { IsString, IsOptional, IsNumber, IsArray } from 'class-validator';

export class FactoryDto {
  @IsString()
  @IsOptional()
  id?: string;

  @IsString()
  name: string;

  @IsString()
  @IsOptional()
  greenEnergySensorId?: string | null;

  @IsArray()
  @IsOptional()
  machines?: string[];

  @IsNumber()
  @IsOptional()
  latitude?: number | null;

  @IsNumber()
  @IsOptional()
  longitude?: number | null;

  @IsString()
  @IsOptional()
  description?: string | null;

  @IsString()
  @IsOptional()
  imageUrl?: string | null;

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  vehicleIds?: string[] | null;
}
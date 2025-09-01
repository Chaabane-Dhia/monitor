// src/infrastructure/web/dto/vehicle.dto.ts
import { IsString, IsNumber, IsOptional, IsArray, IsUUID } from 'class-validator';
import { MileageRecordDto } from './mileage-record.dto';

export class VehicleDto {
  @IsOptional()
  @IsString()
  @IsUUID()
  id?: string;

  @IsString()
  name: string;

  @IsString()
  number: string;

  @IsNumber()
  gasConsumptionPerKm: number;

  @IsString()
  @IsOptional()
  factoryId?: string;

  @IsOptional()
  @IsArray()
  mileageList?: MileageRecordDto[];
}
// src/infrastructure/web/dto/mileage-record.dto.ts
import { IsNumber, IsDateString, IsString, IsOptional } from 'class-validator';

export class MileageRecordDto {
  @IsOptional()
  @IsNumber()
  id?: number;

  @IsNumber()
  distance: number;

  @IsDateString()
  date: string;

  @IsString()
  operator: string;
}
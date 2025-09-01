// src/application/ports/IMileageRecordRepository.ts
import { MileageRecord } from '../../domain/entities';

export interface IMileageRecordRepository {
  findAllByVehicleId(vehicleId: string): Promise<MileageRecord[]>;
  save(mileageRecord: MileageRecord): Promise<MileageRecord>;
}
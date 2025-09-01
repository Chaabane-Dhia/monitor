// src/infrastructure/repositories/PgMileageRecordRepository.ts
import { Injectable } from '@nestjs/common';
import { IMileageRecordRepository } from '../../application/ports/IMileageRecordRepository';
import { MileageRecord } from '../../domain/entities';
import { MileageRecordModel, MileageRecordCreationAttributes } from '../../database/models/MileageRecordModel';

@Injectable()
export class PgMileageRecordRepository implements IMileageRecordRepository {
  
  private mapMileageRecordModelToEntity(model: MileageRecordModel): MileageRecord {
    return {
      id: model.id,
      distance: model.distance,
      date: model.date,
      operator: model.operator,
      vehicleId: model.vehicleId,
    };
  }
  
  async findAllByVehicleId(vehicleId: string): Promise<MileageRecord[]> {
    const records = await MileageRecordModel.findAll({
      where: { vehicleId },
      order: [['date', 'DESC']],
    });
    return records.map(this.mapMileageRecordModelToEntity);
  }

  async save(mileageRecord: MileageRecord): Promise<MileageRecord> {
    const recordDataForUpsert: MileageRecordCreationAttributes = {
      // Corrected: Omit 'id' for the creation type
      distance: mileageRecord.distance,
      date: mileageRecord.date,
      operator: mileageRecord.operator,
      vehicleId: mileageRecord.vehicleId,
    };

    // If a mileageRecord has an id, we'll try to find it and update it.
    // Otherwise, we'll create a new one.
    const [dbRecord] = await MileageRecordModel.upsert(
      recordDataForUpsert,
      {
        returning: true,
        conflictFields: ['id'],
      },
    );

    return this.mapMileageRecordModelToEntity(dbRecord);
  }
}
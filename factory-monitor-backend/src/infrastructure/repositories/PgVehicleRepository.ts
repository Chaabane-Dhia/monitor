// src/infrastructure/repositories/PgVehicleRepository.ts
import { Injectable } from '@nestjs/common';
import { IVehicleRepository } from '../../application/ports/IVehicleRepository';
import { Vehicle } from '../../domain/entities';
import { VehicleModel, VehicleCreationAttributes } from '../../database/models/VehicleModel';
import { MileageRecordModel } from '../../database/models/MileageRecordModel';
import { v4 as uuidv4 } from 'uuid'; // Import UUID library

@Injectable()
export class PgVehicleRepository implements IVehicleRepository {

  private async mapVehicleModelToEntity(model: VehicleModel): Promise<Vehicle> {
    const mileageRecords = await MileageRecordModel.findAll({
      where: { vehicleId: model.id },
      order: [['date', 'DESC']],
    });

    return {
      id: model.id,
      name: model.name,
      number: model.number,
      gasConsumptionPerKm: model.gasConsumptionPerKm,
      factoryId: model.factoryId,
      mileageList: mileageRecords.map(record => ({
        id: record.id,
        distance: record.distance,
        date: record.date,
        operator: record.operator,
        vehicleId: record.vehicleId,
      })),
    };
  }

  async findById(id: string): Promise<Vehicle | null> {
    const vehicleModel = await VehicleModel.findByPk(id);
    return vehicleModel ? await this.mapVehicleModelToEntity(vehicleModel) : null;
  }

  async findAllByFactoryId(factoryId: string): Promise<Vehicle[]> {
    const vehicleModels = await VehicleModel.findAll({
      where: { factoryId },
    });

    const vehicles: Vehicle[] = [];
    for (const model of vehicleModels) {
      vehicles.push(await this.mapVehicleModelToEntity(model));
    }
    return vehicles;
  }

  async save(vehicle: Vehicle): Promise<Vehicle> {
    const vehicleDataForUpsert: VehicleCreationAttributes = {
      id: vehicle.id || uuidv4(), // Generate a unique ID if it doesn't exist
      name: vehicle.name,
      number: vehicle.number,
      gasConsumptionPerKm: vehicle.gasConsumptionPerKm,
      factoryId: vehicle.factoryId,
    };

    const [dbVehicle] = await VehicleModel.upsert(
      vehicleDataForUpsert,
      {
        returning: true,
        conflictFields: ['id'],
      }
    );

    return this.mapVehicleModelToEntity(dbVehicle);
  }
}
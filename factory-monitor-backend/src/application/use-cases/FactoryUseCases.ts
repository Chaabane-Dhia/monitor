// src/application/use-cases/FactoryUseCases.ts
import { Injectable, Inject, NotFoundException } from '@nestjs/common';
import { IFactoryRepository } from '../ports/IFactoryRepository';
import { IVehicleRepository } from '../ports/IVehicleRepository';
import { IMileageRecordRepository } from '../ports/IMileageRecordRepository';
import { FACTORY_REPOSITORY_TOKEN, VEHICLE_REPOSITORY_TOKEN, MILEAGE_RECORD_REPOSITORY_TOKEN } from '../ports/injection.tokens';
import { Factory, Vehicle, MileageRecord } from '../../domain/entities';

@Injectable()
export class FactoryUseCases {
  constructor(
    @Inject(FACTORY_REPOSITORY_TOKEN) private factoryRepo: IFactoryRepository,
    @Inject(VEHICLE_REPOSITORY_TOKEN) private vehicleRepo: IVehicleRepository,
    @Inject(MILEAGE_RECORD_REPOSITORY_TOKEN) private mileageRecordRepo: IMileageRecordRepository,
  ) {}

  async getAllFactories(): Promise<Factory[]> {
    return this.factoryRepo.findAll();
  }

  async getFactoryById(id: string): Promise<Factory | null> {
    return this.factoryRepo.findById(id);
  }

  async saveFactory(factory: Factory): Promise<Factory> {
    return this.factoryRepo.save(factory);
  }

  async findVehiclesByFactoryId(factoryId: string): Promise<Vehicle[]> {
    return this.vehicleRepo.findAllByFactoryId(factoryId);
  }
  
  async saveVehicle(vehicle: Vehicle): Promise<Vehicle> {
    // The use case just calls the repository to save the vehicle.
    // The repository handles ID generation.
    return this.vehicleRepo.save(vehicle);
  }

  async saveMileageRecord(record: MileageRecord): Promise<MileageRecord> {
    // The use case just calls the repository to save the mileage record.
    return this.mileageRecordRepo.save(record);
  }

  async findMileageRecordsByVehicleId(vehicleId: string): Promise<MileageRecord[]> {
    return this.mileageRecordRepo.findAllByVehicleId(vehicleId);
  }
}
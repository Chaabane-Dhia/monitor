// src/application/ports/IVehicleRepository.ts
import { Vehicle } from '../../domain/entities';

export interface IVehicleRepository {
  findById(id: string): Promise<Vehicle | null>;
  findAllByFactoryId(factoryId: string): Promise<Vehicle[]>;
  save(vehicle: Vehicle): Promise<Vehicle>;
}
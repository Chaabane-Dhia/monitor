import { Injectable } from '@nestjs/common';
import { IFactoryRepository } from '../../application/ports/IFactoryRepository';
import { Factory } from '../../domain/entities';
import { FactoryModel, FactoryCreationAttributes } from '../../database/models/FactoryModel';
import { MachineModel } from '../../database/models/MachineModel'; // Import MachineModel to query for associated machine IDs
import { VehicleModel } from '../../database/models/VehicleModel'; // NEW: Import VehicleModel

@Injectable()
export class PgFactoryRepository implements IFactoryRepository {

  /**
   * Maps a Sequelize FactoryModel instance to a domain Factory entity, including associated machine and vehicle IDs.
   * @param model The Sequelize FactoryModel instance.
   * @returns A Promise resolving to the domain Factory entity.
   */
  private async mapFactoryModelToEntity(model: FactoryModel): Promise<Factory> {
    // Fetch associated machines to get their IDs.
    const machines = await MachineModel.findAll({
      where: { factoryId: model.id },
      attributes: ['id'],
    });
    const machineIds = machines.map(m => m.id);

    // NEW: Fetch associated vehicles to get their IDs.
    const vehicles = await VehicleModel.findAll({
      where: { factoryId: model.id },
      attributes: ['id'],
    });
    const vehicleIds = vehicles.map(v => v.id);

    return {
      id: model.id,
      name: model.name,
      greenEnergySensorId: model.greenEnergySensorId || null,
      machines: machineIds,
      vehicleIds: vehicleIds,
      latitude: model.latitude || null,
      longitude: model.longitude || null,
      description: model.description || null,
      imageUrl: model.imageUrl || null,
    };
  }

  /**
   * Retrieves all factory entities, including their associated machine and vehicle IDs.
   * @returns A promise that resolves to an array of Factory entities.
   */
  async findAll(): Promise<Factory[]> {
    const factoryModels = await FactoryModel.findAll();

    const factories: Factory[] = [];
    for (const model of factoryModels) {
      factories.push(await this.mapFactoryModelToEntity(model));
    }
    return factories;
  }

  /**
   * Retrieves a single factory entity by its ID.
   * @param id The unique identifier of the factory.
   * @returns A promise that resolves to the Factory entity or null if not found.
   */
  async findById(id: string): Promise<Factory | null> {
    const factoryModel = await FactoryModel.findByPk(id);
    return factoryModel ? await this.mapFactoryModelToEntity(factoryModel) : null;
  }

  /**
   * Saves a factory entity (either creates a new one or updates an existing one).
   * @param factory The factory entity to save.
   * @returns A promise that resolves to the saved Factory entity.
   */
  async save(factory: Factory): Promise<Factory> {
    const factoryDataForUpsert: FactoryCreationAttributes = {
      id: factory.id,
      name: factory.name,
      greenEnergySensorId: factory.greenEnergySensorId,
      latitude: factory.latitude,
      longitude: factory.longitude,
      description: factory.description,
      imageUrl: factory.imageUrl,
      // We no longer rely on vehicleIds from the domain entity for the upsert,
      // as the association is now handled at the model level (via VehicleModel.factoryId).
    };

    const [dbFactory] = await FactoryModel.upsert(
      factoryDataForUpsert,
      {
        returning: true,
        conflictFields: ['id'],
      },
    );

    return await this.mapFactoryModelToEntity(dbFactory);
  }
}
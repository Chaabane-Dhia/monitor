import { Injectable } from '@nestjs/common';
import { IFactoryRepository } from '../../application/ports/IFactoryRepository';
import { Factory } from '../../domain/entities';
import { FactoryModel, FactoryCreationAttributes } from '../../database/models/FactoryModel';
import { MachineModel } from '../../database/models/MachineModel'; // Import MachineModel to query for associated machine IDs

@Injectable()
export class PgFactoryRepository implements IFactoryRepository {

  /**
   * Maps a Sequelize FactoryModel instance to a domain Factory entity.
   * This method now also fetches and includes the IDs of machines belonging to this factory.
   * @param model The Sequelize FactoryModel instance.
   * @returns A Promise resolving to the domain Factory entity.
   */
  private async mapFactoryModelToEntity(model: FactoryModel): Promise<Factory> {
    // Fetch associated machines to get their IDs.
    // We only need the 'id' attribute to populate the 'machines' array in the Factory entity.
    const machines = await MachineModel.findAll({
      where: { factoryId: model.id },
      attributes: ['id'], // Select only the 'id' column
    });
    const machineIds = machines.map(m => m.id); // Extract just the IDs

    return {
      id: model.id,
      name: model.name,
      greenEnergySensorId: model.greenEnergySensorId || null, // Ensure null if undefined
      machines: machineIds, // Populate the array with machine IDs
    };
  }

  /**
   * Retrieves all factory entities from the database.
   * @returns A promise that resolves to an array of Factory entities.
   */
  async findAll(): Promise<Factory[]> {
    const factoryModels = await FactoryModel.findAll();
    const factories: Factory[] = [];
    // Map each model to an entity, awaiting the async mapping function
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
    };

    // upsert will insert if not exists, or update if exists based on primary key 'id'
    const [dbFactory] = await FactoryModel.upsert(
      factoryDataForUpsert,
      {
        returning: true, // Return the updated/created instance
        conflictFields: ['id'] // Specify the field(s) to check for conflict (primary key)
      }
    );
    return await this.mapFactoryModelToEntity(dbFactory);
  }
}

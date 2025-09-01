import { Injectable } from '@nestjs/common';
import { IMachineRepository } from '../../application/ports/IMachineRepository';
import { Machine } from '../../domain/entities';
import { MachineModel, MachineCreationAttributes } from '../../database/models/MachineModel';
import { SensorModel } from '../../database/models/SensorModel'; // Import SensorModel to query for associated sensor IDs

@Injectable()
export class PgMachineRepository implements IMachineRepository {

  /**
   * Maps a Sequelize MachineModel instance to a domain Machine entity.
   * This method now also fetches and includes the IDs of sensors belonging to this machine.
   * @param model The Sequelize MachineModel instance.
   * @returns A Promise resolving to the domain Machine entity.
   */
  private async mapMachineModelToEntity(model: MachineModel): Promise<Machine> {
    // Fetch associated sensors to get their IDs.
    // We only need the 'id' attribute to populate the 'sensors' array in the Machine entity.
    const sensors = await SensorModel.findAll({
      where: { machineId: model.id },
      attributes: ['id'], // Select only the 'id' column
    });
    const sensorIds = sensors.map(s => s.id); // Extract just the IDs

    return {
      id: model.id,
      name: model.name,
      factoryId: model.factoryId,
      sensors: sensorIds, // Populate the array with sensor IDs
    };
  }

  /**
   * Retrieves all machine entities from the database.
   * @returns A promise that resolves to an array of Machine entities.
   */
  async findAll(): Promise<Machine[]> {
    const machineModels = await MachineModel.findAll();
    const machines: Machine[] = [];
    // Map each model to an entity, awaiting the async mapping function
    for (const model of machineModels) {
      machines.push(await this.mapMachineModelToEntity(model));
    }
    return machines;
  }

  /**
   * Retrieves a single machine entity by its ID.
   * @param id The unique identifier of the machine.
   * @returns A promise that resolves to the Machine entity or null if not found.
   */
  async findById(id: string): Promise<Machine | null> {
    const machineModel = await MachineModel.findByPk(id);
    return machineModel ? await this.mapMachineModelToEntity(machineModel) : null;
  }

  /**
   * Retrieves machine entities belonging to a specific factory.
   * @param factoryId The ID of the factory.
   * @returns A promise that resolves to an array of Machine entities.
   */
  async findByFactoryId(factoryId: string): Promise<Machine[]> {
    const machineModels = await MachineModel.findAll({ where: { factoryId } });
    const machines: Machine[] = [];
    for (const model of machineModels) {
      machines.push(await this.mapMachineModelToEntity(model));
    }
    return machines;
  }

  /**
   * Saves a machine entity (either creates a new one or updates an existing one).
   * @param machine The machine entity to save.
   * @returns A promise that resolves to the saved Machine entity.
   */
  async save(machine: Machine): Promise<Machine> {
    const machineDataForUpsert: MachineCreationAttributes = {
      id: machine.id,
      name: machine.name,
      factoryId: machine.factoryId,
    };

    const [dbMachine] = await MachineModel.upsert(
      machineDataForUpsert,
      {
        returning: true,
        conflictFields: ['id']
      }
    );
    return await this.mapMachineModelToEntity(dbMachine);
  }
}

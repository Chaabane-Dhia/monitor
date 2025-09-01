import { Injectable } from '@nestjs/common';
import { ISensorRepository } from '../../application/ports/ISensorRepository';
import { Sensor, SensorReading } from '../../domain/entities';
import { SensorModel, SensorCreationAttributes } from '../../database/models/SensorModel';
import { SensorReadingModel, SensorReadingCreationAttributes } from '../../database/models/SensorReadingModel';
import { Op } from 'sequelize'; // Import Op for Sequelize operators (like Op.between)

@Injectable()
export class PgSensorRepository implements ISensorRepository {

  /**
   * Maps a Sequelize SensorModel instance to a domain Sensor entity.
   * Note: This mapping function does NOT fetch readings. Readings are fetched separately.
   * Also, the 'value' property is not part of the backend Sensor entity, it's part of SensorReading.
   * @param model The Sequelize SensorModel instance.
   * @returns The domain Sensor entity.
   */
  private mapSensorModelToEntity(model: SensorModel): Sensor {
    return {
      id: model.id,
      name: model.name,
      unit: model.unit,
      type: model.type,
      minThreshold: model.minThreshold || null, // Ensure null if undefined
      maxThreshold: model.maxThreshold || null, // Ensure null if undefined
      machineId: model.machineId || null,     // Ensure null if undefined
      factoryId: model.factoryId,
      simulationIntervalSeconds: model.simulationIntervalSeconds,
      readings: [], // Historical readings are populated by findReadingsBySensorIdAndRange
    };
  }

  /**
   * Maps a Sequelize SensorReadingModel instance to a domain SensorReading entity.
   * @param model The Sequelize SensorReadingModel instance.
   * @returns The domain SensorReading entity.
   */
  private mapSensorReadingModelToEntity(model: SensorReadingModel): SensorReading {
    return {
      id: model.id,
      sensorId: model.sensorId,
      value: parseFloat(model.value as any), // Ensure value is parsed as a number from Decimal
      timestamp: model.timestamp, // Already a Date object from Sequelize
    };
  }

  /**
   * Retrieves all sensor entities from the database.
   * @returns A promise that resolves to an array of Sensor entities.
   */
  async findAll(): Promise<Sensor[]> {
    const sensorModels = await SensorModel.findAll();
    return sensorModels.map(this.mapSensorModelToEntity);
  }

 

  

  /**
   * Retrieves a single sensor entity by its ID.
   * @param id The unique identifier of the sensor.
   * @returns A promise that resolves to the Sensor entity or null if not found.
   */
  async findById(id: string): Promise<Sensor | null> {
    const sensorModel = await SensorModel.findByPk(id);
    return sensorModel ? this.mapSensorModelToEntity(sensorModel) : null;
  }

  /**
   * Retrieves sensor entities belonging to a specific machine.
   * @param machineId The ID of the machine.
   * @returns A promise that resolves to an array of Sensor entities.
   */
  async findByMachineId(machineId: string): Promise<Sensor[]> {
    const sensorModels = await SensorModel.findAll({ where: { machineId } });
    return sensorModels.map(this.mapSensorModelToEntity);
  }

  /**
   * Retrieves sensor entities belonging to a specific factory (e.g., factory-level sensors).
   * @param factoryId The ID of the factory.
   * @returns A promise that resolves to an array of Sensor entities.
   */
  async findByFactoryId(factoryId: string): Promise<Sensor[]> {
    const sensorModels = await SensorModel.findAll({ where: { factoryId } });
    return sensorModels.map(this.mapSensorModelToEntity);
  }

  /**
   * Saves a sensor entity (either creates a new one or updates an existing one).
   * @param sensor The sensor entity to save.
   * @returns A promise that resolves to the saved Sensor entity.
   */
  async save(sensor: Sensor): Promise<Sensor> {
    const sensorDataForUpsert: SensorCreationAttributes = {
      id: sensor.id,
      name: sensor.name,
      unit: sensor.unit,
      type: sensor.type,
      minThreshold: sensor.minThreshold,
      maxThreshold: sensor.maxThreshold,
      machineId: sensor.machineId,
      factoryId: sensor.factoryId,
      simulationIntervalSeconds: sensor.simulationIntervalSeconds,
    };

    const [dbSensor] = await SensorModel.upsert(
      sensorDataForUpsert,
      {
        returning: true,
        conflictFields: ['id']
      }
    );
    return this.mapSensorModelToEntity(dbSensor);
  }

  /**
   * Saves a new sensor reading.
   * @param reading The sensor reading entity to save.
   * @returns A promise that resolves to the saved SensorReading entity.
   */
  async saveReading(reading: SensorReading): Promise<SensorReading> {
    const readingDataForCreation: SensorReadingCreationAttributes = {
      sensorId: reading.sensorId,
      value: reading.value,
      timestamp: reading.timestamp, // Include timestamp if present, otherwise DB default will apply
    };

    const dbReading = await SensorReadingModel.create(readingDataForCreation);
    return this.mapSensorReadingModelToEntity(dbReading);
  }

  /**
   * Retrieves historical sensor readings for a specific sensor within a date range.
   * @param sensorId The ID of the sensor.
   * @param startDate The start date for the readings.
   * @param endDate The end date for the readings.
   * @returns A promise that resolves to an array of SensorReading entities, ordered by timestamp.
   */
  async findReadingsBySensorIdAndRange(sensorId: string, startDate: Date, endDate: Date): Promise<SensorReading[]> {
    const readings = await SensorReadingModel.findAll({
      where: {
        sensorId,
        timestamp: {
          [Op.between]: [startDate, endDate], // Use Sequelize's Op.between for date range
        },
      },
      order: [['timestamp', 'ASC']], // Order readings by timestamp ascending
    });
    return readings.map(this.mapSensorReadingModelToEntity);
  }

/// HERE HERE
   async getAllSensorsWithHistoricalReadings(): Promise<Sensor[]> {
    const Sensors = await SensorModel.findAll(); 
    
    // Get sensor metadata
    const allSensors: Sensor[] = Sensors.map(this.mapSensorModelToEntity);
    const sensorsWithReadings: Sensor[] = [];

    // Define a very wide date range to fetch all historical data
    const veryOldDate = new Date('2025-01-01T00:00:00Z'); // Start from a sufficiently old date
    const now = new Date();

    for (const sensor of allSensors) {
      // For each sensor, fetch its historical readings
      const readings = await SensorReadingModel.findAll({
      where: {
        sensorId: sensor.id,
        timestamp: {
          [Op.between]: [veryOldDate, now], // Use Sequelize's Op.between for date range
        },
      },
      order: [['timestamp', 'ASC']], // Order readings by timestamp ascending
    });
    const mappedReadings = readings.map(this.mapSensorReadingModelToEntity);
    sensorsWithReadings.push({
      ...sensor,
      readings: mappedReadings
    });

    }
    return sensorsWithReadings;
  }

 



  async findReadingsBySensorId(sensorId: string): Promise<SensorReading[]> {
    const readings = await SensorReadingModel.findAll({
      where: {
        sensorId, 
      },
    });
    return readings.map(this.mapSensorReadingModelToEntity);
  }

  
 


   /**
   * Retrieves all sensor entities from the database.
   * @returns A promise that resolves to an array of Sensor entities.
   
  async findAllWithReadings(): Promise<Sensor[]> {
    const sensorModels = await SensorModel.findAll();
    
    const readings = await SensorReadingModel.findAll({
      where: { sensorId, },
      order: [['timestamp', 'ASC']], // Order readings by timestamp ascending
    });
  
  
    
   * Retrieves all sensor entities from the database.
   * @returns A promise that resolves to an array of Sensor entities.
   

    return sensorModels.map(this.mapSensorModelToEntity);
    
  }*/


}

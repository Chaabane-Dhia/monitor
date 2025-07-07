import { Injectable, Inject } from '@nestjs/common';
import { ISensorRepository } from '../ports/ISensorRepository';
import { IWebSocketService } from '../ports/IWebSocketService';
import { IFactoryRepository } from '../ports/IFactoryRepository';
import { IMachineRepository } from '../ports/IMachineRepository';
import {
  FACTORY_REPOSITORY_TOKEN,
  MACHINE_REPOSITORY_TOKEN,
  SENSOR_REPOSITORY_TOKEN,
  WEBSOCKET_SERVICE_TOKEN
} from '../ports/injection.tokens';

import { Sensor, SensorReading, Factory, Machine } from '../../domain/entities';
import { SensorDataGeneratorService } from '../../domain/services/SensorDataGeneratorService';

@Injectable()
export class SensorUseCases {
  private generatorService: SensorDataGeneratorService;
  private simulationInterval: NodeJS.Timeout | null = null;

  constructor(
    @Inject(SENSOR_REPOSITORY_TOKEN) private sensorRepo: ISensorRepository,
    @Inject(FACTORY_REPOSITORY_TOKEN) private factoryRepo: IFactoryRepository,
    @Inject(MACHINE_REPOSITORY_TOKEN) private machineRepo: IMachineRepository,
    @Inject(WEBSOCKET_SERVICE_TOKEN) private webSocketService: IWebSocketService,
  ) {
    this.generatorService = new SensorDataGeneratorService([]);
    console.log('SensorUseCases: Constructor called. Injected WebSocketService instance:', this.webSocketService);
  }

  
  async getAllSensors(): Promise<Sensor[]> {
    return this.sensorRepo.findAll();
  }

  
  async getSensorById(id: string): Promise<Sensor | null> {
    return this.sensorRepo.findById(id);
  }

 
  async getSensorReadings(sensorId: string, startDate: Date, endDate: Date): Promise<SensorReading[]> {
    return this.sensorRepo.findReadingsBySensorIdAndRange(sensorId, startDate, endDate);
  }


  async getAllSensorsWithHistoricalReadings(): Promise<Sensor[]> {
    const allSensors = await this.sensorRepo.findAll(); // Get sensor metadata
    const sensorsWithReadings: Sensor[] = [];

    // Define a very wide date range to fetch all historical data
    const veryOldDate = new Date('2000-01-01T00:00:00Z'); // Start from a sufficiently old date
    const now = new Date();

    for (const sensor of allSensors) {
      // For each sensor, fetch its historical readings
      const readings = await this.sensorRepo.findReadingsBySensorIdAndRange(sensor.id, veryOldDate, now);
      sensorsWithReadings.push({
        ...sensor,
        readings: readings.map(r => ({ ...r, timestamp: new Date(r.timestamp) })) // Ensure timestamp is a Date object
      });
    }
    return sensorsWithReadings;
  }

  
  public async startLiveSensorFeed(intervalMs: number = 10000): Promise<void> {
    if (this.simulationInterval) {
      console.warn('SensorUseCases: Live sensor feed already running. Skipping start.');
      return;
    }

    console.log('SensorUseCases: Attempting to await webSocketService.whenReady()...');
    try {
      // Wait for the WebSocketService to be fully initialized and ready to emit
      await this.webSocketService.whenReady();
      console.log('SensorUseCases: WebSocketService promise resolved. Starting live feed logic.');
    } catch (error) {
      console.error('SensorUseCases: WebSocketService promise rejected or threw error. Cannot start live sensor feed:', error);
      return;
    }

    try {
      const allSensors = await this.sensorRepo.findAll();
      if (allSensors.length === 0) {
        console.warn('SensorUseCases: No sensors found in the database. Live feed cannot start without sensor definitions.');
        return;
      }
      // Update the generator service with the actual sensors from the database
      this.generatorService.updateSensors(allSensors);

      this.simulationInterval = setInterval(async () => {
        const sensorsToSimulate = this.generatorService.getSensors();
        for (const sensor of sensorsToSimulate) {
          // Generate a new reading for each sensor
          const newReading = this.generatorService.generateNewReading(sensor);
          try {
            // Save the new reading to the database
            await this.sensorRepo.saveReading(newReading);
            // Emit the new reading via WebSocket
            this.webSocketService.emitSensorUpdate(newReading);
          } catch (error) {
            console.error(`SensorUseCases: Error saving or emitting reading for sensor ${sensor.id}:`, error);
          }
        }
      }, intervalMs);

      console.log(`SensorUseCases: Live sensor feed started, pushing updates every ${intervalMs / 1000} seconds.`);
    } catch (error) {
      console.error('SensorUseCases: Failed to start live sensor feed due to an error fetching sensors:', error);
    }
  }

 
  public stopLiveSensorFeed(): void {
    if (this.simulationInterval) {
      clearInterval(this.simulationInterval);
      this.simulationInterval = null;
      console.log('SensorUseCases: Live sensor feed stopped.');
    }
  }
  
  async seedInitialData(factoriesData: Factory[], machinesData: Machine[], sensorsData: Sensor[]): Promise<void> {
    console.log("SensorUseCases: Checking for existing data...");
    const existingFactories = await this.factoryRepo.findAll();
    if (existingFactories.length > 0) {
      console.log("SensorUseCases: Data already exists in the database, skipping initial seeding.");
      return;
    }

    console.log("SensorUseCases: Seeding initial data...");
    // Save factories
    for (const factory of factoriesData) {
      await this.factoryRepo.save(factory);
    }
    // Save machines
    for (const machine of machinesData) {
      await this.machineRepo.save(machine);
    }
    // Save sensors and their historical readings
    for (const sensor of sensorsData) {
      await this.sensorRepo.save(sensor); // Save sensor metadata
      // Save all historical readings for this sensor
      for (const reading of sensor.readings) {
        await this.sensorRepo.saveReading(reading);
      }
    }
    console.log("SensorUseCases: Initial data seeding complete.");
  }
}

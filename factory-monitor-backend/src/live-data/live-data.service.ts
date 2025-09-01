import { Injectable, Logger, Inject  } from '@nestjs/common';
import { Factory, Machine, Sensor } from '../domain/entities';
import { ISensorRepository } from '../application/ports/ISensorRepository';
import { SENSOR_REPOSITORY_TOKEN } from '../application/ports/injection.tokens';
import { SensorUseCases } from '../application/use-cases/SensorUseCases';
@Injectable()
export class LiveDataService {
    @Inject(SENSOR_REPOSITORY_TOKEN) private readonly sensorRepo: ISensorRepository
  private readonly logger = new Logger(LiveDataService.name);
  private liveData: { factories: Factory[], machines: Machine[], sensors: Sensor[] } = {
    factories: [],
    machines: [],
    sensors: []
  };

  constructor() {
    
    this.logger.log('LiveDataService initialized.');
  }
  

  updateLiveData(factories: Factory[], machines: Machine[], sensors: Sensor[]) {
    const newLiveData = { factories, machines, sensors };
    this.liveData = newLiveData;
    this.logger.debug(`Live data updated. Factories: ${factories.length}, Machines: ${machines.length}, Sensors: ${sensors.length}`);

    

     /*this.logger.log('Updated Sensor Data (excluding full readings):');
        sensors.forEach(sensor => {
        const sensorDataForLog = {
            ...sensor,
            readings: sensor.readings ? sensor.readings.length : 0
        };
        this.logger.log(sensorDataForLog);
        });

        // Add this new log to check the incoming sensors array
    //this.logger.log('Incoming sensor data to updateLiveData:', JSON.stringify(sensors, null, 1));

    this.logger.debug(`Live data updated. Factories: ${factories.length}, Machines: ${machines.length}, Sensors: ${sensors.length}`);
    
    // New log to check the readings length
    /*this.liveData.sensors.forEach(sensor => {
      this.logger.log(`Sensor ${sensor.name} (id: ${sensor.id}) now has ${sensor.readings.length} readings.`);
    });*/
  }

  getLiveSensorDataWithHistory(): { factories: Factory[], machines: Machine[], sensors: Sensor[] } {
      return { ...this.liveData };
  }

  getLatestSensorDataForMachine(machineId: string, window_minutes: number): Record<string, number[]> {
      const latestData: Record<string, number[]> = {};
      const targetMachine = this.liveData.machines.find(m => m.id === machineId);
      if (!targetMachine) {
          this.logger.warn(`Machine with ID ${machineId} not found.`);
          return {};
      }
      const now = new Date();
      const startTimestamp = new Date(now.getTime() - window_minutes * 60 * 1000);

      for (const sensorId of targetMachine.sensors) {
          const sensor = this.liveData.sensors.find(s => s.id === sensorId);
          if (sensor && sensor.readings) {
              const recentReadings = sensor.readings
                  .filter(r => new Date(r.timestamp) >= startTimestamp && new Date(r.timestamp) <= now)
                  .map(r => r.value);
              
              while (recentReadings.length < window_minutes) {
                  const valueToPad = recentReadings.length > 0 ? recentReadings[recentReadings.length - 1] : 0;
                  recentReadings.push(valueToPad);
              }
              while (recentReadings.length > window_minutes) {
                  recentReadings.shift();
              }
              latestData[sensor.name] = recentReadings;
          }
      }
      return latestData;
  }

  
    /**
     * Retrieves sensors associated with a specific machine.
     * @param machineId - The ID of the machine to retrieve sensors for.
     * @returns An array of sensors associated with the specified machine.
     */
getSensorsByMachine(machineId: string): Sensor[] {
    // Log the entire machines array to see what's available
    //this.logger.debug(`Searching for machine ID: ${machineId} in liveData.machines. Current count: ${this.liveData.machines.length}`);
   // this.logger.debug('Available machines:', this.liveData.machines.map(m => m.id));

    const targetMachine = this.liveData.machines.find(m => m.id === machineId);

    if (!targetMachine) {
        this.logger.error(`Machine with ID ${machineId} not found in liveData.machines.`);
        return [];
    }

    // Log the machine once it's found
    //this.logger.debug(`Found machine: ${targetMachine.name} with sensors: ${targetMachine.sensors.join(', ')}`);
    
    // Filter the sensors and log the result
    const foundSensors = this.liveData.sensors.filter(sensor => targetMachine.sensors.includes(sensor.id));
    //this.logger.debug(`Found ${foundSensors.length} sensors for machine ${machineId}.`);

    if (foundSensors.length === 0) {
        this.logger.error(`No sensors found in liveData.sensors that match the IDs for machine ${machineId}.`);
    }

    return foundSensors;
}

  getSensorDataInTimeRange(machineId: string, startTime: Date, endTime: Date): Record<string, number[]> {
    const dataInTimeRange: Record<string, number[]> = {};
    const targetMachine = this.liveData.machines.find(m => m.id === machineId);

    if (!targetMachine) {
        this.logger.warn(`Machine with ID ${machineId} not found.`);
        return {};
    }
    
    const requiredReadings = 60;

    for (const sensorId of targetMachine.sensors) {
        const sensor = this.liveData.sensors.find(s => s.id === sensorId);
        if (sensor && sensor.readings) {

            // We will add a logger here to inspect the data before filtering
           // this.logger.log(`All readings for sensor ${sensor.name} (id: ${sensor.id}):`, sensor.readings);

            const readings = sensor.readings
                .filter(r => new Date(r.timestamp) >= startTime && new Date(r.timestamp) <= endTime)
                .map(r => r.value);
            
            while (readings.length < requiredReadings) {
                const valueToPad = readings.length > 0 ? readings[readings.length - 1] : 0;
                readings.push(valueToPad);
            }
            while (readings.length > requiredReadings) {
                readings.shift();
            }
            dataInTimeRange[sensor.name] = readings;
        }
    }
    if (Object.keys(dataInTimeRange).length === targetMachine.sensors.length) {
        return dataInTimeRange;
    } else {
        return {};
    }
  }
}
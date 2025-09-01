import { Sensor, SensorReading } from '../../domain/entities';


export interface ISensorRepository {
  
  findAll(): Promise<Sensor[]>;

  
  findById(id: string): Promise<Sensor | null>;


  findByMachineId(machineId: string): Promise<Sensor[]>;

  
  findByFactoryId(factoryId: string): Promise<Sensor[]>;

  
  save(sensor: Sensor): Promise<Sensor>;

  
  saveReading(reading: SensorReading): Promise<SensorReading>;

  findReadingsBySensorId(sensorId: string): Promise<SensorReading[]>;
  getAllSensorsWithHistoricalReadings(): Promise<Sensor[]>;

  
  findReadingsBySensorIdAndRange(sensorId: string, startDate: Date, endDate: Date): Promise<SensorReading[]>;
}
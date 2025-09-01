import { SensorReading } from '../../domain/entities';


export interface IWebSocketService {
  
  emitSensorUpdate(reading: SensorReading): void;

  
  whenReady(): Promise<void>;
}
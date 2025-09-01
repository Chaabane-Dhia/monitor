import { Controller, Get, Param, Query } from '@nestjs/common';
import { SensorUseCases } from '../../application/use-cases/SensorUseCases';
import { Sensor, SensorReading } from '../../domain/entities';

@Controller('api') 
export class SensorController {
  constructor(private readonly sensorUseCases: SensorUseCases) {}

  @Get('sensors')
  async getAllSensors(): Promise<Sensor[]> {
    return this.sensorUseCases.getAllSensors();
  }

  @Get('sensors/:id')
  async getSensorById(@Param('id') id: string): Promise<Sensor | null> {
    return this.sensorUseCases.getSensorById(id);
  }

  @Get('sensors/:id/readings')
  async getSensorReadings(
    @Param('id') sensorId: string,
    @Query('startDate') startDateString: string,
    @Query('endDate') endDateString: string,
  ): Promise<SensorReading[]> {
    const startDate = new Date(startDateString);
    const endDate = new Date(endDateString);
    return this.sensorUseCases.getSensorReadings(sensorId, startDate, endDate);
  }

  @Get('sensors-with-history') 
  async getAllSensorsWithHistory(): Promise<Sensor[]> {
    return this.sensorUseCases.getAllSensorsWithHistoricalReadings();
  }
}

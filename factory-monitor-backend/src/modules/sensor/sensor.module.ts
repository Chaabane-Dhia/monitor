import { Module } from '@nestjs/common';
import { SensorController } from '../../api/controllers/SensorController'; // Import SensorController
import { CoreModule } from '../core/core.module'; // Import CoreModule to access its exports (like SensorUseCases)

@Module({
  imports: [CoreModule], // Import CoreModule to get SensorUseCases
  controllers: [SensorController], // Register SensorController
  providers: [], // Providers are coming from CoreModule
  exports: [],
})
export class SensorModule {}

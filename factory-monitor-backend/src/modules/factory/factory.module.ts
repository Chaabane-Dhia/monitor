import { Module } from '@nestjs/common';
import { FactoryController } from '../../api/controllers/FactoryController'; // Correct path to controller
import { CoreModule } from '../core/core.module'; // Import CoreModule to access its exports (like FactoryUseCases)

@Module({
  imports: [CoreModule], // Import CoreModule to get FactoryUseCases
  controllers: [FactoryController], // Register FactoryController
  providers: [], // Providers are coming from CoreModule
  exports: [],
})
export class FactoryModule {}

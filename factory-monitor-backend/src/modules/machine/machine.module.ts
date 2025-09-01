import { Module } from '@nestjs/common';
import { MachineController } from './machine.controller';
import { CoreModule } from '../core/core.module'; // Import CoreModule to access its exported providers (like MachineUseCases)

@Module({
  imports: [CoreModule], // Make sure CoreModule is imported so MachineUseCases is available
  controllers: [MachineController], // Register MachineController
  providers: [], // No new providers defined here, they come from CoreModule
  exports: [], // No exports from this module
})
export class MachineModule {}

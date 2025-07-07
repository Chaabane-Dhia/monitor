import { Module, Global } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { FactoryModel } from '../../database/models/FactoryModel';
import { MachineModel } from '../../database/models/MachineModel';
import { SensorModel } from '../../database/models/SensorModel';
import { SensorReadingModel } from '../../database/models/SensorReadingModel';

import { FACTORY_REPOSITORY_TOKEN, MACHINE_REPOSITORY_TOKEN, SENSOR_REPOSITORY_TOKEN, WEBSOCKET_SERVICE_TOKEN } from '../../application/ports/injection.tokens';
import { PgFactoryRepository } from '../../infrastructure/repositories/PgFactoryRepository';
import { PgMachineRepository } from '../../infrastructure/repositories/PgMachineRepository';
import { PgSensorRepository } from '../../infrastructure/repositories/PgSensorRepository';
import { WebSocketService } from '../../infrastructure/web/WebSocketService';

import { FactoryUseCases } from '../../application/use-cases/FactoryUseCases';
import { MachineUseCases } from '../../application/use-cases/MachineUseCases';
import { SensorUseCases } from '../../application/use-cases/SensorUseCases';
import { ConfigService } from '@nestjs/config'; // Import ConfigService

@Global() // Makes providers in this module available everywhere
@Module({
  imports: [
    // Register Sequelize models for this module to use
    SequelizeModule.forFeature([FactoryModel, MachineModel, SensorModel, SensorReadingModel]),
  ],
  providers: [
    // --- Repositories ---
    // Provide concrete implementations for the repository interfaces using their tokens
    { provide: FACTORY_REPOSITORY_TOKEN, useClass: PgFactoryRepository },
    { provide: MACHINE_REPOSITORY_TOKEN, useClass: PgMachineRepository },
    { provide: SENSOR_REPOSITORY_TOKEN, useClass: PgSensorRepository },

    // --- WebSocket Service ---
    // Use a factory function to correctly inject dependencies into WebSocketService
    {
      provide: WEBSOCKET_SERVICE_TOKEN,
      useFactory: (configService: ConfigService, sensorRepo: PgSensorRepository) => {
        console.log('CoreModule: Creating WebSocketService instance with injected sensorRepo.');
        return new WebSocketService(configService, sensorRepo);
      },
      inject: [ConfigService, SENSOR_REPOSITORY_TOKEN], // Specify dependencies to inject
    },

    // --- Use Cases ---
    // NestJS will automatically resolve their dependencies (repositories and WebSocketService)
    FactoryUseCases,
    MachineUseCases,
    SensorUseCases,
  ],
  exports: [
    // Export all providers that need to be accessible from other modules (like controllers)
    FACTORY_REPOSITORY_TOKEN,
    MACHINE_REPOSITORY_TOKEN,
    SENSOR_REPOSITORY_TOKEN,
    WEBSOCKET_SERVICE_TOKEN,
    FactoryUseCases,
    MachineUseCases,
    SensorUseCases,
  ],
})
export class CoreModule {}

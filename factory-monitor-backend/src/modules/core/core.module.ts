import { Module, Global } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { FactoryModel } from '../../database/models/FactoryModel';
import { MachineModel } from '../../database/models/MachineModel';
import { SensorModel } from '../../database/models/SensorModel';
import { SensorReadingModel } from '../../database/models/SensorReadingModel';
import { VehicleModel } from '../../database/models/VehicleModel';
import { MileageRecordModel } from '../../database/models/MileageRecordModel';

import {
  FACTORY_REPOSITORY_TOKEN,
  MACHINE_REPOSITORY_TOKEN,
  SENSOR_REPOSITORY_TOKEN,
  WEBSOCKET_SERVICE_TOKEN,
  VEHICLE_REPOSITORY_TOKEN,
  MILEAGE_RECORD_REPOSITORY_TOKEN,
} from '../../application/ports/injection.tokens';
import { PgFactoryRepository } from '../../infrastructure/repositories/PgFactoryRepository';
import { PgMachineRepository } from '../../infrastructure/repositories/PgMachineRepository';
import { PgSensorRepository } from '../../infrastructure/repositories/PgSensorRepository';
import { PgVehicleRepository } from '../../infrastructure/repositories/PgVehicleRepository';
import { PgMileageRecordRepository } from '../../infrastructure/repositories/PgMileageRecordRepository';
import { WebSocketService } from '../../infrastructure/web/WebSocketService';

import { FactoryUseCases } from '../../application/use-cases/FactoryUseCases';
import { MachineUseCases } from '../../application/use-cases/MachineUseCases';
import { SensorUseCases } from '../../application/use-cases/SensorUseCases';
import { ConfigService } from '@nestjs/config';
import { LiveDataService } from '../../live-data/live-data.service';
import { ScheduleModule } from '@nestjs/schedule';

@Global()
@Module({
  imports: [
    SequelizeModule.forFeature([
      FactoryModel,
      MachineModel,
      SensorModel,
      SensorReadingModel,
      VehicleModel,
      MileageRecordModel,
    ]),
    ScheduleModule.forRoot(),
  ],
  providers: [
    // --- Repositories Providers ---
    {
      provide: FACTORY_REPOSITORY_TOKEN,
      useClass: PgFactoryRepository,
    },
    {
      provide: MACHINE_REPOSITORY_TOKEN,
      useClass: PgMachineRepository,
    },
    {
      provide: SENSOR_REPOSITORY_TOKEN,
      useClass: PgSensorRepository,
    },
    {
      provide: VEHICLE_REPOSITORY_TOKEN,
      useClass: PgVehicleRepository,
    },
    {
      provide: MILEAGE_RECORD_REPOSITORY_TOKEN,
      useClass: PgMileageRecordRepository,
    },

    // --- Services ---
    LiveDataService,
    SensorUseCases,

    // --- WebSocket Service ---
    {
      provide: WEBSOCKET_SERVICE_TOKEN,
      useFactory: (
        configService: ConfigService,
        sensorRepo: PgSensorRepository,
        factoryRepo: PgFactoryRepository,
        machineRepo: PgMachineRepository,
        liveDataService: LiveDataService,
      ) => {
        console.log('CoreModule: Creating WebSocketService instance with injected dependencies.');
        return new WebSocketService(configService, sensorRepo, factoryRepo, machineRepo, liveDataService);
      },
      inject: [
        ConfigService,
        SENSOR_REPOSITORY_TOKEN,
        FACTORY_REPOSITORY_TOKEN,
        MACHINE_REPOSITORY_TOKEN,
        LiveDataService,
      ],
    },

    // --- Use Cases ---
    FactoryUseCases,
    MachineUseCases,
    SensorUseCases,
  ],
  exports: [
    FACTORY_REPOSITORY_TOKEN,
    MACHINE_REPOSITORY_TOKEN,
    SENSOR_REPOSITORY_TOKEN,
    WEBSOCKET_SERVICE_TOKEN,
    LiveDataService,
    FactoryUseCases,
    MachineUseCases,
    SensorUseCases,
    VEHICLE_REPOSITORY_TOKEN,
    MILEAGE_RECORD_REPOSITORY_TOKEN,
  ],
})
export class CoreModule {}
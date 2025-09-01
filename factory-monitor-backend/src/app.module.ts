// src/app.module.ts
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config'; // For environment variables
import { SequelizeModule } from '@nestjs/sequelize'; // For database integration
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './modules/auth/auth.module'; // Assuming you have an AuthModule
import { UserModule } from './modules/user/user.module'; // Assuming you have a UserModule
import { CoreModule } from './modules/core/core.module'; // Core module providing repositories and use cases
import { FactoryModule } from './modules/factory/factory.module'; // Feature module for factories
import { SensorModule } from './modules/sensor/sensor.module';   // Feature module for sensors
import { MachineModule } from './modules/machine/machine.module'; // Feature module for machines (NEWLY ADDED)
import { AiModule } from './ai/ai.module';
@Module({
  imports: [
    // Global configuration module for environment variables
    ConfigModule.forRoot({
      isGlobal: true, // Makes ConfigService available throughout the app
      envFilePath: '.env', // Path to your environment file
    }),
    // Sequelize database configuration
    SequelizeModule.forRoot({
      dialect: 'postgres', // Specify PostgreSQL dialect
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '5432'),
      username: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'postgres',
      database: process.env.DB_NAME || 'factory_monitor',
      autoLoadModels: true, // Automatically load models
      synchronize: false, // Set to false, as we force sync in main.ts for initial setup
    }),
    // Core module exports global providers like repositories and use cases
    CoreModule,
    // Other feature modules (if you have them)
    AuthModule,
    UserModule,
    // Our custom feature modules for factory monitoring
    FactoryModule,
    SensorModule,
    MachineModule, // Ensure MachineModule is imported here
    AiModule, // Import the AI module
  ],
  controllers: [AppController], // Register main app controller
  providers: [AppService],     // Register main app service
})
export class AppModule {}

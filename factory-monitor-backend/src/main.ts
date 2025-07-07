// src/main.ts
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { Sequelize } from 'sequelize-typescript';
import { SensorUseCases } from './application/use-cases/SensorUseCases';
import { WebSocketService } from './infrastructure/web/WebSocketService';
import { ConfigService } from '@nestjs/config';

// Import the injection token for WebSocketService
import { WEBSOCKET_SERVICE_TOKEN } from './application/ports/injection.tokens';

// Import the mock data from the dedicated file
import { factoriesData, machinesData, sensorsData } from './data/mockFactoryData';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Enable CORS for all origins during development to allow frontend communication
  app.enableCors({
    origin: '*',
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
    credentials: true,
  });

  const configService = app.get(ConfigService);
  const port = configService.get<number>('PORT') || 5000;

  const sequelize = app.get(Sequelize);

  // Synchronize database: `force: true` will drop existing tables and recreate them.
  console.log('Main: Attempting to synchronize database with force: true (dropping existing tables)...');
  await sequelize.sync({ force: true });
  console.log('Main: Database synchronized with force: true. Tables recreated.');

  // --- Get instances using app.resolve() ---
  // Resolve WebSocketService using its TOKEN, as it's provided via useFactory with a token.
  const webSocketService = await app.resolve(WEBSOCKET_SERVICE_TOKEN);
  // Resolve SensorUseCases using its CLASS, as it's provided directly as a class.
  const sensorUseCases = await app.resolve(SensorUseCases);

  console.log('Main: WebSocketService instance obtained:', webSocketService);
  console.log('Main: SensorUseCases instance obtained:', sensorUseCases);

  // Call the use case to seed the data into the database
  await sensorUseCases.seedInitialData(factoriesData, machinesData, sensorsData);

  // Initialize WebSocketService with the HTTP server
  const httpServer = app.getHttpServer();
  webSocketService.initialize(httpServer);
  webSocketService.setReady(); // Mark WebSocketService as ready after initialization

  // Start live sensor data feed, pushing updates every 10 seconds
  sensorUseCases.startLiveSensorFeed(10000);

  await app.listen(port);
  console.log(`Main: NestJS application is running on: http://[::1]:${port}`);
  console.log(`Main: Listening for WebSockets on port ${port}`);
}
bootstrap();

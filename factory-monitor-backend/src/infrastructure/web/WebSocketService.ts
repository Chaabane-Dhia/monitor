import { Server as SocketIOServer } from 'socket.io';
import { Server as HttpServer } from 'http';
import { SensorReading, Sensor, Machine, Factory } from '../../domain/entities'; // Import all necessary entities
import { Injectable, OnModuleInit, Inject, Logger } from '@nestjs/common'; // Add Logger
import { ConfigService } from '@nestjs/config';
import { ISensorRepository } from '../../application/ports/ISensorRepository';
import { SENSOR_REPOSITORY_TOKEN } from '../../application/ports/injection.tokens';
import { LiveDataService } from '../../live-data/live-data.service'; // NEW: Import LiveDataService
import { IFactoryRepository } from '../../application/ports/IFactoryRepository'; // NEW: Import Factory Repository
import { FACTORY_REPOSITORY_TOKEN } from '../../application/ports/injection.tokens'; // NEW: Import Factory Repo Token
import { IMachineRepository } from '../../application/ports/IMachineRepository'; // NEW: Import Machine Repository
import { MACHINE_REPOSITORY_TOKEN } from '../../application/ports/injection.tokens'; // NEW: Import Machine Repo Token
import { SensorUseCases } from '../../application/use-cases/SensorUseCases';

@Injectable()
export class WebSocketService implements OnModuleInit {
  private io: SocketIOServer | null = null;
  private httpServer: HttpServer | null = null;
  private _readyPromise: Promise<void>;
  private _resolveReadyPromise: (() => void) | null = null;
  private readonly logger = new Logger(WebSocketService.name); // Add Logger instance

  constructor(
    private configService: ConfigService,
    @Inject(SENSOR_REPOSITORY_TOKEN) private sensorRepo: ISensorRepository,
    @Inject(FACTORY_REPOSITORY_TOKEN) private factoryRepo: IFactoryRepository,
    @Inject(MACHINE_REPOSITORY_TOKEN) private machineRepo: IMachineRepository,
    private liveDataService: LiveDataService,
    
  ) {
    this._readyPromise = new Promise((resolve) => {
      this._resolveReadyPromise = resolve;
    });
  }

  public onModuleInit() {
    this.logger.log('WebSocketService initialized.');
    this.startPeriodicLiveDataUpdate();
  }

  public initialize(httpServer: HttpServer) {
    if (!this.io) {
      this.httpServer = httpServer;
      this.io = new SocketIOServer(this.httpServer, {
        cors: {
          origin: '*', // Allow all origins for development
          methods: ['GET', 'POST'],
        },
      });
      this.io.on('connection', (socket) => {
        this.logger.log(`Client connected: ${socket.id}`);
        // You can add more event listeners here if needed
        socket.on('disconnect', () => {
          this.logger.log(`Client disconnected: ${socket.id}`);
        });
      });
    }
  }

  public getIoInstance(): SocketIOServer | null {
    return this.io;
  }

  public setReady() {
    if (this._resolveReadyPromise) {
      this._resolveReadyPromise();
      this._resolveReadyPromise = null;
    }
  }

  public async getReadyPromise(): Promise<void> {
    return this._readyPromise;
  }

  // NEW: Add an emitEvent method to broadcast messages to all connected clients
  public emitEvent(event: string, data: any): void {
    if (this.io) {
      this.io.emit(event, data);
    }
  }

  // NEW: A periodic task to update LiveDataService with all factories, machines, and sensors
  private async startPeriodicLiveDataUpdate() {
    // Update immediately on init
    await this.updateAllLiveData();

    // Then update every 5 seconds (adjust interval as needed)
    setInterval(async () => {
      await this.updateAllLiveData();
    }, 120000); // Update every 5 seconds (5000ms)
  }

  // NEW: Helper method to fetch all data and update LiveDataService
  private async updateAllLiveData() {
    try {
      // Fetch all factories, machines, and sensors (with their full readings history)
      // This assumes your repositories can provide all data.
      const factories = await this.factoryRepo.findAll();
      const machines = await this.machineRepo.findAll();
      // For sensors, we need to ensure findAll() or a similar method returns sensors with all their readings.
      // If sensorRepo.findAll() does not include readings, you might need a dedicated method or to fetch readings separately.
      //const sensors = await this.sensorRepo.findAll();
      const sensors = await this.sensorRepo.getAllSensorsWithHistoricalReadings();
      
      //this.logger.log(`Sensoreadings length: ${sensors.length}`);
      //this.logger.log('First 5 readings of the first sensor:', sensors[0].id, sensors[0].name + ' - Readings:', sensors[0].readings.slice(0, 5));
  
      

      // Update the LiveDataService
      this.liveDataService.updateLiveData(factories, machines, sensors);
      //this.logger.debug('LiveDataService updated with all factories, machines, and sensors.');

    } catch (error) {
      this.logger.error(`Error updating LiveDataService: ${error.message}`, error.stack);
    }
  }
}

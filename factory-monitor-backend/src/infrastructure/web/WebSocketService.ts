import { Server as SocketIOServer } from 'socket.io';
import { Server as HttpServer } from 'http';
import { SensorReading, Sensor } from '../../domain/entities'; // Import Sensor entity
import { Injectable, OnModuleInit, Inject } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ISensorRepository } from '../../application/ports/ISensorRepository';
import { SENSOR_REPOSITORY_TOKEN } from '../../application/ports/injection.tokens';

@Injectable()
export class WebSocketService implements OnModuleInit {
  private io: SocketIOServer | null = null;
  private httpServer: HttpServer | null = null;
  private _readyPromise: Promise<void>;
  private _resolveReadyPromise: (() => void) | null = null;

  constructor(
    private configService: ConfigService,
    @Inject(SENSOR_REPOSITORY_TOKEN) private sensorRepo: ISensorRepository
  ) {
    console.log('WebSocketService: Constructor called. Initializing _readyPromise.');
    console.log('WebSocketService: sensorRepo injected successfully:', !!this.sensorRepo);
    this._readyPromise = new Promise(resolve => {
      this._resolveReadyPromise = resolve;
    });
    console.log('WebSocketService: _readyPromise and _resolveReadyPromise set in constructor.');
  }

  onModuleInit() {
    console.log('WebSocketService: OnModuleInit called.');
  }

  public initialize(httpServer: HttpServer): void {
    if (this.io) {
      console.warn('WebSocketService: Socket.IO already initialized. Skipping initialization.');
      return;
    }
    this.httpServer = httpServer;
    console.log('WebSocketService: Initializing Socket.IO with provided HTTP server.');

    this.io = new SocketIOServer(this.httpServer, {
      cors: {
        origin: '*', // This must be '*' for local file testing
        methods: ["GET", "POST"]
      }
    });

    this.io.on('connection', (socket) => {
      console.log('WebSocketService: A client connected via WebSocket:', socket.id);
      socket.on('disconnect', () => {
        console.log('WebSocketService: Client disconnected via WebSocket:', socket.id);
      });
    });

    console.log('WebSocketService: Socket.IO instance created and event listeners set up.');
  }

  public setReady(): void {
    console.log('WebSocketService: setReady() called. Current _resolveReadyPromise:', this._resolveReadyPromise);
    if (this._resolveReadyPromise) {
      this._resolveReadyPromise();
      this._resolveReadyPromise = null;
      console.log('WebSocketService: _readyPromise resolved and _resolveReadyPromise cleared.');
    } else {
      console.warn('WebSocketService: setReady() called but _resolveReadyPromise was null or already resolved. This should not happen if called once.');
    }
  }

  public async whenReady(): Promise<void> {
    console.log('WebSocketService: whenReady() called. Awaiting _readyPromise.');
    return this._readyPromise;
  }

  public async emitSensorUpdate(reading: SensorReading): Promise<void> {
    if (!this.io) {
      console.error('WebSocketService: Socket.IO not initialized. Cannot emit sensor update (this.io is null).');
      return;
    }

    console.log(`WebSocketService: Attempting to fetch sensor ${reading.sensorId} for reading:`, reading);
    // FIX: Declare sensorDetails with the correct type 'Sensor | null'
    let sensorDetails: Sensor | null = null;
    try {
        if (this.sensorRepo) {
            sensorDetails = await this.sensorRepo.findById(reading.sensorId);
            console.log(`WebSocketService: Sensor ${reading.sensorId} found:`, sensorDetails ? { name: sensorDetails.name, unit: sensorDetails.unit } : 'null');
        } else {
            console.error('WebSocketService: sensorRepo is null or undefined, cannot fetch sensor details.');
        }
    } catch (error) {
        console.error(`WebSocketService: Error fetching sensor ${reading.sensorId}:`, error);
    }

    const emittedData = {
      id: reading.id,
      sensorId: reading.sensorId,
      sensorName: sensorDetails ? sensorDetails.name : 'Unknown Sensor',
      value: reading.value,
      timestamp: reading.timestamp,
      sensorUnit: sensorDetails ? sensorDetails.unit : 'N/A'
    };

    console.log('WebSocketService: Emitting data:', emittedData);

    this.io.emit('sensorUpdate', emittedData);
  }

  public getIoInstance(): SocketIOServer | null {
    return this.io;
  }
}

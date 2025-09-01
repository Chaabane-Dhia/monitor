import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';

import { AiController } from './ai.controller';
import { AiService } from './ai.service';
import { LiveDataService } from '../live-data/live-data.service';
import { WebSocketService } from '../infrastructure/web/WebSocketService';
import { WEBSOCKET_SERVICE_TOKEN } from '../application/ports/injection.tokens';

@Module({
  imports: [ScheduleModule.forRoot()],
  controllers: [AiController],
  providers: [
    AiService,
    LiveDataService,
    // The WEBSOCKET_SERVICE_TOKEN is configured to use the WebSocketService class.
    {
      provide: WEBSOCKET_SERVICE_TOKEN,
      useExisting: WebSocketService,
    },
    WebSocketService,
  ],
})
export class AiModule {}

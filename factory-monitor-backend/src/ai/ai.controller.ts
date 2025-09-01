import { Controller, Post, Body, Get, Param, Res, HttpStatus, Logger } from '@nestjs/common';
import { Response } from 'express';
import { AiService } from './ai.service';
import { LiveDataService } from '../live-data/live-data.service';

class TrainModelDto {
  machineId: string;
  referenceFileContent: string;
}

@Controller('ai')
export class AiController {
  private readonly logger = new Logger(AiController.name);

  constructor(
    private readonly aiService: AiService,
    private readonly liveDataService: LiveDataService,
  ) {}

  @Post('train')
  async trainModel(@Body() trainDto: TrainModelDto, @Res() res: Response) {
    const { machineId, referenceFileContent } = trainDto;
    this.logger.log(`Received training request for machine: ${machineId}`);

    if (!machineId || !referenceFileContent) {
      return res.status(HttpStatus.BAD_REQUEST).json({
        status: 'error',
        message: 'Machine ID and reference file content are required.',
      });
    }

    try {
      // The controller no longer checks for data sufficiency.
      // It queues the request and returns an "accepted" status immediately.
      this.aiService.queueTrainingRequest(machineId, referenceFileContent);

      return res.status(HttpStatus.ACCEPTED).json({
        status: 'accepted',
        message: 'Model training request has been queued and will begin when data is sufficient.',
      });
    } catch (error) {
      this.logger.error(`Exception during training request: ${error.message}`, error.stack);
      return res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
        status: 'error',
        message: `An unexpected error occurred: ${error.message}`,
      });
    }
  }

  @Get('status/:machineId')
  async getStatus(@Param('machineId') machineId: string) {
    this.logger.log(`Received status request for machine: ${machineId}`);
    const status = this.aiService.getMachineStatus(machineId);

    if (!status) {
        const modelExistsOnDisk = await this.aiService.checkModelExists(machineId);
        if (modelExistsOnDisk) {
            this.aiService.updatePredictionStatus(machineId, { modelExists: true, lastPrediction: 'Model Loaded (from disk)' });
            return this.aiService.getMachineStatus(machineId);
        }
        return {
            machineId,
            modelExists: false,
            isTraining: false,
            lastPrediction: 'No model',
        };
    }
    return status;
  }
}

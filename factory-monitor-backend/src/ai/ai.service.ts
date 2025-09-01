import { Injectable, Logger } from '@nestjs/common';
import { spawn } from 'child_process';
import * as path from 'path';
import * as fs from 'fs/promises';
import { Interval } from '@nestjs/schedule';
import { LiveDataService } from '../live-data/live-data.service';
import { WebSocketService } from '../infrastructure/web/WebSocketService';
import { Inject } from '@nestjs/common';
import { WEBSOCKET_SERVICE_TOKEN } from '../application/ports/injection.tokens';
import { Factory, Machine, Sensor } from 'src/domain/entities';
import { v4 as uuidv4 } from 'uuid';
import * as csv from 'csv-parser';
import { PassThrough } from 'stream';
import { first } from 'rxjs/operators';
import { Subject } from 'rxjs';


export interface MachinePredictionStatus {
  machineId: string;
  modelExists: boolean;
  lastPrediction: string | null;
  confidence: number | null;
  lastPredictedAt: Date | null;
  isTraining: boolean;
  severity: string | null;
  advise: string | null;
  error_code: string | null;
}

interface TrainingRequest {
    machineId: string;
    referenceFileContent: string;
    attempts: number;
}

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
  private readonly pythonScriptPath = path.join(process.cwd(), 'ai_models', 'ai_model_service.py');
  private readonly pythonVenvPath = path.join(process.cwd(), 'venv_stable', 'Scripts', 'python.exe');
  private readonly tempDir = path.join(process.cwd(), 'temp_ai_data');
  private machinePredictionStatuses: Map<string, MachinePredictionStatus> = new Map();
  private trainingQueue: Map<string, TrainingRequest> = new Map();
  private machinePredictionData: Map<string, Map<string, { severity: string, advise: string, error_code: string }>> = new Map();

  constructor(
    private readonly liveDataService: LiveDataService,
    @Inject(WEBSOCKET_SERVICE_TOKEN) private readonly webSocketService: WebSocketService,
  ) {
    fs.mkdir(this.tempDir, { recursive: true }).catch(err => {
      this.logger.error(`Failed to create temp directory: ${err.message}`);
    });
  }

  
  
  
  
  private async executePythonScript(command: string, machineId: string, data: any): Promise<any> {
    this.logger.log(`Executing Python script with command: ${command} for machine: ${machineId}`);

    const tempFilePath = path.join(this.tempDir, `${machineId}_${command}_data.json`);
    await fs.writeFile(tempFilePath, JSON.stringify(data));

    return new Promise((resolve, reject) => {
      const pythonExecutable = this.pythonVenvPath;
      const args = [
        this.pythonScriptPath,
        command,
        machineId,
        tempFilePath
      ];

      const pythonProcess = spawn(pythonExecutable, args);

      let stdout = '';
      let stderr = '';

      pythonProcess.stdout.on('data', (data) => {
        // Log stdout as a regular message
        this.logger.log(`Python stdout: ${data.toString()}`);
        stdout += data.toString();
      });

      pythonProcess.stderr.on('data', (data) => {
        // Log stderr as a regular message as requested
        this.logger.log(`Python stderr: ${data.toString()}`);
        stderr += data.toString();
      });

      pythonProcess.on('close', async (code) => {
        try {
            await fs.unlink(tempFilePath);
        } catch (err) {
             if (err.code !== 'ENOENT') {
                 this.logger.error(`Failed to delete temp file: ${err.message}`);
             }
        }

        if (code === 0) {
          try {
            resolve(JSON.parse(stdout));
          } catch (e) {
            this.logger.error(`Failed to parse Python stdout: ${e.message}, stdout: ${stdout}`);
            reject(new Error(`Python script succeeded but output is not valid JSON: ${stdout}`));
          }
        } else {
          reject(new Error(`Python script failed with code ${code}. Stderr: ${stderr}`));
        }
      });

      pythonProcess.on('error', (err) => {
        this.logger.error(`Failed to start Python process: ${err.message}`);
        reject(err);
      });
    });
  }
  

  public getMachineStatus(machineId: string): MachinePredictionStatus | undefined {
    return this.machinePredictionStatuses.get(machineId);
  }

  public updatePredictionStatus(machineId: string, updates: Partial<MachinePredictionStatus>) {
    const currentStatus = this.machinePredictionStatuses.get(machineId) || {
      machineId,
      modelExists: false,
      isTraining: false,
      lastPrediction: null,
      confidence: null,
      lastPredictedAt: null,
      severity: null,
      advise: null,
      error_code: null,
    };
    const newStatus = { ...currentStatus, ...updates };
    this.machinePredictionStatuses.set(machineId, newStatus);
    this.webSocketService.emitEvent(`status-${machineId}`, newStatus);
  }

  public async checkModelExists(machineId: string): Promise<boolean> {
    const modelPath = path.join(process.cwd(), 'ai_models', `model_${machineId}.h5`);
    try {
      await fs.access(modelPath);
      return true;
    } catch {
      return false;
    }
  }

  public queueTrainingRequest(machineId: string, referenceFileContent: string) {
      this.logger.log(`Queueing training request for machine: ${machineId}`);
      this.trainingQueue.set(machineId, { machineId, referenceFileContent, attempts: 0 });
      this.updatePredictionStatus(machineId, { isTraining: true, lastPrediction: 'Training queued, waiting for data...' });
  }
  
  private async prepareTrainingData(machineId: string, referenceFileContent: string): Promise<{ matrices: number[][][], labels: string[], additionalDataMap: Map<string, { severity: string, advise: string, error_code: string }> } | null> {
    const parsedReferenceData: { timestamp: string, status: string, severity: string, advise: string, error_code: string }[] = await new Promise(
        (resolve, reject) => {
            const results: any[] = [];
            const bufferStream = new PassThrough();
            bufferStream.end(referenceFileContent);

            bufferStream.pipe(csv())
                .on('data', (data) => results.push(data))
                .on('end', () => resolve(results))
                .on('error', (error) => reject(error));
        }
    );

    

    const trainingMatrices: number[][][] = [];
    const labels: string[] = [];
    const additionalDataMap: Map<string, { severity: string, advise: string, error_code: string }> = new Map();

    const sensors = this.liveDataService.getSensorsByMachine(machineId);
    if (sensors.length === 0) {
        this.logger.error(`No sensors found for machine ${machineId}. Cannot prepare training data.`);
        return null;
    }

    for (const item of parsedReferenceData) {
        const startTime = new Date(item.timestamp);
        const endTime = new Date(startTime.getTime() + 60 * 60 * 1000);

        

        const dataInTimeRange = this.liveDataService.getSensorDataInTimeRange(machineId, startTime, endTime);

        if (Object.keys(dataInTimeRange).length === sensors.length) {
            const matrix: number[][] = [];
            for (let i = 0; i < 60; i++) {
                const row: number[] = [];
                for (const sensorId of sensors.map(s => s.id)) {
                    const sensor = sensors.find(s => s.id === sensorId);
                    if (sensor) {
                        row.push(dataInTimeRange[sensor.name][i]);
                    }
                }
                matrix.push(row);
            }
            trainingMatrices.push(matrix);
            labels.push(item.status); 
            additionalDataMap.set(item.status, {
                severity: item.severity,
                advise: item.advise,
                error_code: item.error_code,
            });
        } else {
            this.logger.warn(`Insufficient data from LiveDataService for timestamp ${item.timestamp}. Data preparation failed.`);
            return null;
        }
    }
    
    if (trainingMatrices.length > 0) {
        this.logger.log('Generated Training Matrices Shape:', `${trainingMatrices.length}x${trainingMatrices[0].length}x${trainingMatrices[0][0].length}`);
    } else {
        this.logger.log('Generated Training Matrices Shape: 0');
    }
    this.logger.log('Generated Labels:', labels);

    if (trainingMatrices.length === 0) {
        return null;
    }

    return { matrices: trainingMatrices, labels, additionalDataMap };
  }


  
  private async trainModel(machineId: string, preparedData: { matrices: number[][][], labels: string[] }) {
    this.logger.log(`Starting model training for machine ${machineId}...`);
    this.updatePredictionStatus(machineId, { isTraining: true, lastPrediction: 'Training started...' });
      
    const uniqueId = uuidv4();
    const trainingDataPath = path.join(this.tempDir, `${machineId}_data_${uniqueId}.json`);
    const labelsPath = path.join(this.tempDir, `${machineId}_labels_${uniqueId}.json`);
      
    try {
      this.logger.log(`Writing training data to temporary files...`);
      await fs.writeFile(trainingDataPath, JSON.stringify(preparedData.matrices));
      await fs.writeFile(labelsPath, JSON.stringify(preparedData.labels));
      this.logger.log(`Temporary files created successfully.`);
          
      const pythonExecutable = this.pythonVenvPath;
      const args = [
        this.pythonScriptPath,
        'train',
        machineId,
        trainingDataPath,
        labelsPath
      ];
      this.logger.log(`Spawning Python process for training...`);
      const pythonProcess = spawn(pythonExecutable, args);
          
      let stdout = '';
      let stderr = '';
          
      pythonProcess.stdout.on('data', (data) => {
        // Log stdout as a regular message
        this.logger.log(`Python stdout: ${data.toString()}`);
        stdout += data.toString();
      });

      pythonProcess.stderr.on('data', (data) => {
        // Log stderr as a regular message as requested
        this.logger.log(`Python stderr: ${data.toString()}`);
        stderr += data.toString();
      });
          
      pythonProcess.on('close', async (code) => {
        this.logger.log(`Python process finished with code ${code}.`);
        try {
                  this.logger.log(`Cleaning up temporary files...`);
                  await fs.unlink(trainingDataPath);
                  await fs.unlink(labelsPath);
                  this.logger.log(`Temporary files deleted.`);
              } catch (err) {
                   if (err.code !== 'ENOENT') {
                       this.logger.error(`Failed to delete temp files for training: ${err.message}`);
                   } else {
                       this.logger.warn(`Temporary files were already deleted by the Python script.`);
                   }
              }

              this.trainingQueue.delete(machineId);

              if (code === 0) { 
                  this.logger.log(`Training successful for machine ${machineId}.`);
                  this.updatePredictionStatus(machineId, {
                      isTraining: false,
                      modelExists: true,
                      lastPrediction: 'Model Trained',
                  });
              } else {
                  this.logger.error(`Training failed for machine ${machineId}. Python stderr: ${stderr}`);
                  this.updatePredictionStatus(machineId, { isTraining: false, lastPrediction: 'Training Failed' });
              }
          });
      } catch (error) {
          this.logger.error(`Exception during training for machine ${machineId}: ${error.message}`);
          this.updatePredictionStatus(machineId, { isTraining: false, lastPrediction: 'Training Failed' });
          this.trainingQueue.delete(machineId);
      }
  }
  

  @Interval(5000)
  async handleTrainingQueue() {

      if (this.trainingQueue.size > 0) {
          this.logger.log(`Checking training queue. ${this.trainingQueue.size} requests pending.`);
      }

      for (const [machineId, request] of this.trainingQueue.entries()) {
          const preparedData = await this.prepareTrainingData(request.machineId, request.referenceFileContent);

          if (preparedData) {
              this.logger.log(`Sufficient data found for machine ${machineId}. Starting training.`);
              this.machinePredictionData.set(machineId, preparedData.additionalDataMap);
              this.trainModel(request.machineId, preparedData);
              this.trainingQueue.delete(machineId); // Remove from queue after processing
          } else {
              this.logger.log(`Data for machine ${machineId} is still insufficient. Waiting...`);
              this.updatePredictionStatus(machineId, { lastPrediction: 'Waiting for sufficient data...' });
          }
      }
  }

  
  @Interval(20000)
  async handlePredictionInterval() {
    this.logger.log('Running prediction interval...');
    const allMachines = this.liveDataService.getLiveSensorDataWithHistory().machines;

    for (const machine of allMachines) {
      const status = this.machinePredictionStatuses.get(machine.id);
      if (status?.modelExists && !status?.isTraining) {
        this.logger.log(`Predicting for machine: ${machine.id}`);
            try {
                const latestData = this.liveDataService.getLatestSensorDataForMachine(machine.id, 60);
                if (Object.keys(latestData).length === 0) {
                    this.logger.warn(`Not enough recent data for machine ${machine.id} to make a prediction.`);
                    continue;
                }
                const result = await this.executePythonScript('predict', machine.id, latestData);
                if (result.status === 'success') {
                    const additionalData = this.machinePredictionData.get(machine.id)?.get(result.prediction);
                    this.updatePredictionStatus(machine.id, {
                        lastPrediction: result.prediction,
                        confidence: result.confidence,
                        lastPredictedAt: new Date(),
                        severity: additionalData?.severity || null,
                        advise: additionalData?.advise || null,
                        error_code: additionalData?.error_code || null,
                    });
                    this.logger.log(`Prediction for machine ${machine.id}: ${result.prediction} (Confidence: ${result.confidence})`);
                } else {
                    this.logger.error(`Prediction failed for machine ${machine.id}: ${result.message}`);
                    //this.updatePredictionStatus(machine.id, { lastPrediction: 'Prediction Failed' });
                }
            } catch (error) {
                this.logger.error(`Failed to make prediction for machine ${machine.id}: ${error.message}`);
                this.updatePredictionStatus(machine.id, { lastPrediction: 'Prediction Failed' });
            }
        } else if (status?.isTraining) {
          this.logger.log(`Skipping prediction for machine ${machine.id} because it is currently training.`);
        }
    }

    
  }
  
}


import { Controller, Get, Param } from '@nestjs/common';
import { MachineUseCases } from '../../application/use-cases/MachineUseCases';
import { Machine } from '../../domain/entities';

@Controller('api/machines') // This defines the base path for all routes in this controller
export class MachineController {
  constructor(private readonly machineUseCases: MachineUseCases) {}

  /**
   * Handles GET requests to /api/machines
   * Retrieves all machine entities from the database.
   * @returns A promise that resolves to an array of Machine entities.
   */
  @Get()
  async getAllMachines(): Promise<Machine[]> {
    return this.machineUseCases.getAllMachines();
  }

  /**
   * Handles GET requests to /api/machines/:id
   * Retrieves a single machine entity by its ID.
   * @param id The unique identifier of the machine from the URL parameter.
   * @returns A promise that resolves to the Machine entity or null if not found.
   */
  @Get(':id')
  async getMachineById(@Param('id') id: string): Promise<Machine | null> {
    return this.machineUseCases.getMachineById(id);
  }
}

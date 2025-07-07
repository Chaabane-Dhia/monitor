import { Injectable, Inject } from '@nestjs/common';
import { IMachineRepository } from '../ports/IMachineRepository';
import { MACHINE_REPOSITORY_TOKEN } from '../ports/injection.tokens';
import { Machine } from '../../domain/entities';

@Injectable()
export class MachineUseCases {
  constructor(
    @Inject(MACHINE_REPOSITORY_TOKEN) private machineRepo: IMachineRepository,
  ) {}

  
  async getAllMachines(): Promise<Machine[]> {
    return this.machineRepo.findAll();
  }

  
  async getMachineById(id: string): Promise<Machine | null> {
    return this.machineRepo.findById(id);
  }

  
  async getMachinesByFactoryId(factoryId: string): Promise<Machine[]> {
    return this.machineRepo.findByFactoryId(factoryId);
  }

  
  async saveMachine(machine: Machine): Promise<Machine> {
    return this.machineRepo.save(machine);
  }
}

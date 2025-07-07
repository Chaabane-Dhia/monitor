import { Controller, Get, Param } from '@nestjs/common';
import { FactoryUseCases } from '../../application/use-cases/FactoryUseCases';
import { Factory } from '../../domain/entities';

@Controller('api/factories') 
export class FactoryController {
  constructor(private readonly factoryUseCases: FactoryUseCases) {}

  @Get()
  async getAllFactories(): Promise<Factory[]> {
    return this.factoryUseCases.getAllFactories();
  }

  @Get(':id')
  async getFactoryById(@Param('id') id: string): Promise<Factory | null> {
    return this.factoryUseCases.getFactoryById(id);
  }
}

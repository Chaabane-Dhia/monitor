import { Injectable, Inject } from '@nestjs/common';
import { IFactoryRepository } from '../ports/IFactoryRepository';
import { FACTORY_REPOSITORY_TOKEN } from '../ports/injection.tokens';
import { Factory } from '../../domain/entities';

@Injectable()
export class FactoryUseCases {
  constructor(
    @Inject(FACTORY_REPOSITORY_TOKEN) private factoryRepo: IFactoryRepository,
  ) {}

 
  async getAllFactories(): Promise<Factory[]> {
    return this.factoryRepo.findAll();
  }

  
  async getFactoryById(id: string): Promise<Factory | null> {
    return this.factoryRepo.findById(id);
  }

  
  async saveFactory(factory: Factory): Promise<Factory> {
    return this.factoryRepo.save(factory);
  }
}

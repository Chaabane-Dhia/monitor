import { Factory } from '../../domain/entities';


export interface IFactoryRepository {
  
  findAll(): Promise<Factory[]>;

  
  findById(id: string): Promise<Factory | null>;


  save(factory: Factory): Promise<Factory>;
}
import { Machine } from '../../domain/entities';


export interface IMachineRepository {
 
  findAll(): Promise<Machine[]>;

  
  findByFactoryId(factoryId: string): Promise<Machine[]>;

  
  findById(id: string): Promise<Machine | null>;

  
  save(machine: Machine): Promise<Machine>;
}
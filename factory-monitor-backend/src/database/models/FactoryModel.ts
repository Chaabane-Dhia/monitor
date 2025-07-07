
import { Table, Column, Model, PrimaryKey, HasMany } from 'sequelize-typescript';
import { MachineModel } from './MachineModel'; // Import MachineModel for association
import { SensorModel } from './SensorModel';   // Import SensorModel for association
import { DataTypes } from 'sequelize';

export interface FactoryAttributes {
  id: string;
  name: string;
  greenEnergySensorId?: string | null;
}

export interface FactoryCreationAttributes extends Pick<FactoryAttributes, 'name'> {
  id?: string;
  greenEnergySensorId?: string | null;
}

@Table({
  tableName: 'factories',
  timestamps: false, // We manage timestamps manually or don't need them for these models
})
export class FactoryModel extends Model<FactoryAttributes, FactoryCreationAttributes> {
  @PrimaryKey
  @Column({
    type: DataTypes.STRING,
    allowNull: false,
  })
  declare id: string;

  @Column({
    type: DataTypes.STRING,
    allowNull: false,
  })
  declare name: string;

  @Column({
    field: 'green_energy_sensor_id', 
    type: DataTypes.STRING,
    allowNull: true,
  })
  declare greenEnergySensorId?: string | null;

  // Define one-to-many relationship: A Factory has many Machines
  @HasMany(() => MachineModel, 'factoryId')
  machines?: MachineModel[]; // This property will hold associated MachineModel instances

  // Define one-to-many relationship: A Factory can have many Sensors (e.g., factory-level sensors)
  @HasMany(() => SensorModel, 'factoryId')
  sensors?: SensorModel[]; // This property will hold associated SensorModel instances
}

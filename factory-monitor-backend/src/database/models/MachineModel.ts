import { Table, Column, Model, PrimaryKey, ForeignKey, BelongsTo, HasMany } from 'sequelize-typescript';
import { FactoryModel } from './FactoryModel'; 
import { SensorModel } from './SensorModel';   
import { DataTypes } from 'sequelize';

export interface MachineAttributes {
  id: string;
  name: string;
  factoryId: string;
}

export interface MachineCreationAttributes extends Pick<MachineAttributes, 'name' | 'factoryId'> {
  id?: string;
}

@Table({
  tableName: 'machines',
  timestamps: false,
})
export class MachineModel extends Model<MachineAttributes, MachineCreationAttributes> {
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

  // Define foreign key to FactoryModel
  @ForeignKey(() => FactoryModel)
  @Column({
    field: 'factory_id', // Database column name for the foreign key
    type: DataTypes.STRING,
    allowNull: false,
  })
  factoryId!: string; // Using '!' for definite assignment as it's required

  // Define many-to-one relationship: A Machine belongs to one Factory
  @BelongsTo(() => FactoryModel)
  factory?: FactoryModel; // This property will hold the associated FactoryModel instance

  // Define one-to-many relationship: A Machine has many Sensors
  @HasMany(() => SensorModel, 'machineId')
  sensors?: SensorModel[]; // This property will hold associated SensorModel instances
}

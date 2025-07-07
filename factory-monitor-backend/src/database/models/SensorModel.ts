import { Table, Column, Model, PrimaryKey, ForeignKey, BelongsTo, HasMany } from 'sequelize-typescript';
import { MachineModel } from './MachineModel'; // Import MachineModel for association
import { FactoryModel } from './FactoryModel'; // Import FactoryModel for association
import { SensorReadingModel } from './SensorReadingModel'; // Import SensorReadingModel for association
import { DataTypes } from 'sequelize';

export interface SensorAttributes {
  id: string;
  name: string;
  unit: string;
  type: string;
  minThreshold?: number | null;
  maxThreshold?: number | null;
  machineId?: string | null;
  factoryId: string;
  simulationIntervalSeconds: number;
}

export interface SensorCreationAttributes extends Pick<SensorAttributes, 'name' | 'unit' | 'type' | 'factoryId' | 'simulationIntervalSeconds'> {
  id?: string;
  minThreshold?: number | null;
  maxThreshold?: number | null;
  machineId?: string | null;
}

@Table({
  tableName: 'sensors',
  timestamps: false,
})
export class SensorModel extends Model<SensorAttributes, SensorCreationAttributes> {
  @PrimaryKey
  @Column({
    type: DataTypes.STRING,
    allowNull: false,
  })
  declare id: string;

  @Column({
    field: 'name',
    type: DataTypes.STRING,
    allowNull: false,
  })
  declare name: string;

  @Column({
    field: 'unit',
    type: DataTypes.STRING,
    allowNull: false,
  })
  declare unit: string;

  @Column({
    type: DataTypes.STRING,
    allowNull: false,
  })
  declare type: string;

  @Column({
    field: 'min_threshold',
    type: DataTypes.DECIMAL(10, 2), // Use DECIMAL for numerical precision
    allowNull: true
  })
  declare minThreshold?: number | null;

  @Column({
    field: 'max_threshold',
    type: DataTypes.DECIMAL(10, 2), // Use DECIMAL for numerical precision
    allowNull: true
  })
  declare maxThreshold?: number | null;

  // Define foreign key to MachineModel (optional, as some sensors are factory-level)
  @ForeignKey(() => MachineModel)
  @Column({
    field: 'machine_id', // Database column name
    type: DataTypes.STRING,
    allowNull: true // Allow null for factory-level sensors
  })
  declare machineId?: string | null;

  // Define many-to-one relationship: A Sensor optionally belongs to one Machine
  @BelongsTo(() => MachineModel)
  machine?: MachineModel;

  // Define foreign key to FactoryModel
  @ForeignKey(() => FactoryModel)
  @Column({
    field: 'factory_id', // Database column name
    type: DataTypes.STRING,
    allowNull: false,
  })
  factoryId!: string;

  // Define many-to-one relationship: A Sensor belongs to one Factory
  @BelongsTo(() => FactoryModel)
  factory?: FactoryModel;

  @Column({
    field: 'simulation_interval_seconds', // Database column name
    type: DataTypes.INTEGER,
    allowNull: false,
  })
  simulationIntervalSeconds!: number;

  // Define one-to-many relationship: A Sensor has many SensorReadings
  @HasMany(() => SensorReadingModel, 'sensorId')
  readings?: SensorReadingModel[]; // This property will hold associated SensorReadingModel instances
}

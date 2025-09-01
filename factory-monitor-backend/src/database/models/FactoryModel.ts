// src/database/models/FactoryModel.ts
import { Table, Column, Model, PrimaryKey, HasMany } from 'sequelize-typescript';
import { MachineModel } from './MachineModel';
import { SensorModel } from './SensorModel';
import { VehicleModel } from './VehicleModel'; // NEW: Import VehicleModel for association
import { DataTypes } from 'sequelize';

export interface FactoryAttributes {
  id: string;
  name: string;
  greenEnergySensorId?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  description?: string | null;
  imageUrl?: string | null;
  vehicleIds?: string[] | null;
}

export interface FactoryCreationAttributes extends Pick<FactoryAttributes, 'name'> {
  id?: string;
  greenEnergySensorId?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  description?: string | null;
  imageUrl?: string | null;
  vehicleIds?: string[] | null;
}

@Table({
  tableName: 'factories',
  timestamps: false,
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

  @Column({
    type: DataTypes.DOUBLE,
    allowNull: true,
  })
  declare latitude?: number | null;

  @Column({
    type: DataTypes.DOUBLE,
    allowNull: true,
  })
  declare longitude?: number | null;

  @Column({
    type: DataTypes.TEXT,
    allowNull: true,
  })
  declare description?: string | null;

  @Column({
    field: 'image_url',
    type: DataTypes.STRING,
    allowNull: true,
  })
  declare imageUrl?: string | null;

  @Column({
    field: 'vehicle_ids',
    type: DataTypes.ARRAY(DataTypes.STRING),
    allowNull: true,
  })
  declare vehicleIds?: string[] | null;

  @HasMany(() => MachineModel, 'factoryId')
  machines?: MachineModel[];

  @HasMany(() => SensorModel, 'factoryId')
  sensors?: SensorModel[];

  // NEW: Define one-to-many relationship: A Factory has many Vehicles
  @HasMany(() => VehicleModel, 'factoryId')
  vehicles?: VehicleModel[];
}
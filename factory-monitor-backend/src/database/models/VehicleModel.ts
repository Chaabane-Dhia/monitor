// src/database/models/VehicleModel.ts
import { Table, Column, Model, PrimaryKey, HasMany, ForeignKey, BelongsTo } from 'sequelize-typescript';
import { DataTypes } from 'sequelize';
import { MileageRecordModel } from './MileageRecordModel';
import { FactoryModel } from './FactoryModel';

export interface VehicleAttributes {
  id: string;
  name: string;
  number: string;
  gasConsumptionPerKm: number;
  factoryId: string;
}

export interface VehicleCreationAttributes extends Omit<VehicleAttributes, 'id'> {
  id?: string;
}

@Table({
  tableName: 'vehicles',
  timestamps: false,
})
export class VehicleModel extends Model<VehicleAttributes, VehicleCreationAttributes> {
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
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
  })
  declare number: string;

  @Column({
    field: 'gas_consumption_per_km',
    type: DataTypes.DOUBLE,
    allowNull: false,
  })
  declare gasConsumptionPerKm: number;

  @ForeignKey(() => FactoryModel)
  @Column({
    field: 'factory_id',
    type: DataTypes.STRING,
    allowNull: false,
  })
  declare factoryId: string;

  @BelongsTo(() => FactoryModel, 'factoryId')
  declare factory: FactoryModel;

  @HasMany(() => MileageRecordModel, 'vehicleId')
  declare mileageRecords: MileageRecordModel[];
}
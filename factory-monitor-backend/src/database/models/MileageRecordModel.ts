// src/database/models/MileageRecordModel.ts
import { Table, Column, Model, ForeignKey, BelongsTo } from 'sequelize-typescript';
import { DataTypes } from 'sequelize';
import { VehicleModel } from './VehicleModel';

export interface MileageRecordAttributes {
  id?: number;
  distance: number;
  date: Date;
  operator: string;
  vehicleId: string;
}

export interface MileageRecordCreationAttributes extends Omit<MileageRecordAttributes, 'id'> {}

@Table({
  tableName: 'mileage_records',
  timestamps: false,
})
export class MileageRecordModel extends Model<MileageRecordAttributes, MileageRecordCreationAttributes> {
  @Column({
    type: DataTypes.INTEGER,
    autoIncrement: true,
    primaryKey: true,
  })
  declare id: number;

  @Column({
    type: DataTypes.DOUBLE,
    allowNull: false,
  })
  declare distance: number;

  @Column({
    type: DataTypes.DATE,
    allowNull: false,
  })
  declare date: Date;

  @Column({
    type: DataTypes.STRING,
    allowNull: false,
  })
  declare operator: string;

  @ForeignKey(() => VehicleModel)
  @Column({
    field: 'vehicle_id',
    type: DataTypes.STRING,
    allowNull: false,
  })
  declare vehicleId: string;

  @BelongsTo(() => VehicleModel, 'vehicleId')
  declare vehicle: VehicleModel;
}
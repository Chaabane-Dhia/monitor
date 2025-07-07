import { Table, Column, Model, PrimaryKey, ForeignKey, BelongsTo } from 'sequelize-typescript';
import { SensorModel } from './SensorModel'; // Import SensorModel for association
import { DataTypes } from 'sequelize';

export interface SensorReadingAttributes {
  id?: number;
  sensorId: string;
  value: number;
  timestamp: Date;
}

export interface SensorReadingCreationAttributes extends Pick<SensorReadingAttributes, 'sensorId' | 'value'> {
  id?: number;
  timestamp?: Date; // Make timestamp optional for creation, default to NOW() in DB
}

@Table({
  tableName: 'sensor_readings',
  timestamps: false, // We'll manage timestamp manually with a default value
})
export class SensorReadingModel extends Model<SensorReadingAttributes, SensorReadingCreationAttributes> {
  @PrimaryKey
  @Column({
    type: DataTypes.INTEGER,
    autoIncrement: true, // Auto-incrementing primary key
    allowNull: false,
  })
  declare id: number;


  @ForeignKey(() => SensorModel)
  @Column({
    field: 'sensor_id', // Database column name
    type: DataTypes.STRING,
    allowNull: false,
  })
  declare sensorId: string;

  // Define many-to-one relationship: A SensorReading belongs to one Sensor
  @BelongsTo(() => SensorModel)
  sensor?: SensorModel; // This property will hold the associated SensorModel instance

  @Column({
    type: DataTypes.DECIMAL(10, 2), // Store as DECIMAL for numerical precision
    allowNull: false,
  })
  declare value: number;

  @Column({
    type: DataTypes.DATE, // Use DATE for timestamp
    allowNull: false,
    defaultValue: DataTypes.NOW, // Set default value to current timestamp
  })
  declare timestamp: Date;
}

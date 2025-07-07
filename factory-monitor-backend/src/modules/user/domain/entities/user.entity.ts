// src/modules/user/domain/entities/user.entity.ts
import { Column, Model, PrimaryKey, Table } from 'sequelize-typescript';
import { Optional } from 'sequelize'; // Import Optional

// Define an interface for attributes that are optional during creation
interface UserCreationAttributes extends Optional<User, 'id'> {} // Assuming 'id' is auto-generated or optional on creation

@Table({
  tableName: 'users', // Assuming your user table is named 'users'
  timestamps: false, // Keep this as 'false' if your 'users' table does not have 'createdAt'/'updatedAt' columns
})
export class User extends Model<User, UserCreationAttributes> { // ADD GENERIC TYPES HERE
  @PrimaryKey
  @Column
  declare id: string; // Use 'declare' for properties inherited from Model

  @Column
  name!: string; // Use '!' for non-nullable properties

  @Column
  email!: string;

  @Column
  password!: string;
}
import { DataTypes } from 'sequelize';
import { getDatabase } from '../config/database.js';

const sequelize = getDatabase();

export const Category = sequelize.define('Category', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
  },
  nameAr: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  type: {
    type: DataTypes.ENUM('service', 'product', 'expense'),
    defaultValue: 'service',
  },
  icon: {
    type: DataTypes.STRING,
    defaultValue: 'Scissors',
  },
  description: {
    type: DataTypes.STRING,
    allowNull: true,
  },
});

export default Category;

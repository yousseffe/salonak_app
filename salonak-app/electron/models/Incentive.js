import { DataTypes } from 'sequelize';
import { getDatabase } from '../config/database.js';

const sequelize = getDatabase();

export const Incentive = sequelize.define('Incentive', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  employeeId: {
    type: DataTypes.UUID,
    allowNull: false,
    // Foreign key removed for safer database restore
  },
  month: {
    type: DataTypes.STRING, // YYYY-MM
    allowNull: false,
  },
  amount: {
    type: DataTypes.FLOAT,
    defaultValue: 0,
  },
  type: {
    type: DataTypes.ENUM('commitment', 'peak-days', 'overtime', 'holiday-overtime', 'other'),
    defaultValue: 'other',
  },
  description: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  overtimeMinutes: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    allowNull: true,
  },
  calculationDetails: {
    type: DataTypes.JSON,
    allowNull: true,
  },
  isAutoCalculated: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
  }
});

export default Incentive;

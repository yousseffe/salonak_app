import { DataTypes } from 'sequelize';
import { getDatabase } from '../config/database.js';

const TABLES = [
  'FingerprintDevice',
  'FingerprintEmployeeMapping',
  'FingerprintEvent',
];

export async function migrateFingerprintSystem() {
  const sequelize = getDatabase();
  const queryInterface = sequelize.getQueryInterface();
  const existingTables = await queryInterface.showAllTables();

  const { FingerprintDevice } = await import('../models/FingerprintDevice.js');
  const { FingerprintEmployeeMapping } = await import('../models/FingerprintEmployeeMapping.js');
  const { FingerprintEvent } = await import('../models/FingerprintEvent.js');

  await FingerprintDevice.sync({ force: false, alter: false });
  await FingerprintEmployeeMapping.sync({ force: false, alter: false });
  await FingerprintEvent.sync({ force: false, alter: false });

  const deviceColumns = await queryInterface.describeTable('FingerprintDevice');
  if (!deviceColumns.duplicateWindowSeconds) {
    await queryInterface.addColumn('FingerprintDevice', 'duplicateWindowSeconds', {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 60,
    });
  }

  if (existingTables.includes('Attendance')) {
    const attendanceColumns = await queryInterface.describeTable('Attendance');
    const sourceColumns = {
      checkInSource: { type: DataTypes.STRING, allowNull: true },
      checkOutSource: { type: DataTypes.STRING, allowNull: true },
      checkInSourceEventId: { type: DataTypes.UUID, allowNull: true },
      checkOutSourceEventId: { type: DataTypes.UUID, allowNull: true },
    };
    for (const [column, definition] of Object.entries(sourceColumns)) {
      if (!attendanceColumns[column]) {
        await queryInterface.addColumn('Attendance', column, definition);
      }
    }
  }

  return { created: !TABLES.every((table) => existingTables.includes(table)) };
}

export default migrateFingerprintSystem;

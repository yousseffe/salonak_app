import { app } from 'electron';
import path from 'path';
import fs from 'fs';
import sqlite3 from 'sqlite3';
import { Sequelize } from 'sequelize';
import { getDatabase } from '../config/database.js';
import { toLocalDateString } from '../utils/localDate.js';

const AUTO_BACKUPS_TO_KEEP = 14;
const AUTO_BACKUP_NAME = /^auto-\d{4}-\d{2}-\d{2}\.sqlite$/;
const REQUIRED_TABLES = ['Account', 'Employee', 'Invoice'];

class BackupService {
  getAutoBackupDir() {
    return path.join(app.getPath('userData'), 'auto-backups');
  }

  /** One copy per calendar day; only the newest AUTO_BACKUPS_TO_KEEP are kept. */
  async createDailyBackup() {
    const dir = this.getAutoBackupDir();
    await fs.promises.mkdir(dir, { recursive: true });
    const target = path.join(dir, `auto-${toLocalDateString()}.sqlite`);

    if (!fs.existsSync(target)) {
      // Write under another name so a crash never leaves a half backup behind.
      const partial = `${target}.partial`;
      await fs.promises.rm(partial, { force: true });
      await this.createBackup(partial);
      await fs.promises.rename(partial, target);
    }

    const names = (await fs.promises.readdir(dir)).filter((name) => AUTO_BACKUP_NAME.test(name)).sort();
    for (const name of names.slice(0, -AUTO_BACKUPS_TO_KEEP)) {
      await fs.promises.rm(path.join(dir, name), { force: true });
    }
    return target;
  }

  startDailyBackups() {
    const run = () => this.createDailyBackup()
      .catch((error) => console.error('Automatic backup failed:', error.message));
    run();
    setInterval(run, 60 * 60 * 1000).unref?.();
  }

  /** Throws unless the file is a healthy database of this program. */
  async verifyBackupFile(filePath) {
    const candidate = new Sequelize({
      dialect: 'sqlite',
      storage: filePath,
      logging: false,
      dialectOptions: { mode: sqlite3.OPEN_READONLY },
    });
    try {
      const [check] = await candidate.query('PRAGMA integrity_check');
      if (check[0]?.integrity_check !== 'ok') throw new Error('integrity check failed');
      const [tables] = await candidate.query("SELECT name FROM sqlite_master WHERE type = 'table'");
      const names = new Set(tables.map((table) => table.name));
      if (!REQUIRED_TABLES.every((name) => names.has(name))) throw new Error('required tables are missing');
    } catch (error) {
      throw new Error(`الملف ده مش نسخة احتياطية سليمة للبرنامج (${error.message})`);
    } finally {
      await candidate.close().catch(() => {});
    }
  }

  
  /**
   * Get current database path
   */
  getDbPath() {
    return path.join(app.getPath('userData'), 'barber_system.sqlite');
  }

  /**
   * Create a safe backup using SQLite VACUUM INTO
   * This works even while the database is active (WAL mode friendly)
   */
  async createBackup(destinationPath) {
    const sequelize = getDatabase();
    
    try {
      // Escape single quotes in path for SQL query
      const safePath = destinationPath.replace(/'/g, "''");
      
      // VACUUM INTO is the safest way to backup a live SQLite db
      await sequelize.query(`VACUUM INTO '${safePath}'`);
      
      return { success: true, path: destinationPath };
    } catch (error) {
      console.error('Backup failed:', error);
      throw new Error(`Backup failed: ${error.message}`);
    }
  }

  /**
   * Restore database from backup file
   * ⚠️ DANGER: This overwrites current data and restarts the app
   */
  async restoreBackup(sourcePath) {
    const dbPath = this.getDbPath();
    const sequelize = getDatabase();
    
    try {
      // 1. Verify source file exists and is valid
      if (!fs.existsSync(sourcePath)) {
        throw new Error('Backup file not found');
      }

      // Check file size (basic validation)
      const stats = fs.statSync(sourcePath);
      if (stats.size === 0) {
        throw new Error('Backup file is empty');
      }

      await this.verifyBackupFile(sourcePath);

      // Keep what is about to be replaced, in case the wrong file was picked.
      await fs.promises.mkdir(this.getAutoBackupDir(), { recursive: true });
      await this.createBackup(path.join(this.getAutoBackupDir(), `before-restore-${Date.now()}.sqlite`));

      // 2. Close database connection to release file lock
      await sequelize.close();
      
      // 3. Replace database file
      // We use copyFile instead of rename to keep the backup file
      await fs.promises.copyFile(sourcePath, dbPath);
      
      // 4. Restart application to reload everything cleanly
      app.relaunch();
      app.exit(0);
      
      return { success: true };
    } catch (error) {
       console.error('Restore failed:', error);
       // Attempt to reconnect if restore failed, so app doesn't crash completely 
       // (though state might be unstable if connection was closed)
       throw new Error(`Restore failed: ${error.message}`);
    }
  }
}

export const backupService = new BackupService();

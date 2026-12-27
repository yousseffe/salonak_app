import { app } from "electron";
import path from "path";
import fs from "fs";
import { Sequelize } from "sequelize";

let sequelize = null;

export const connectDatabase = async () => {
  if (sequelize) return sequelize;

  const userDataPath = app.getPath("userData");
  const dbPath = path.join(userDataPath, "barber_system.sqlite");

  // Check if DB exists, if not try to copy from resources
  if (!fs.existsSync(dbPath)) {
    try {
      // In production, resources are in process.resourcesPath
      // In dev, we can look in the project root/resources
      let initialDbPath = process.resourcesPath
        ? path.join(process.resourcesPath, "initial.sqlite")
        : null;

      if (!initialDbPath || !fs.existsSync(initialDbPath)) {
        // Dev fallback
        initialDbPath = path.join(process.cwd(), "resources", "initial.sqlite");
      }

      if (fs.existsSync(initialDbPath)) {
        console.log(`📂 Initializing database from: ${initialDbPath}`);
        fs.copyFileSync(initialDbPath, dbPath);
        console.log("✅ Database pre-populated successfully.");
      }
    } catch (error) {
      console.error("Failed to copy initial database:", error);
    }
  }

  console.log(`💾 Connecting to SQLite database at: ${dbPath}`);

  sequelize = new Sequelize({
    dialect: "sqlite",
    storage: dbPath,
    logging: false, // Set to console.log to see SQL queries
    define: {
      timestamps: true, // Adds createdAt and updatedAt to all models
      freezeTableName: true, // Prevents Sequelize from pluralizing table names
    },
  });

  try {
    await sequelize.authenticate();
    console.log("✅ Database connection established successfully.");

    // Sync moved to separate function to allow models to load first
    // await sequelize.sync({ alter: true });

    return sequelize;
  } catch (error) {
    console.error("❌ Unable to connect to the database:", error);
    throw error;
  }
};

export const syncDatabase = async () => {
  if (!sequelize) {
    throw new Error("Database not initialized. Call connectDatabase() first.");
  }
  try {
    // Attempt to add new columns to existing tables
    try {
      await sequelize.query('ALTER TABLE Product ADD COLUMN lowStockThreshold INTEGER DEFAULT 5');
      console.log("✅ Added lowStockThreshold column to Product table.");
    } catch (e) {
      // Ignore if column already exists
    }

    // Use safe sync without alter to prevent data loss
    // Models will be created if they don't exist, but existing tables won't be modified
    await sequelize.sync({ force: false, alter: false });
    console.log("✅ Database synchronized.");
  } catch (error) {
    console.error("❌ Failed to synchronize database:", error);
    console.log("⚠️ Database sync failed. This might be due to schema changes.");
    console.log("💡 Please run migrations manually or check the database structure.");
    
    // Don't auto-delete the database - preserve user data!
    // Just log the error and continue
    console.log("⚠️ Continuing with existing database structure...");
  }
};

export const getDatabase = () => {
  if (!sequelize) {
    throw new Error("Database not initialized. Call connectDatabase() first.");
  }
  return sequelize;
};

export const closeDatabase = async () => {
  if (sequelize) {
    try {
      await sequelize.close();
      console.log("✅ Database connection closed.");
    } catch (err) {
      console.error("❌ Error closing database:", err.message);
    } finally {
      sequelize = null;
    }
  }
};

export default { connectDatabase, syncDatabase, getDatabase, closeDatabase };

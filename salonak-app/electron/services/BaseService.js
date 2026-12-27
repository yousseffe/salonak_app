import { Op } from 'sequelize';

export class BaseService {
  constructor(model) {
    this.model = model;
  }

  /**
   * Get all documents with pagination and sorting
   */
  async getAll(options = {}) {
    const { 
      skip = 0, 
      limit = 10, 
      where = {}, 
      order = [['createdAt', 'DESC']] 
    } = options;

    const items = await this.model.findAll({
      where,
      order,
      offset: skip,
      limit,
    });

    return items.map(item => item.get({ plain: true }));
  }

  /**
   * Count documents with filter
   */
  async count(where = {}) {
    return this.model.count({ where });
  }

  /**
   * Get document by ID
   */
  async getById(id) {
    const item = await this.model.findByPk(id);
    return item ? item.get({ plain: true }) : null;
  }

  /**
   * Create document
   */
  async create(data) {
    const result = await this.model.create(data);
    return result.get({ plain: true });
  }

  /**
   * Update document
   */
  async update(id, data) {
    const record = await this.model.findByPk(id);
    if (!record) return null;
    
    await record.update(data);
    return record.get({ plain: true });
  }

  /**
   * Delete document
   */
  async delete(id) {
    const record = await this.model.findByPk(id);
    if (!record) return null;
    
    await record.destroy();
    return true;
  }
}

export default BaseService;

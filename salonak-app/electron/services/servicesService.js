import { Service } from '../models/Service.js';
import { BaseService } from './BaseService.js';

class ServicesService extends BaseService {
  constructor() {
    super(Service);
  }

  async getAll(query = {}) {
    const where = { isActive: true };
    
    if (query && query.category) {
      where.category = query.category;
    }

    return this.model.findAll({
      where,
      order: [['createdAt', 'DESC']],
      raw: true
    });
  }
}

export const servicesService = new ServicesService();

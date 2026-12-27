import { Category } from '../models/Category.js';
import { BaseService } from './BaseService.js';

class CategoryService extends BaseService {
  constructor() {
    super(Category);
  }

  async getAll() {
    return this.model.findAll({
      order: [['name', 'ASC']],
      raw: true
    });
  }
}

export const categoryService = new CategoryService();

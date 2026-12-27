import { Op } from 'sequelize';
import { Product } from '../models/Product.js';
import { BaseService } from './BaseService.js';
import { APIError } from '../ipc/utils/errorHandler.js';

class ProductService extends BaseService {
  constructor() {
    super(Product);
  }

  async getAll(options = {}) {
    const {
      skip = 0,
      limit = 10,
      search,
      category,
      minPrice,
      maxPrice,
      inStock,
    } = options;

    const where = { isActive: true };

    if (search) {
      where[Op.or] = [
        { name: { [Op.like]: `%${search}%` } },
        { description: { [Op.like]: `%${search}%` } },
      ];
    }

    if (category) where.category = category;

    if (minPrice !== undefined || maxPrice !== undefined) {
      where.price = {};
      if (minPrice !== undefined) where.price[Op.gte] = minPrice;
      if (maxPrice !== undefined) where.price[Op.lte] = maxPrice;
    }

    if (inStock) {
      where.stock = { [Op.gt]: 0 };
    }

    return super.getAll({ where, skip, limit });
  }

  async decreaseStock(productId, quantity, transaction = null) {
    const options = transaction ? { transaction } : {};
    const product = await this.model.findByPk(productId, options);
    if (!product) throw new APIError('Product not found', 404);

    if (product.stock < quantity) {
      throw new APIError('Insufficient stock', 400);
    }

    await product.decrement('stock', { by: quantity, ...options });
    return product.reload(options);
  }

  async increaseStock(productId, quantity, transaction = null) {
    const options = transaction ? { transaction } : {};
    const product = await this.model.findByPk(productId, options);
    if (!product) throw new APIError('Product not found', 404);

    await product.increment('stock', { by: quantity, ...options });
    return product.reload(options);
  }

  async count(options = {}) {
    const { search, category, inStock } = options;
    const where = { isActive: true };

    if (search) {
      where[Op.or] = [
        { name: { [Op.like]: `%${search}%` } },
      ];
    }
    if (category) where.category = category;
    if (inStock) where.stock = { [Op.gt]: 0 };

    return super.count(where);
  }
}

export const productService = new ProductService();

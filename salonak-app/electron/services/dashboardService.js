import { Op, Sequelize } from 'sequelize';
import { Invoice } from '../models/Invoice.js';
import { Expense } from '../models/Expense.js';
import { Customer } from '../models/Customer.js';
import { Product } from '../models/Product.js';
import { expenseService } from './expenseService.js';

class DashboardService {
  async getStats() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Calculate today's revenue
    // FIX BUG-028: استبعاد الفواتير المسودة من حساب الإيرادات
    const dailyRevenue = await Invoice.findAll({
      where: {
        createdAt: { [Op.gte]: today },
        isVoided: false,
        isDraft: false,
      },
      attributes: [
        [Sequelize.fn('SUM', Sequelize.col('total')), 'totalRevenue'],
        [Sequelize.fn('COUNT', Sequelize.col('id')), 'invoiceCount']
      ],
      raw: true
    });

    const totalRevenue = dailyRevenue[0]?.totalRevenue || 0;
    const invoiceCount = dailyRevenue[0]?.invoiceCount || 0;

    // Get total expenses today
    const dailyExpenses = await Expense.findAll({
      where: {
        date: { [Op.gte]: today },
      },
      attributes: [
        [Sequelize.fn('SUM', Sequelize.col('amount')), 'totalExpenses']
      ],
      raw: true
    });

    const totalExpenses = dailyExpenses[0]?.totalExpenses || 0;

    // Get counts
    const [customerCount, productCount, topCustomers, topProducts, recentInvoices] =
      await Promise.all([
        Customer.count({ where: { isActive: true } }),
        Product.count({ where: { isActive: true } }),
        Customer.findAll({
          where: { isActive: true },
          order: [['totalSpent', 'DESC']],
          limit: 5,
          raw: true
        }),
        Product.findAll({
          where: { isActive: true },
          order: [['stock', 'DESC']],
          limit: 5,
          raw: true
        }),
        Invoice.findAll({
          where: { isVoided: false },
          order: [['createdAt', 'DESC']],
          limit: 10,
          raw: true
        }),
      ]);

    // Get expense breakdown
    const expensesBreakdown = await expenseService.getSummary({
      startDate: today.toISOString(),
    });

    // ==========================================
    // DETAILED SALES stats (Products vs Services)
    // ==========================================
    const productsMap = await Product.findAll({ 
        attributes: ['id', 'costPrice'], 
        raw: true 
    }).then(rows => new Map(rows.map(p => [p.id, p.costPrice])));

    const detailedStats = {
      products: { revenue: 0, cost: 0, commission: 0, profit: 0, count: 0 },
      services: { revenue: 0, cost: 0, commission: 0, profit: 0, count: 0 }
    };

    const todayServiceDetails = []; // To store detailed breakdown of services
    const todayProductDetails = []; // To store detailed breakdown of products

    // Fetch full invoices to get items
    // Optimization: We could reuse `dailyRevenue` query if we fetched items there, but it was an aggregate.
    // FIX BUG-028: استبعاد الفواتير المسودة
    const todaysInvoices = await Invoice.findAll({
      where: {
        createdAt: { [Op.gte]: today },
        isVoided: false,
        isDraft: false,
      },
      order: [['createdAt', 'DESC']]
    });

    todaysInvoices.forEach(inv => {
      const items = inv.items || [];
      items.forEach(item => {
        const qty = Number(item.quantity) || 1;
        const price = Number(item.price) || 0;
        const total = price * qty;
        const commission = Number(item.commissionAmount) || 0;

        if (item.type === 'product') {
          // Use current cost price as fallback if not in item snapshot (it usually isn't)
          // Ideally snapshot should have costPriceAtSale
          const unitCost = productsMap.get(item.productId) || 0;
          const totalCost = unitCost * qty;

          detailedStats.products.revenue += total;
          detailedStats.products.cost += totalCost;
          detailedStats.products.commission += commission;
          detailedStats.products.count += qty;

          // Add to detailed product list
          todayProductDetails.push({
            invoiceId: inv.id,
            invoiceNumber: inv.invoiceNumber,
            customerName: inv.customerName || 'Zobon',
            productName: item.name,
            quantity: qty,
            price: total,
            cost: totalCost,
            profit: total - totalCost - commission,
            employeeName: item.employeeName || 'Unknown',
            commission: commission,
            time: inv.createdAt
          });

        } else if (item.type === 'service') {
          detailedStats.services.revenue += total;
          detailedStats.services.commission += commission;
          detailedStats.services.count += qty;
          
          // Add to detailed list
          todayServiceDetails.push({
            invoiceId: inv.id,
            invoiceNumber: inv.invoiceNumber,
            customerName: inv.customerName || 'Zobon',
            serviceName: item.name,
            price: total,
            employeeName: item.employeeName || 'Unknown', // Need to make sure employeeName is populated in items snapshot
            commission: commission,
            time: inv.createdAt
          });
        }
      });
    });

    detailedStats.products.profit = detailedStats.products.revenue - detailedStats.products.cost - detailedStats.products.commission;
    detailedStats.services.profit = detailedStats.services.revenue - detailedStats.services.commission; // Service cost assumed 0 for now

    // FIX BUG-020: حساب الربح الصافي بخصم العمولات
    const totalCommissions = detailedStats.products.commission + detailedStats.services.commission;
    const totalProductCost = detailedStats.products.cost;

    return {
      totalRevenue,
      totalExpenses,
      netProfit: totalRevenue - totalExpenses - totalCommissions - totalProductCost,
      invoiceCount,
      customerCount,
      productCount,
      topCustomers,
      topProducts,
      recentInvoices,
      expensesBreakdown,
      detailedStats, 
      todayServiceDetails,
      todayProductDetails,
    };
  }
}

export const dashboardService = new DashboardService();

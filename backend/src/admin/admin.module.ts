import { Module, Injectable, Controller, Get, UseGuards } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { JwtAuthGuard } from '../auth/auth.guards';
import { RolesGuard, Roles } from '../auth/auth.guards';

@Injectable()
export class AdminService {
  constructor(@InjectDataSource() private ds: DataSource) {}

  async getSalesMetrics() {
    const [today] = await this.ds.query(
      `SELECT COALESCE(SUM(total_ils),0) AS revenue, COUNT(*) AS orders
       FROM orders WHERE DATE(created_at) = CURRENT_DATE`,
    );
    const [month] = await this.ds.query(
      `SELECT COALESCE(SUM(total_ils),0) AS revenue, COUNT(*) AS orders
       FROM orders WHERE created_at >= date_trunc('month', NOW())`,
    );
    const [totUsers] = await this.ds.query(`SELECT COUNT(*) AS total FROM users`);
    const [avg] = await this.ds.query(
      `SELECT COALESCE(AVG(total_ils),74.6) AS avg FROM orders WHERE DATE(created_at) = CURRENT_DATE`,
    );
    const recentOrders = await this.ds.query(
      `SELECT o.id, o.status, o.total_ils, o.created_at, u.email
       FROM orders o JOIN users u ON u.id = o.user_id
       ORDER BY o.created_at DESC LIMIT 20`,
    );
    const lowStock = await this.ds.query(
      `SELECT p.id, p.sku, p.stock_qty, p.low_stock_threshold
       FROM products p
       WHERE p.stock_qty <= p.low_stock_threshold AND p.is_active = true
       ORDER BY p.stock_qty ASC`,
    );
    const statusBreakdown = await this.ds.query(
      `SELECT status, COUNT(*) AS count FROM orders GROUP BY status`,
    );
    return {
      today: {
        revenue: Number(today.revenue),
        orders: Number(today.orders),
        avgOrder: Number(avg.avg).toFixed(1),
      },
      month: { revenue: Number(month.revenue), orders: Number(month.orders) },
      totalCustomers: Number(totUsers.total),
      recentOrders,
      lowStock,
      statusBreakdown,
    };
  }

  getAllOrders() {
    return this.ds.query(
      `SELECT o.id, o.status, o.total_ils, o.created_at, u.email, u.first_name
       FROM orders o JOIN users u ON u.id = o.user_id
       ORDER BY o.created_at DESC LIMIT 200`,
    );
  }

  getAllUsers() {
    return this.ds.query(
      `SELECT id, email, first_name, last_name, role, loyalty_points, is_active, created_at
       FROM users ORDER BY created_at DESC`,
    );
  }

  getInventory() {
    return this.ds.query(
      `SELECT p.id, p.sku, p.stock_qty, p.low_stock_threshold, p.price_ils, p.is_active
       FROM products p ORDER BY p.stock_qty ASC`,
    );
  }
}

@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('super_admin', 'inventory', 'support')
export class AdminController {
  constructor(private svc: AdminService) {}

  @Get('metrics')
  metrics() { return this.svc.getSalesMetrics(); }

  @Get('orders')
  orders() { return this.svc.getAllOrders(); }

  @Get('users')
  @Roles('super_admin')
  users() { return this.svc.getAllUsers(); }

  @Get('inventory')
  inventory() { return this.svc.getInventory(); }
}

@Module({ providers: [AdminService], controllers: [AdminController] })
export class AdminModule {}

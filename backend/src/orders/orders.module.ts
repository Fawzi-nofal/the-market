import { Module, Injectable, NotFoundException, BadRequestException, ForbiddenException, Controller, Get, Post, Patch, Body, Param, Request, UseGuards } from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn, OneToMany } from 'typeorm';
import { JwtAuthGuard } from '../auth/auth.guards';
import { RolesGuard, Roles } from '../auth/auth.guards';
import { CacheService } from '../cache/cache.module';

@Entity('orders')
export class Order {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'user_id' }) userId: string;
  @Column({ name: 'address_id', nullable: true }) addressId: string;
  @Column({ name: 'coupon_id', nullable: true }) couponId: string;
  @Column({ default: 'pending' }) status: string;
  @Column({ name: 'subtotal_ils', type: 'numeric' }) subtotalIls: number;
  @Column({ name: 'discount_ils', type: 'numeric', default: 0 }) discountIls: number;
  @Column({ name: 'delivery_fee_ils', type: 'numeric', default: 0 }) deliveryFeeIls: number;
  @Column({ name: 'total_ils', type: 'numeric' }) totalIls: number;
  @Column({ default: 'ILS' }) currency: string;
  @Column({ name: 'delivery_slot_start', nullable: true }) deliverySlotStart: Date;
  @Column({ name: 'delivery_slot_end', nullable: true }) deliverySlotEnd: Date;
  @Column({ nullable: true }) notes: string;
  @CreateDateColumn({ name: 'created_at' }) createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at' }) updatedAt: Date;
  items?: any[];
}

@Entity('order_items')
export class OrderItem {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'order_id' }) orderId: string;
  @Column({ name: 'product_id' }) productId: string;
  @Column() quantity: number;
  @Column({ name: 'unit_price', type: 'numeric' }) unitPrice: number;
}

const FREE_DELIVERY = 80;
const DELIVERY_FEE = 15;

@Injectable()
export class OrdersService {
  constructor(
    @InjectRepository(Order) private orderRepo: Repository<Order>,
    @InjectRepository(OrderItem) private itemRepo: Repository<OrderItem>,
    private cache: CacheService,
    private ds: DataSource,
  ) {}

  async create(body: any, userId: string) {
    return this.ds.transaction(async (em) => {
      const items = body.items ?? [];
      let subtotal = 0;
      const orderItems: any[] = [];
      for (const item of items) {
        const p = await em.query('SELECT * FROM products WHERE id = $1 AND is_active = true', [item.productId]);
        if (!p.length) throw new NotFoundException(`Product ${item.productId} not found`);
        const product = p[0];
        if (product.stock_qty < item.quantity) throw new BadRequestException('Insufficient stock');
        const price = parseFloat(product.price_ils);
        subtotal += price * item.quantity;
        orderItems.push({ productId: item.productId, quantity: item.quantity, unitPrice: price });
        await em.query('UPDATE products SET stock_qty = stock_qty - $1 WHERE id = $2', [item.quantity, item.productId]);
      }
      let discountIls = 0;
      let couponId: string | null = null;
      if (body.couponCode) {
        const [coupon] = await em.query("SELECT * FROM coupons WHERE code = $1 AND is_active = true", [body.couponCode]);
        if (coupon && (!coupon.expires_at || new Date(coupon.expires_at) > new Date()) && (!coupon.usage_limit || coupon.used_count < coupon.usage_limit) && subtotal >= parseFloat(coupon.min_order_ils)) {
          discountIls = coupon.type === 'percent' ? subtotal * parseFloat(coupon.value) / 100 : parseFloat(coupon.value);
          couponId = coupon.id;
          await em.query('UPDATE coupons SET used_count = used_count + 1 WHERE id = $1', [coupon.id]);
        }
      }
      const deliveryFee = (subtotal - discountIls) >= FREE_DELIVERY ? 0 : DELIVERY_FEE;
      const total = subtotal - discountIls + deliveryFee;
      const [order] = await em.query(
        'INSERT INTO orders (user_id, coupon_id, subtotal_ils, discount_ils, delivery_fee_ils, total_ils, delivery_slot_start, delivery_slot_end, notes) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *',
        [userId, couponId, subtotal, discountIls, deliveryFee, total, body.deliverySlotStart || null, body.deliverySlotEnd || null, body.notes || null]
      );
      for (const item of orderItems) {
        await em.query('INSERT INTO order_items (order_id, product_id, quantity, unit_price) VALUES ($1,$2,$3,$4)', [order.id, item.productId, item.quantity, item.unitPrice]);
      }
      const points = Math.floor(total * 0.5);
      await em.query('UPDATE users SET loyalty_points = loyalty_points + $1 WHERE id = $2', [points, userId]);
      await this.cache.clearCart(userId);
      return { ...order, items: orderItems, pointsEarned: points };
    });
  }

  async findByUser(userId: string) {
    const orders = await this.orderRepo.find({ where: { userId }, order: { createdAt: 'DESC' } });
    const result = await Promise.all(orders.map(async (o) => {
      const items = await this.itemRepo.find({ where: { orderId: o.id } });
      return { ...o, totalIls: Number(o.totalIls), items };
    }));
    return result;
  }

  async findOne(id: string, userId: string) {
    const order = await this.orderRepo.findOne({ where: { id } });
    if (!order) throw new NotFoundException('Order not found');
    if (order.userId !== userId) throw new ForbiddenException();
    const items = await this.itemRepo.find({ where: { orderId: id } });
    return { ...order, totalIls: Number(order.totalIls), items };
  }

  async updateStatus(id: string, status: string) {
    const valid = ['pending','paid','packing','shipped','delivered','cancelled'];
    if (!valid.includes(status)) throw new Error('Invalid status');
    await this.orderRepo.update(id, { status });
    return this.orderRepo.findOne({ where: { id } });
  }

  async findAll() {
    const orders = await this.orderRepo.find({ order: { createdAt: 'DESC' }, take: 100 });
    return orders.map((o) => ({ ...o, totalIls: Number(o.totalIls) }));
  }
}

@UseGuards(JwtAuthGuard)
@Controller('orders')
export class OrdersController {
  constructor(private svc: OrdersService) {}
  @Post() create(@Body() body: any, @Request() req: any) { return this.svc.create(body, req.user.sub); }
  @Get() findAll(@Request() req: any) { return this.svc.findByUser(req.user.sub); }
  @Get(':id') findOne(@Param('id') id: string, @Request() req: any) { return this.svc.findOne(id, req.user.sub); }
  @UseGuards(RolesGuard) @Roles('super_admin','inventory','support')
  @Patch(':id/status')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('super_admin', 'inventory', 'support')
  updateStatus(@Param('id') id: string, @Body('status') status: string) {
    return this.svc.updateStatus(id, status);
}
}

@Module({
  imports: [TypeOrmModule.forFeature([Order, OrderItem])],
  providers: [OrdersService],
  controllers: [OrdersController],
  exports: [OrdersService],
})
export class OrdersModule {}

import { Module, Injectable, Controller, Get, Post, Body, UseGuards } from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn } from 'typeorm';
import { JwtAuthGuard } from '../auth/auth.guards';
import { RolesGuard, Roles } from '../auth/auth.guards';

@Entity('coupons')
export class Coupon {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ unique: true }) code: string;
  @Column() type: string;
  @Column({ type: 'numeric', nullable: true }) value: number;
  @Column({ name: 'min_order_ils', type: 'numeric', default: 0 }) minOrderIls: number;
  @Column({ name: 'usage_limit', nullable: true }) usageLimit: number;
  @Column({ name: 'used_count', default: 0 }) usedCount: number;
  @Column({ name: 'expires_at', nullable: true }) expiresAt: Date;
  @Column({ name: 'is_active', default: true }) isActive: boolean;
  @CreateDateColumn({ name: 'created_at' }) createdAt: Date;
}

@Injectable()
export class CouponsService {
  constructor(@InjectRepository(Coupon) private repo: Repository<Coupon>) {}

  async validate(code: string, orderTotal: number) {
    const c = await this.repo.findOne({ where: { code: code.toUpperCase(), isActive: true } });
    if (!c) return { valid: false, message: 'Coupon not found' };
    if (c.expiresAt && c.expiresAt < new Date()) return { valid: false, message: 'Coupon expired' };
    if (c.usageLimit && c.usedCount >= c.usageLimit) return { valid: false, message: 'Coupon limit reached' };
    if (orderTotal < Number(c.minOrderIls)) return { valid: false, message: `Minimum order ILS ${c.minOrderIls}` };
    const discount = c.type === 'percent' ? orderTotal * Number(c.value) / 100 : Number(c.value);
    return { valid: true, coupon: c, discount: Math.round(discount * 100) / 100 };
  }

  findAll() { return this.repo.find({ order: { createdAt: 'DESC' } }); }

  create(data: Partial<Coupon>) {
    return this.repo.save(this.repo.create({ ...data, code: (data.code ?? '').toUpperCase() }));
  }
}

@Controller('coupons')
export class CouponsController {
  constructor(private svc: CouponsService) {}

  @Post('validate')
  @UseGuards(JwtAuthGuard)
  validate(@Body() body: { code: string; orderTotal?: number }) {
    return this.svc.validate(body.code, body.orderTotal ?? 0);
  }

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('super_admin')
  findAll() { return this.svc.findAll(); }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('super_admin')
  create(@Body() body: any) { return this.svc.create(body); }
}

@Module({
  imports: [TypeOrmModule.forFeature([Coupon])],
  providers: [CouponsService],
  controllers: [CouponsController],
  exports: [CouponsService],
})
export class CouponsModule {}

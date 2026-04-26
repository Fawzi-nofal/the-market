import { Module, Injectable, Controller, Get, Post, Param, Request, UseGuards } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { JwtAuthGuard } from '../auth/auth.guards';

@Injectable()
export class WishlistService {
  constructor(@InjectDataSource() private ds: DataSource) {}

  get(userId: string) {
    return this.ds.query(
      `SELECT w.product_id, p.price_ils, p.is_organic, p.sku
       FROM wishlists w
       JOIN products p ON p.id = w.product_id
       WHERE w.user_id = $1`,
      [userId],
    );
  }

  async toggle(userId: string, productId: string) {
    const ex = await this.ds.query(
      'SELECT 1 FROM wishlists WHERE user_id=$1 AND product_id=$2',
      [userId, productId],
    );
    if (ex.length) {
      await this.ds.query('DELETE FROM wishlists WHERE user_id=$1 AND product_id=$2', [userId, productId]);
      return { added: false };
    }
    await this.ds.query('INSERT INTO wishlists (user_id, product_id) VALUES ($1,$2)', [userId, productId]);
    return { added: true };
  }
}

@Controller('wishlist')
@UseGuards(JwtAuthGuard)
export class WishlistController {
  constructor(private svc: WishlistService) {}

  @Get()
  get(@Request() req: any) { return this.svc.get(req.user.sub); }

  @Post(':productId')
  toggle(@Param('productId') pid: string, @Request() req: any) {
    return this.svc.toggle(req.user.sub, pid);
  }
}

@Module({ providers: [WishlistService], controllers: [WishlistController] })
export class WishlistModule {}

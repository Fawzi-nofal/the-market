import { Module } from '@nestjs/common';
import { Controller, Get, Post, Patch, Delete, Body, Param, Request, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/auth.guards';
import { CacheService } from '../cache/cache.module';

@UseGuards(JwtAuthGuard)
@Controller('cart')
export class CartController {
  constructor(private cache: CacheService) {}

  @Get()
  async get(@Request() req: any) {
    return { items: await this.cache.getCart(req.user.sub) };
  }

  @Post('items')
  async add(@Body() body: { productId: string; quantity: number }, @Request() req: any) {
    const cart = await this.cache.getCart(req.user.sub);
    const current = cart[body.productId] ?? 0;
    await this.cache.setCartItem(req.user.sub, body.productId, current + (body.quantity ?? 1));
    return { items: await this.cache.getCart(req.user.sub) };
  }

  @Patch('items/:productId')
  async update(@Param('productId') pid: string, @Body('quantity') qty: number, @Request() req: any) {
    await this.cache.setCartItem(req.user.sub, pid, qty);
    return { items: await this.cache.getCart(req.user.sub) };
  }

  @Delete('items/:productId')
  async remove(@Param('productId') pid: string, @Request() req: any) {
    await this.cache.setCartItem(req.user.sub, pid, 0);
    return { items: await this.cache.getCart(req.user.sub) };
  }

  @Delete()
  async clear(@Request() req: any) {
    await this.cache.clearCart(req.user.sub);
    return { items: {} };
  }
}

@Module({ controllers: [CartController] })
export class CartModule {}

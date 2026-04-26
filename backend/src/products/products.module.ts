import { Module, Injectable, NotFoundException, Controller, Get, Post, Put, Delete, Body, Param, Query, UseGuards, HttpCode, HttpStatus } from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn, ManyToOne, OneToMany, JoinColumn } from 'typeorm';
import { IsOptional, IsString, IsBoolean, IsNumber, IsIn, IsInt, Min, Max } from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { ApiProperty, ApiQuery } from '@nestjs/swagger';
import { CacheService } from '../cache/cache.module';
import { JwtAuthGuard } from '../auth/auth.guards';
import { RolesGuard, Roles } from '../auth/auth.guards';

// ── Entities ─────────────────────────────────────────────────
@Entity('categories')
export class Category {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ unique: true }) slug: string;
  @Column({ name: 'sort_order', default: 0 }) sortOrder: number;
  @Column({ name: 'is_active', default: true }) isActive: boolean;
  @OneToMany(() => Translation, (t) => t.entityId) translations: Translation[];
}

@Entity('translations')
export class Translation {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'entity_type' }) entityType: string;
  @Column({ name: 'entity_id' }) entityId: string;
  @Column() lang: string;
  @Column() field: string;
  @Column() value: string;
}

@Entity('products')
export class Product {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ unique: true }) sku: string;
  @Column({ name: 'category_id', nullable: true }) categoryId: string;
  @Column({ name: 'price_ils', type: 'numeric' }) priceIls: number;
  @Column({ name: 'price_usd', type: 'numeric', nullable: true }) priceUsd: number;
  @Column({ name: 'stock_qty', default: 0 }) stockQty: number;
  @Column({ name: 'low_stock_threshold', default: 10 }) lowStockThreshold: number;
  @Column({ name: 'is_organic', default: false }) isOrganic: boolean;
  @Column({ name: 'is_active', default: true }) isActive: boolean;
  @Column({ name: 'image_url', nullable: true }) imageUrl: string;
  @CreateDateColumn({ name: 'created_at' }) createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at' }) updatedAt: Date;
  translations?: Translation[];
  category?: Category;
}

// ── Query DTO ────────────────────────────────────────────────
export class ProductQueryDto {
  @IsOptional() @IsString() category?: string;
  @IsOptional() @Type(() => Number) @IsNumber() minPrice?: number;
  @IsOptional() @Type(() => Number) @IsNumber() maxPrice?: number;
  @IsOptional() @Transform(({ value }) => value === 'true' || value === true) @IsBoolean() organic?: boolean;
  @IsOptional() @IsIn(['price_asc','price_desc','newest']) sort?: string;
  @IsOptional() @IsIn(['en','he','ar']) lang?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit?: number;
}

// ── Service ──────────────────────────────────────────────────
@Injectable()
export class ProductsService {
  constructor(
    @InjectRepository(Product) private productRepo: Repository<Product>,
    @InjectRepository(Translation) private translationRepo: Repository<Translation>,
    @InjectRepository(Category) private categoryRepo: Repository<Category>,
    private cache: CacheService,
  ) {}

  async findAll(query: ProductQueryDto) {
    const cacheKey = `products:${JSON.stringify(query)}`;
    return this.cache.getOrSet(cacheKey, 300, async () => {
      const limit = query.limit ?? 20;
      const page = query.page ?? 1;
      const qb = this.productRepo.createQueryBuilder('p')
        .where('p.is_active = true');
      if (query.category) qb.andWhere('p.category_id = :cat', { cat: query.category });
      if (query.organic === true) qb.andWhere('p.is_organic = true');
      if (query.minPrice) qb.andWhere('p.price_ils >= :min', { min: query.minPrice });
      if (query.maxPrice) qb.andWhere('p.price_ils <= :max', { max: query.maxPrice });
      const sortMap: any = {
        price_asc: { field: 'p.price_ils', order: 'ASC' },
        price_desc: { field: 'p.price_ils', order: 'DESC' },
        newest: { field: 'p.created_at', order: 'DESC' },
      };

      const sort = sortMap[query.sort] ?? sortMap.newest;

      qb.orderBy(sort.field, sort.order).take(limit).skip((page - 1) * limit);
      const [products, total] = await qb.getManyAndCount();
      const ids = products.map((p) => p.id);
      const translations = ids.length ? await this.translationRepo.createQueryBuilder('t').where('t.entity_id IN (:...ids)', { ids }).getMany() : [];
      const translationMap = translations.reduce((acc, t) => {
        if (!acc[t.entityId]) acc[t.entityId] = [];
        acc[t.entityId].push(t);
        return acc;
      }, {} as Record<string, Translation[]>);
      const items = products.map((p) => ({ ...p, priceIls: Number(p.priceIls), priceUsd: Number(p.priceUsd), translations: translationMap[p.id] ?? [] }));
      return { items, total, page, limit, pages: Math.ceil(total / limit) };
    });
  }

  async search(q: string, query: ProductQueryDto) {
    if (!q?.trim()) return this.findAll(query);
    const cacheKey = `products:search:${q}:${JSON.stringify(query)}`;
    return this.cache.getOrSet(cacheKey, 120, async () => {
      const limit = query.limit ?? 20;
      const matches = await this.translationRepo.createQueryBuilder('t')
        .where("t.entity_type = 'product'").andWhere("t.field = 'name'")
        .andWhere('LOWER(t.value) LIKE LOWER(:q)', { q: `%${q}%` })
        .getMany();
      const ids = [...new Set(matches.map((m) => m.entityId))].slice(0, limit);
      if (!ids.length) return { items: [], total: 0 };
      const products = await this.productRepo.createQueryBuilder('p')
        .where('p.id IN (:...ids)', { ids }).andWhere('p.is_active = true').getMany();
      const translations = await this.translationRepo.createQueryBuilder('t').where('t.entity_id IN (:...ids)', { ids }).getMany();
      const tMap = translations.reduce((a, t) => { if (!a[t.entityId]) a[t.entityId] = []; a[t.entityId].push(t); return a; }, {} as any);
      const items = products.map((p) => ({ ...p, priceIls: Number(p.priceIls), translations: tMap[p.id] ?? [] }));
      return { items, total: items.length };
    });
  }

  async findOne(id: string) {
    return this.cache.getOrSet(`product:${id}`, 600, async () => {
      const p = await this.productRepo.findOne({ where: { id, isActive: true } });
      if (!p) throw new NotFoundException('Product not found');
      const translations = await this.translationRepo.find({ where: { entityId: id, entityType: 'product' } });
      return { ...p, priceIls: Number(p.priceIls), translations };
    });
  }

  async getCategories() {
    return this.cache.getOrSet('categories:all', 3600, async () => {
      const cats = await this.categoryRepo.find({ where: { isActive: true }, order: { sortOrder: 'ASC' } });
      const translations = await this.translationRepo.find({ where: { entityType: 'category' } });
      const tMap = translations.reduce((a, t) => { if (!a[t.entityId]) a[t.entityId] = []; a[t.entityId].push(t); return a; }, {} as any);
      return cats.map((c) => ({ ...c, translations: tMap[c.id] ?? [] }));
    });
  }

  async create(data: any) {
    const p = await this.productRepo.save(this.productRepo.create(data));
    await this.cache.invalidatePattern('products:*');
    return p;
  }

  async update(id: string, data: any) {
      const { translations, categoryId, ...productFields } = data;
      
      // Update only product fields (no translations)
      const allowed = ['priceIls', 'priceUsd', 'stockQty', 'lowStockThreshold', 'isOrganic', 'isActive', 'imageUrl', 'sku'];
      const updateData: any = {};
      for (const key of allowed) {
        if (productFields[key] !== undefined) updateData[key] = productFields[key];
      }
      if (categoryId) updateData['categoryId'] = categoryId;
      
      if (Object.keys(updateData).length > 0) {
        await this.productRepo.update(id, updateData);
      }

      // Update translations separately
      if (translations) {
        for (const [lang, fields] of Object.entries(translations)) {
          for (const [field, value] of Object.entries(fields as any)) {
            if (!value) continue;
            await this.translationRepo
              .createQueryBuilder()
              .insert()
              .into('translations')
              .values({ entityType: 'product', entityId: id, lang, field, value })
              .orUpdate(['value'], ['entity_type', 'entity_id', 'lang', 'field'])
              .execute();
          }
        }
      }

      await this.cache.del(`product:${id}`);
      await this.cache.invalidatePattern('products:*');
      return this.findOne(id);
    }
  async softDelete(id: string) {
    await this.productRepo.update(id, { isActive: false });
    await this.cache.del(`product:${id}`);
    await this.cache.invalidatePattern('products:*');
  }
  async saveImage(id: string, imageBase64: string, mimeType: string) {
  const imageUrl = `data:${mimeType};base64,${imageBase64}`;
  await this.productRepo.update(id, { imageUrl });
  await this.cache.del(`product:${id}`);
  await this.cache.invalidatePattern('products:*');
  return { imageUrl };
  }
}

// ── Controller ───────────────────────────────────────────────
@Controller('products')
export class ProductsController {
  constructor(private svc: ProductsService) {}

  @Get() findAll(@Query() q: ProductQueryDto) { return this.svc.findAll(q); }
  @Get('search') search(@Query('q') q: string, @Query() query: ProductQueryDto) { return this.svc.search(q, query); }
  @Get('categories') getCategories() { return this.svc.getCategories(); }
  @Get(':id') findOne(@Param('id') id: string) { return this.svc.findOne(id); }

  @UseGuards(JwtAuthGuard, RolesGuard) @Roles('super_admin','inventory')
  @Post() create(@Body() body: any) { return this.svc.create(body); }

  @UseGuards(JwtAuthGuard, RolesGuard) @Roles('super_admin','inventory')
  @Put(':id') update(@Param('id') id: string, @Body() body: any) { return this.svc.update(id, body); }

  @UseGuards(JwtAuthGuard, RolesGuard) @Roles('super_admin')
  @Delete(':id') @HttpCode(HttpStatus.NO_CONTENT) remove(@Param('id') id: string) { return this.svc.softDelete(id); }
  @UseGuards(JwtAuthGuard, RolesGuard) @Roles('super_admin','inventory')
  @Post(':id/image')
  async uploadImage(@Param('id') id: string, @Body() body: { imageBase64: string; mimeType: string }) {
    return this.svc.saveImage(id, body.imageBase64, body.mimeType);
  }
}

// ── Module ───────────────────────────────────────────────────
@Module({
  imports: [TypeOrmModule.forFeature([Product, Translation, Category])],
  providers: [ProductsService],
  controllers: [ProductsController],
  exports: [ProductsService, TypeOrmModule],
})
export class ProductsModule {}

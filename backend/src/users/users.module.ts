import { Module, Injectable } from '@nestjs/common';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn } from 'typeorm';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ unique: true }) email: string;
  @Column({ name: 'password_hash' }) passwordHash: string;
  @Column({ nullable: true }) phone: string;
  @Column({ name: 'first_name', nullable: true }) firstName: string;
  @Column({ name: 'last_name', nullable: true }) lastName: string;
  @Column({ default: 'customer' }) role: string;
  @Column({ name: 'preferred_lang', default: 'en' }) preferredLang: string;
  @Column({ name: 'loyalty_points', default: 0 }) loyaltyPoints: number;
  @Column({ name: 'is_active', default: true }) isActive: boolean;
  @CreateDateColumn({ name: 'created_at' }) createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at' }) updatedAt: Date;
}

@Injectable()
export class UsersService {
  constructor(@InjectRepository(User) private repo: Repository<User>) {}
  findByEmail(email: string) { return this.repo.findOne({ where: { email } }); }
  findById(id: string) { return this.repo.findOne({ where: { id } }); }
  create(data: Partial<User>) { return this.repo.save(this.repo.create(data)); }
  update(id: string, data: Partial<User>) { return this.repo.update(id, data); }
}

@Module({ imports: [TypeOrmModule.forFeature([User])], providers: [UsersService], exports: [UsersService, TypeOrmModule] })
export class UsersModule {}

import { Module, Injectable, UnauthorizedException, ConflictException, Controller, Post, Body, HttpCode, HttpStatus, Request, UseGuards } from '@nestjs/common';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, ManyToOne, JoinColumn } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { v4 as uuidv4 } from 'uuid';
import { IsEmail, IsString, MinLength, IsOptional, IsIn } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { UsersModule, UsersService } from '../users/users.module';
import { JwtAuthGuard } from './auth.guards';

// ── Entity ──────────────────────────────────────────────────
@Entity('refresh_tokens')
export class RefreshToken {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'user_id' }) userId: string;
  @Column({ name: 'token_hash' }) tokenHash: string;
  @Column({ name: 'expires_at' }) expiresAt: Date;
  @CreateDateColumn({ name: 'created_at' }) createdAt: Date;
}

// ── DTOs ────────────────────────────────────────────────────
export class RegisterDto {
  @ApiProperty() @IsEmail() email: string;
  @ApiProperty() @IsString() @MinLength(8) password: string;
  @ApiProperty({ required: false }) @IsOptional() @IsString() firstName?: string;
  @ApiProperty({ required: false }) @IsOptional() @IsString() lastName?: string;
  @ApiProperty({ required: false }) @IsOptional() @IsIn(['en','he','ar']) preferredLang?: string;
}
export class LoginDto {
  @ApiProperty() @IsEmail() email: string;
  @ApiProperty() @IsString() password: string;
}
export class RefreshDto {
  @ApiProperty() @IsString() refreshToken: string;
}

// ── Strategy ────────────────────────────────────────────────
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(cfg: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: cfg.get('JWT_SECRET', 'fallback_secret'),
    });
  }
  async validate(payload: any) {
    return { sub: payload.sub, email: payload.email, role: payload.role };
  }
}

// ── Service ──────────────────────────────────────────────────
@Injectable()
export class AuthService {
  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
    @InjectRepository(RefreshToken) private rtRepo: Repository<RefreshToken>,
  ) {}

  async register(dto: RegisterDto) {
    const exists = await this.usersService.findByEmail(dto.email);
    if (exists) throw new ConflictException('Email already registered');
    const hash = await bcrypt.hash(dto.password, 12);
    const user = await this.usersService.create({ ...dto, passwordHash: hash });
    return this.issueTokens(user);
  }

  async login(dto: LoginDto) {
    const user = await this.usersService.findByEmail(dto.email);
    if (!user || !(await bcrypt.compare(dto.password, user.passwordHash)))
      throw new UnauthorizedException('Invalid credentials');
    if (!user.isActive) throw new UnauthorizedException('Account disabled');
    return this.issueTokens(user);
  }

  async refresh(token: string) {
    const records = await this.rtRepo.find({ where: { userId: undefined } });
    let found: RefreshToken | null = null;
    for (const r of await this.rtRepo.createQueryBuilder('rt').getMany()) {
      if (await bcrypt.compare(token, r.tokenHash)) { found = r; break; }
    }
    if (!found || found.expiresAt < new Date())
      throw new UnauthorizedException('Invalid or expired refresh token');
    await this.rtRepo.delete(found.id);
    const user = await this.usersService.findById(found.userId);
    return this.issueTokens(user);
  }

  async logout(userId: string) {
    await this.rtRepo.delete({ userId });
  }

  private async issueTokens(user: any) {
    const payload = { sub: user.id, email: user.email, role: user.role };
    const accessToken = this.jwtService.sign(payload);
    const raw = uuidv4();
    const hash = await bcrypt.hash(raw, 10);
    const expires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await this.rtRepo.save({ userId: user.id, tokenHash: hash, expiresAt: expires });
    return {
      accessToken, refreshToken: raw,
      user: { id: user.id, email: user.email, role: user.role, preferredLang: user.preferredLang, loyaltyPoints: user.loyaltyPoints },
    };
  }
}

// ── Controller ───────────────────────────────────────────────
@Controller('auth')
export class AuthController {
  constructor(private auth: AuthService) {}

  @Post('register') register(@Body() dto: RegisterDto) { return this.auth.register(dto); }

  @Post('login') @HttpCode(HttpStatus.OK) login(@Body() dto: LoginDto) { return this.auth.login(dto); }

  @Post('refresh') @HttpCode(HttpStatus.OK) refresh(@Body() dto: RefreshDto) { return this.auth.refresh(dto.refreshToken); }

  @UseGuards(JwtAuthGuard) @Post('logout') @HttpCode(HttpStatus.NO_CONTENT)
  logout(@Request() req: any) { return this.auth.logout(req.user.sub); }
}

// ── Module ───────────────────────────────────────────────────
@Module({
  imports: [
    UsersModule,
    PassportModule,
    TypeOrmModule.forFeature([RefreshToken]),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (cfg: ConfigService) => ({
        secret: cfg.get('JWT_SECRET', 'fallback_secret'),
        signOptions: { expiresIn: cfg.get('JWT_EXPIRES_IN', '15m') },
      }),
    }),
  ],
  providers: [AuthService, JwtStrategy],
  controllers: [AuthController],
  exports: [AuthService],
})
export class AuthModule {}

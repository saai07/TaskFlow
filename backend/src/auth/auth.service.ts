import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { SignupDto } from './dto/signup.dto';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService {
  private readonly refreshSecret: string;
  private readonly refreshTtlMs: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {
    this.refreshSecret = this.config.get<string>('JWT_REFRESH_SECRET', 'refresh-secret');
    // Parse refresh TTL (e.g., "7d" -> ms)
    const ttlStr = this.config.get<string>('JWT_REFRESH_TTL', '7d');
    this.refreshTtlMs = this.parseTtl(ttlStr);
  }

  /**
   * Register a new user.
   * Validates email uniqueness and password rules (min 8 chars, ≥1 letter, ≥1 number).
   */
  async signup(dto: SignupDto) {
    // Check email uniqueness
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email.toLowerCase().trim() },
    });
    if (existing) {
      throw new ConflictException({
        error: {
          code: 'EMAIL_EXISTS',
          message: 'A user with this email already exists.',
          fields: { email: 'Email is already registered.' },
        },
      });
    }

    // Validate password strength
    this.validatePassword(dto.password);

    // Hash password with bcrypt cost factor 12
    const passwordHash = await bcrypt.hash(dto.password, 12);

    const user = await this.prisma.user.create({
      data: {
        name: dto.name.trim(),
        email: dto.email.toLowerCase().trim(),
        passwordHash,
      },
      select: { id: true, name: true, email: true, createdAt: true },
    });

    return { data: user };
  }

  /**
   * Authenticate a user and issue access + refresh token pair.
   */
  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.toLowerCase().trim() },
    });
    if (!user) {
      throw new UnauthorizedException({
        error: {
          code: 'INVALID_CREDENTIALS',
          message: 'Invalid email or password.',
        },
      });
    }

    const passwordMatch = await bcrypt.compare(dto.password, user.passwordHash);
    if (!passwordMatch) {
      throw new UnauthorizedException({
        error: {
          code: 'INVALID_CREDENTIALS',
          message: 'Invalid email or password.',
        },
      });
    }

    // Generate tokens
    const accessToken = this.signAccessToken(user.id, user.email);
    const { rawToken: refreshToken } = await this.createRefreshToken(user.id);

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
      },
    };
  }

  /**
   * Rotate refresh token — issue new pair, revoke old, detect theft via family.
   */
  async refresh(rawRefreshToken: string) {
    if (!rawRefreshToken) {
      throw new UnauthorizedException({
        error: { code: 'NO_REFRESH_TOKEN', message: 'Refresh token is required.' },
      });
    }

    const tokenHash = this.hashToken(rawRefreshToken);

    const storedToken = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: { select: { id: true, name: true, email: true } } },
    });

    if (!storedToken) {
      throw new UnauthorizedException({
        error: { code: 'INVALID_REFRESH_TOKEN', message: 'Invalid refresh token.' },
      });
    }

    // If token was already revoked, this is a replay attack — revoke the entire family
    if (storedToken.revokedAt) {
      await this.prisma.refreshToken.updateMany({
        where: { familyId: storedToken.familyId },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException({
        error: {
          code: 'TOKEN_REUSE_DETECTED',
          message: 'Token reuse detected. All sessions in this family have been revoked.',
        },
      });
    }

    // Check expiry
    if (storedToken.expiresAt < new Date()) {
      throw new UnauthorizedException({
        error: { code: 'REFRESH_TOKEN_EXPIRED', message: 'Refresh token has expired.' },
      });
    }

    // Revoke the old token
    await this.prisma.refreshToken.update({
      where: { id: storedToken.id },
      data: { revokedAt: new Date() },
    });

    // Issue new pair (same family)
    const accessToken = this.signAccessToken(storedToken.user.id, storedToken.user.email);
    const { rawToken: newRefreshToken } = await this.createRefreshToken(
      storedToken.user.id,
      storedToken.familyId,
    );

    return {
      accessToken,
      refreshToken: newRefreshToken,
      user: storedToken.user,
    };
  }

  /**
   * Logout — revoke the entire token family associated with this refresh token.
   */
  async logout(rawRefreshToken: string) {
    if (!rawRefreshToken) return;

    const tokenHash = this.hashToken(rawRefreshToken);
    const storedToken = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
    });

    if (storedToken) {
      await this.prisma.refreshToken.updateMany({
        where: { familyId: storedToken.familyId },
        data: { revokedAt: new Date() },
      });
    }
  }

  // ─── Private helpers ─────────────────────────────────────────────────

  private signAccessToken(userId: string, email: string): string {
    return this.jwtService.sign({ sub: userId, email });
  }

  private async createRefreshToken(
    userId: string,
    familyId?: string,
  ): Promise<{ rawToken: string; familyId: string }> {
    const rawToken = crypto.randomBytes(64).toString('hex');
    const tokenHash = this.hashToken(rawToken);
    const family = familyId ?? crypto.randomUUID();

    await this.prisma.refreshToken.create({
      data: {
        userId,
        tokenHash,
        familyId: family,
        expiresAt: new Date(Date.now() + this.refreshTtlMs),
      },
    });

    return { rawToken, familyId: family };
  }

  private hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  private validatePassword(password: string): void {
    if (password.length < 8) {
      throw new BadRequestException({
        error: {
          code: 'WEAK_PASSWORD',
          message: 'Password must be at least 8 characters long.',
          fields: { password: 'Password must be at least 8 characters long.' },
        },
      });
    }
    if (!/[a-zA-Z]/.test(password)) {
      throw new BadRequestException({
        error: {
          code: 'WEAK_PASSWORD',
          message: 'Password must contain at least one letter.',
          fields: { password: 'Password must contain at least one letter.' },
        },
      });
    }
    if (!/[0-9]/.test(password)) {
      throw new BadRequestException({
        error: {
          code: 'WEAK_PASSWORD',
          message: 'Password must contain at least one number.',
          fields: { password: 'Password must contain at least one number.' },
        },
      });
    }
  }

  private parseTtl(ttl: string): number {
    const match = ttl.match(/^(\d+)(s|m|h|d)$/);
    if (!match) return 7 * 24 * 60 * 60 * 1000; // default 7 days
    const value = parseInt(match[1], 10);
    const unit = match[2];
    const multipliers: Record<string, number> = {
      s: 1000,
      m: 60 * 1000,
      h: 60 * 60 * 1000,
      d: 24 * 60 * 60 * 1000,
    };
    return value * (multipliers[unit] ?? 1000);
  }
}

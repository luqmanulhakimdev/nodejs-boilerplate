import jwt, { SignOptions } from 'jsonwebtoken';
import { env } from '../../config/env';
import { ConflictError, NotFoundError, UnauthorizedError } from '../../errors/AppError';
import { KAFKA_TOPICS, kafkaService } from '../../infrastructure/kafka';
import { UserRole } from '../../types/express';
import { hashPassword, verifyPassword } from '../../utils/crypto';
import { LoginInput, RegisterInput } from './auth.schema';
import { IUserRepository, UserEntity, userRepository } from './user.repository';

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  createdAt: Date;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  tokenType: 'Bearer';
  expiresIn: string;
}

export interface AuthResult {
  user: PublicUser;
  tokens: AuthTokens;
}

interface RefreshTokenPayload {
  sub: string;
  email: string;
  role: UserRole;
  type: 'refresh';
}

function toPublicUser(entity: UserEntity): PublicUser {
  return {
    id: entity.id,
    name: entity.name,
    email: entity.email,
    role: entity.role,
    isActive: entity.is_active,
    createdAt: entity.created_at,
  };
}

export class AuthService {
  constructor(private readonly users: IUserRepository = userRepository) {}

  generateTokens(user: Pick<UserEntity, 'id' | 'email' | 'role'>): AuthTokens {
    const accessOptions: SignOptions = {
      expiresIn: env.JWT_ACCESS_EXPIRES_IN as SignOptions['expiresIn'],
    };
    const refreshOptions: SignOptions = {
      expiresIn: env.JWT_REFRESH_EXPIRES_IN as SignOptions['expiresIn'],
    };

    const accessToken = jwt.sign(
      { sub: user.id, email: user.email, role: user.role, type: 'access' },
      env.JWT_ACCESS_SECRET,
      accessOptions,
    );

    const refreshToken = jwt.sign(
      { sub: user.id, email: user.email, role: user.role, type: 'refresh' },
      env.JWT_REFRESH_SECRET,
      refreshOptions,
    );

    return {
      accessToken,
      refreshToken,
      tokenType: 'Bearer',
      expiresIn: env.JWT_ACCESS_EXPIRES_IN,
    };
  }

  async register(input: RegisterInput): Promise<AuthResult> {
    const existing = await this.users.findByEmail(input.email);
    if (existing) {
      throw new ConflictError('An account with this email already exists');
    }

    const passwordHash = await hashPassword(input.password);
    const created = await this.users.create({
      name: input.name,
      email: input.email,
      password_hash: passwordHash,
      role: 'user',
    });

    const publicUser = toPublicUser(created);
    const tokens = this.generateTokens(created);

    await kafkaService.publish(
      KAFKA_TOPICS.USER_EVENTS,
      'user.registered',
      { userId: created.id, email: created.email, role: created.role },
      created.id,
    );

    return { user: publicUser, tokens };
  }

  async login(input: LoginInput): Promise<AuthResult> {
    const user = await this.users.findByEmail(input.email);
    if (!user || !user.is_active) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const isValid = await verifyPassword(input.password, user.password_hash);
    if (!isValid) {
      throw new UnauthorizedError('Invalid email or password');
    }

    return {
      user: toPublicUser(user),
      tokens: this.generateTokens(user),
    };
  }

  async refresh(refreshToken: string): Promise<AuthTokens> {
    let payload: RefreshTokenPayload;
    try {
      payload = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET) as RefreshTokenPayload;
    } catch {
      throw new UnauthorizedError('Invalid or expired refresh token');
    }

    if (payload.type !== 'refresh') {
      throw new UnauthorizedError('Invalid token type');
    }

    const user = await this.users.findById(payload.sub);
    if (!user || !user.is_active) {
      throw new UnauthorizedError('User account is no longer active');
    }

    return this.generateTokens(user);
  }

  async getProfile(userId: string): Promise<PublicUser> {
    const user = await this.users.findById(userId);
    if (!user) {
      throw new NotFoundError('User');
    }
    return toPublicUser(user);
  }
}

export const authService = new AuthService();

import { db } from '../../database/connection';
import { UserRole } from '../../types/express';

export interface UserEntity {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface CreateUserData {
  name: string;
  email: string;
  password_hash: string;
  role?: UserRole;
}

export interface IUserRepository {
  findByEmail(email: string): Promise<UserEntity | undefined>;
  findById(id: string): Promise<UserEntity | undefined>;
  create(data: CreateUserData): Promise<UserEntity>;
}

export class UserRepository implements IUserRepository {
  private readonly tableName = 'users';

  async findByEmail(email: string): Promise<UserEntity | undefined> {
    return db<UserEntity>(this.tableName).where({ email }).first();
  }

  async findById(id: string): Promise<UserEntity | undefined> {
    return db<UserEntity>(this.tableName).where({ id }).first();
  }

  async create(data: CreateUserData): Promise<UserEntity> {
    const [created] = await db<UserEntity>(this.tableName)
      .insert({
        name: data.name,
        email: data.email,
        password_hash: data.password_hash,
        role: data.role ?? 'user',
      })
      .returning('*');
    return created;
  }
}

export const userRepository = new UserRepository();

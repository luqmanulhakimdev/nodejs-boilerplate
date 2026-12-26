export type UserRole = 'admin' | 'user';

export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
}

declare global {
  namespace Express {
    interface Request {
      correlationId: string;
      requestId: string;
      user?: AuthUser;
    }
  }
}

export {};

import type { Knex } from 'knex';
import bcrypt from 'bcryptjs';

export async function seed(knex: Knex): Promise<void> {
  const adminEmail = 'admin@example.com';
  const existingAdmin = await knex('users').where({ email: adminEmail }).first();

  let adminId: string;
  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash('Admin123!', 10);
    const [inserted] = await knex('users')
      .insert({
        name: 'System Admin',
        email: adminEmail,
        password_hash: passwordHash,
        role: 'admin',
        is_active: true,
      })
      .returning(['id']);
    adminId = inserted.id;
  } else {
    adminId = existingAdmin.id;
  }

  const existingItemsCount = await knex('items').count<{ count: string }>('* as count').first();
  if (Number(existingItemsCount?.count ?? 0) === 0) {
    await knex('items').insert([
      {
        name: 'Starter Mechanical Keyboard',
        description: 'Tactile hot-swappable mechanical keyboard with aluminum frame',
        price: 129.99,
        stock: 25,
        status: 'active',
        created_by: adminId,
      },
      {
        name: 'Ergonomic Vertical Mouse',
        description: 'Wireless ergonomic mouse designed for long coding sessions',
        price: 59.5,
        stock: 40,
        status: 'active',
        created_by: adminId,
      },
    ]);
  }
}

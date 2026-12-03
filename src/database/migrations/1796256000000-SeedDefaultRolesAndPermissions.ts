import type { MigrationInterface, QueryRunner } from 'typeorm';

export class SeedDefaultRolesAndPermissions1796256000000 implements MigrationInterface {
  name = 'SeedDefaultRolesAndPermissions1796256000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      INSERT INTO "permissions" ("id", "name", "code")
      VALUES
        (gen_random_uuid(), 'Dashboard', 'dashboard'),
        (gen_random_uuid(), 'User Management', 'users'),
        (gen_random_uuid(), 'Role Management', 'roles'),
        (gen_random_uuid(), 'Permission Management', 'permissions'),
        (gen_random_uuid(), 'Product Management', 'products'),
        (gen_random_uuid(), 'Offer Management', 'offers'),
        (gen_random_uuid(), 'Order Management', 'orders'),
        (gen_random_uuid(), 'Customer Management', 'customers'),
        (gen_random_uuid(), 'Lead Management', 'leads'),
        (gen_random_uuid(), 'Visitor Analytics', 'analytics'),
        (gen_random_uuid(), 'Employee Management', 'employees')
      ON CONFLICT ("code") DO NOTHING
    `);

    await queryRunner.query(`
      INSERT INTO "roles" (
        "id", "name", "code", "description", "created_at", "updated_at"
      )
      VALUES
        (gen_random_uuid(), 'Super Admin', 'super_admin', 'Full access to all system features.', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
        (gen_random_uuid(), 'Admin', 'admin', 'Administrative access to the system.', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
        (gen_random_uuid(), 'Sales Manager', 'sales_manager', 'Manages sales operations and employees.', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
        (gen_random_uuid(), 'Employee', 'employee', 'Standard internal employee access.', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
        (gen_random_uuid(), 'Customer', 'customer', 'Customer account access.', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
        (gen_random_uuid(), 'Lead', 'leads', 'Potential customer who has not yet converted.', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      ON CONFLICT ("code") DO NOTHING
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DELETE FROM "roles" AS r
      WHERE r."code" IN (
        'super_admin', 'admin', 'sales_manager', 'employee', 'customer', 'leads'
      )
        AND NOT EXISTS (
          SELECT 1 FROM "users" user_record
          WHERE user_record."role_id" = r."id"
        )
        AND NOT EXISTS (
          SELECT 1 FROM "role_permissions" role_permission
          WHERE role_permission."role_id" = r."id"
        )
    `);

    await queryRunner.query(`
      DELETE FROM "permissions" permission
      WHERE permission."code" IN (
        'dashboard', 'users', 'roles', 'permissions', 'products', 'offers',
        'orders', 'customers', 'leads', 'analytics', 'employees'
      )
        AND NOT EXISTS (
          SELECT 1 FROM "role_permissions" role_permission
          WHERE role_permission."permission_id" = permission."id"
        )
        AND NOT EXISTS (
          SELECT 1 FROM "user_permissions" user_permission
          WHERE user_permission."permission_id" = permission."id"
        )
    `);
  }
}

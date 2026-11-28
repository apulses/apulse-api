import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddRefreshTokenFamilyId1795920000000 implements MigrationInterface {
  name = 'AddRefreshTokenFamilyId1795920000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE "refresh_tokens" ADD "session_id" uuid NOT NULL DEFAULT gen_random_uuid()',
    );
    await queryRunner.query(
      'ALTER TABLE "refresh_tokens" ALTER COLUMN "session_id" DROP DEFAULT',
    );
    await queryRunner.query(
      'CREATE INDEX "IDX_refresh_tokens_session_id" ON "refresh_tokens" ("session_id")',
    );
    await queryRunner.query(
      'CREATE UNIQUE INDEX "UQ_refresh_tokens_token_hash" ON "refresh_tokens" ("token_hash")',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX "UQ_refresh_tokens_token_hash"');
    await queryRunner.query('DROP INDEX "IDX_refresh_tokens_session_id"');
    await queryRunner.query(
      'ALTER TABLE "refresh_tokens" DROP COLUMN "session_id"',
    );
  }
}

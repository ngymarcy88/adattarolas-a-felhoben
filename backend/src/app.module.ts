import { FilesModule } from './files/files.module';
import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { AppConfigModule } from './config/app-config.module';
import { HealthModule } from './health/health.module';
import { PrismaModule } from './prisma/prisma.module';
import { StorageModule } from './storage/storage.module';
import { HttpMetrics } from './common/middleware/http-metrics';

@Module({
  imports: [AppConfigModule, PrismaModule, HealthModule, AuthModule, StorageModule, FilesModule],
  providers: [HttpMetrics],
})
export class AppModule {}

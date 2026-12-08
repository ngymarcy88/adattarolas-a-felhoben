import { FilesModule } from './files/files.module';
import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { AppConfigModule } from './config/app-config.module';
import { HealthModule } from './health/health.module';
import { PrismaModule } from './prisma/prisma.module';
import { StorageModule } from './storage/storage.module';
import { HttpErrorRate } from './common/middleware/http-error-rate';

@Module({
  imports: [AppConfigModule, PrismaModule, HealthModule, AuthModule, StorageModule, FilesModule],
  providers: [HttpErrorRate],
})
export class AppModule {}

import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Product } from './entities/product.entity';
import { ProductLike } from './entities/products_likes.entity';
import { ProductController } from './product.controller';
import { ProductService } from './product.service';
import { Category } from '../category/entities/category.entity';
import { AuthModule } from '../auth/auth.module';
import { OrderItem } from '../order/entities/order-item.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([Product, ProductLike, Category, OrderItem]),
    AuthModule,
  ],
  controllers: [ProductController],
  providers: [ProductService],
})
export class ProductModule {}

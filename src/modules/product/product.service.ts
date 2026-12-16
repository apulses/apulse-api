import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PaginationDto } from '../../common/dto/pagination.dto';
import type { PaginatedResponse } from '../../common/interfaces/paginated-response.interface';
import { Category } from '../category/entities/category.entity';
import { OrderItem } from '../order/entities/order-item.entity';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { Product } from './entities/product.entity';

@Injectable()
export class ProductService {
  constructor(
    @InjectRepository(Product)
    private readonly productRepo: Repository<Product>,
    @InjectRepository(Category)
    private readonly categoryRepo: Repository<Category>,
    @InjectRepository(OrderItem)
    private readonly orderItemRepo: Repository<OrderItem>,
  ) {}

  async create(createProductDto: CreateProductDto): Promise<Product> {
    const category = await this.ensureCategoryExists(
      createProductDto.categoryId,
    );

    const product = this.productRepo.create({
      ...createProductDto,
      category,
      name: createProductDto.name.trim(),
      description: createProductDto.description?.trim() || null,
      price: createProductDto.price.toFixed(2),
      costPrice: createProductDto.costPrice.toFixed(2),
      image: null,
    });

    return this.productRepo.save(product);
  }

  async findAll(
    paginationDto: PaginationDto,
  ): Promise<PaginatedResponse<Product>> {
    const { page, limit } = paginationDto;
    const [products, total] = await this.productRepo.findAndCount({
      relations: { category: true },
      skip: (page - 1) * limit,
      take: limit,
      order: { createdAt: 'DESC' },
    });

    return {
      data: products,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: string): Promise<Product> {
    const product = await this.productRepo.findOne({
      where: { id },
      relations: { category: true },
    });

    if (!product) {
      throw new NotFoundException('Product not found.');
    }

    return product;
  }

  async update(
    id: string,
    updateProductDto: UpdateProductDto,
  ): Promise<Product> {
    const product = await this.findOne(id);

    if (updateProductDto.categoryId) {
      product.category = await this.ensureCategoryExists(
        updateProductDto.categoryId,
      );
    }

    if (updateProductDto.categoryId !== undefined) {
      product.categoryId = updateProductDto.categoryId;
    }
    if (updateProductDto.name !== undefined) {
      product.name = updateProductDto.name.trim();
    }
    if (updateProductDto.description !== undefined) {
      product.description = updateProductDto.description?.trim() || null;
    }
    if (updateProductDto.price !== undefined) {
      product.price = updateProductDto.price.toFixed(2);
    }
    if (updateProductDto.costPrice !== undefined) {
      product.costPrice = updateProductDto.costPrice.toFixed(2);
    }
    if (updateProductDto.stockQuantity !== undefined) {
      product.stockQuantity = updateProductDto.stockQuantity;
    }
    if (updateProductDto.isActive !== undefined) {
      product.isActive = updateProductDto.isActive;
    }

    return this.productRepo.save(product);
  }

  async remove(id: string): Promise<void> {
    const product = await this.findOne(id);

    const isInOrder = await this.orderItemRepo.exists({
      where: { productId: id },
    });
    if (isInOrder) {
      throw new ConflictException(
        'A product included in an order cannot be deleted.',
      );
    }

    await this.productRepo.remove(product);
  }

  private async ensureCategoryExists(categoryId: string): Promise<Category> {
    const category = await this.categoryRepo.findOne({
      where: { id: categoryId },
    });
    if (!category) {
      throw new NotFoundException('Category not found.');
    }
    return category;
  }
}

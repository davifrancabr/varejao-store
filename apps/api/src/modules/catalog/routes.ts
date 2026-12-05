import {
  brandListQuerySchema,
  categoryListQuerySchema,
  createBrandSchema,
  createCategorySchema,
  createProductSchema,
  createProductVariantSchema,
  idSchema,
  productListQuerySchema,
  updateBrandSchema,
  updateCategorySchema,
  updateProductSchema,
  updateProductVariantSchema,
  variantListQuerySchema
} from '@varejao-store/contracts/catalog';
import type { FastifyPluginAsync } from 'fastify';

import { requirePermission } from '../../lib/auth-guards';
import { parseWith } from '../../lib/validation';
import * as brands from './brand-service';
import * as categories from './category-service';
import * as products from './product-service';
import * as variants from './variant-service';

const idParams = (value: unknown) => parseWith(idSchema, (value as { id: string }).id);

export const adminCatalogRoutes: FastifyPluginAsync = async app => {
  // Categories
  app.get('/v1/admin/categories', async (request, reply) => {
    await requirePermission(app.auth, request, { product: ['read'] });
    const query = parseWith(categoryListQuerySchema, request.query);
    return reply.send(await categories.listCategories(app.db, query));
  });

  app.post('/v1/admin/categories', async (request, reply) => {
    await requirePermission(app.auth, request, { product: ['create'] });
    const body = parseWith(createCategorySchema, request.body);
    const category = await categories.createCategory(app.db, body);
    return reply.status(201).send({ category });
  });

  app.get('/v1/admin/categories/:id', async (request, reply) => {
    await requirePermission(app.auth, request, { product: ['read'] });
    const id = idParams(request.params);
    return reply.send({ category: await categories.getCategory(app.db, id) });
  });

  app.patch('/v1/admin/categories/:id', async (request, reply) => {
    await requirePermission(app.auth, request, { product: ['update'] });
    const id = idParams(request.params);
    const body = parseWith(updateCategorySchema, request.body);
    return reply.send({ category: await categories.updateCategory(app.db, id, body) });
  });

  app.delete('/v1/admin/categories/:id', async (request, reply) => {
    await requirePermission(app.auth, request, { product: ['archive'] });
    const id = idParams(request.params);
    return reply.send({ category: await categories.archiveCategory(app.db, id) });
  });

  // Brands
  app.get('/v1/admin/brands', async (request, reply) => {
    await requirePermission(app.auth, request, { product: ['read'] });
    const query = parseWith(brandListQuerySchema, request.query);
    return reply.send(await brands.listBrands(app.db, query));
  });

  app.post('/v1/admin/brands', async (request, reply) => {
    await requirePermission(app.auth, request, { product: ['create'] });
    const body = parseWith(createBrandSchema, request.body);
    const brand = await brands.createBrand(app.db, body);
    return reply.status(201).send({ brand });
  });

  app.get('/v1/admin/brands/:id', async (request, reply) => {
    await requirePermission(app.auth, request, { product: ['read'] });
    const id = idParams(request.params);
    return reply.send({ brand: await brands.getBrand(app.db, id) });
  });

  app.patch('/v1/admin/brands/:id', async (request, reply) => {
    await requirePermission(app.auth, request, { product: ['update'] });
    const id = idParams(request.params);
    const body = parseWith(updateBrandSchema, request.body);
    return reply.send({ brand: await brands.updateBrand(app.db, id, body) });
  });

  app.delete('/v1/admin/brands/:id', async (request, reply) => {
    await requirePermission(app.auth, request, { product: ['archive'] });
    const id = idParams(request.params);
    return reply.send({ brand: await brands.archiveBrand(app.db, id) });
  });

  // Products
  app.get('/v1/admin/products', async (request, reply) => {
    await requirePermission(app.auth, request, { product: ['read'] });
    const query = parseWith(productListQuerySchema, request.query);
    return reply.send(await products.listProducts(app.db, query));
  });

  app.post('/v1/admin/products', async (request, reply) => {
    await requirePermission(app.auth, request, { product: ['create'] });
    const body = parseWith(createProductSchema, request.body);
    const product = await products.createProduct(app.db, body);
    return reply.status(201).send({ product });
  });

  app.get('/v1/admin/products/:id', async (request, reply) => {
    await requirePermission(app.auth, request, { product: ['read'] });
    const id = idParams(request.params);
    return reply.send({ product: await products.getProduct(app.db, id) });
  });

  app.patch('/v1/admin/products/:id', async (request, reply) => {
    await requirePermission(app.auth, request, { product: ['update'] });
    const id = idParams(request.params);
    const body = parseWith(updateProductSchema, request.body);
    return reply.send({ product: await products.updateProduct(app.db, id, body) });
  });

  app.delete('/v1/admin/products/:id', async (request, reply) => {
    await requirePermission(app.auth, request, { product: ['archive'] });
    const id = idParams(request.params);
    return reply.send({ product: await products.archiveProduct(app.db, id) });
  });

  // Variants
  app.get('/v1/admin/variants', async (request, reply) => {
    await requirePermission(app.auth, request, { product: ['read'] });
    const query = parseWith(variantListQuerySchema, request.query);
    return reply.send(await variants.listVariants(app.db, query));
  });

  app.get('/v1/admin/variants/:id', async (request, reply) => {
    await requirePermission(app.auth, request, { product: ['read'] });
    const id = idParams(request.params);
    return reply.send({ variant: await variants.getVariant(app.db, id) });
  });

  app.post('/v1/admin/products/:id/variants', async (request, reply) => {
    await requirePermission(app.auth, request, { product: ['create'] });
    const productId = idParams(request.params);
    const body = parseWith(createProductVariantSchema, request.body);
    const variant = await variants.createVariant(app.db, productId, body);
    return reply.status(201).send({ variant });
  });

  app.patch('/v1/admin/variants/:id', async (request, reply) => {
    await requirePermission(app.auth, request, { product: ['update'] });
    const id = idParams(request.params);
    const body = parseWith(updateProductVariantSchema, request.body);
    return reply.send({ variant: await variants.updateVariant(app.db, id, body) });
  });

  app.delete('/v1/admin/variants/:id', async (request, reply) => {
    await requirePermission(app.auth, request, { product: ['archive'] });
    const id = idParams(request.params);
    return reply.send({ variant: await variants.archiveVariant(app.db, id) });
  });
};

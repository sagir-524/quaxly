import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { apiReference } from '@scalar/nestjs-api-reference';
import { cleanupOpenApiDoc } from 'nestjs-zod';

export const OPENAPI_DOCS_PATH = 'api/docs';
export const OPENAPI_JSON_PATH = 'api/openapi.json';

/**
 * Builds the OpenAPI document from controllers + Zod DTOs (via nestjs-zod),
 * serves the raw spec at /api/openapi.json and the Scalar UI at /api/docs.
 */
export function setupOpenApi(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('Quaxly API')
    .setDescription('Inventory and order management API')
    .setVersion('0.0.1')
    .addCookieAuth('access_token')
    .build();

  const document = cleanupOpenApiDoc(SwaggerModule.createDocument(app, config));

  SwaggerModule.setup(OPENAPI_DOCS_PATH, app, document, {
    swaggerUiEnabled: false,
    jsonDocumentUrl: OPENAPI_JSON_PATH,
    yamlDocumentUrl: 'api/openapi.yaml',
  });

  app.use(`/${OPENAPI_DOCS_PATH}`, apiReference({ content: document }));
}

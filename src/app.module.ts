/**
 * @file Modulo raiz de la aplicacion.
 * @module app.module
 */

import { ApolloDriver, type ApolloDriverConfig } from '@nestjs/apollo';
import { Module } from '@nestjs/common';
import { GraphQLModule } from '@nestjs/graphql';
import { CommonModule } from './common/common.module';
import { appConfig } from './config/app.config';
import { SamplesModule } from './samples/samples.module';

/**
 * Ensambla el servidor: los aspectos transversales ({@link CommonModule}), la
 * API GraphQL y el catalogo de muestras ({@link SamplesModule}).
 *
 * GraphQL se configura en modo *code first*: el esquema se genera en memoria a
 * partir de los decoradores de los modelos y resolvers, por lo que no existe un
 * archivo `.graphql` que mantener sincronizado a mano.
 */
@Module({
  imports: [
    CommonModule,
    GraphQLModule.forRoot<ApolloDriverConfig>({
      driver: ApolloDriver,
      autoSchemaFile: true,
      sortSchema: true,
      graphiql: appConfig.nodeEnv !== 'production',
    }),
    SamplesModule,
  ],
})
export class AppModule {}

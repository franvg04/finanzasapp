import { a, defineData, type ClientSchema } from '@aws-amplify/backend';

const schema = a
  .schema({
    Transaction: a
      .model({
        type: a.enum(['INCOME', 'EXPENSE']),
        amount: a.float().required(),
        category: a.string().required(),
        date: a.date().required(),
        description: a.string(),
      })
      // Cada usuario solo puede leer y escribir sus propios movimientos
      .authorization((allow) => [allow.owner()]),
  });

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: { defaultAuthorizationMode: 'userPool' },
});

import { ApolloServer } from '@apollo/server';
import { startStandaloneServer } from '@apollo/server/standalone';
import dotenv from 'dotenv';
import jwt from 'jsonwebtoken';
import { typeDefs } from './schema.js';
import { resolvers } from './resolvers/index.js';
import { connectDB } from './db.js';
import Trainer from './models/Trainer.js';

dotenv.config();

const server = new ApolloServer({ typeDefs, resolvers });

await connectDB();

const { url } = await startStandaloneServer(server, {
  context: async ({ req }) => {
    const token = req.headers.authorization?.split(' ')[1];

    if (!token) return {};

    try {
      const decoded = jwt.verify(token, process.env.SUPER_SECRETO);
      const trainer = await Trainer.findById(decoded._id);
      console.log('Trainer autenticado:', trainer?.name);
      return { trainer };
    } catch (e) {
      console.log('Token invalido');
      return {};
    }
  },
  listen: { port: process.env.PORT || 4000 }
});

console.log(`Server ready at ${url}`);

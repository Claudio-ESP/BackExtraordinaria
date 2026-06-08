import { GraphQLError } from 'graphql';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import Pokemon from '../models/Pokemon.js';
import OwnedPokemon from '../models/OwnedPokemon.js';
import Trainer from '../models/Trainer.js';

const requireAuth = (context) => {
  if (!context.trainer) {
    throw new GraphQLError('No autenticado');
  }
  return context.trainer;
};

const rand = () => Math.floor(Math.random() * 100) + 1;

export const resolvers = {
  Query: {
    me: async (_, __, context) => {
      if (!context.trainer) return null;
      return Trainer.findById(context.trainer._id);
    },
    pokemons: async (_, { page = 1, size = 10 }) => {
      const skip = (page - 1) * size;
      return Pokemon.find().skip(skip).limit(size);
    },
    pokemon: async (_, { id }) => {
      try {
        return await Pokemon.findById(id);
      } catch {
        return null;
      }
    }
  },

  Mutation: {
    startJourney: async (_, { name, password }) => {
      const existing = await Trainer.findOne({ name });
      if (existing) {
        throw new GraphQLError('Ya existe un entrenador con ese nombre');
      }
      const hashed = await bcrypt.hash(password, 10);
      const trainer = await Trainer.create({ name, password: hashed, pokemons: [] });
      console.log('Nuevo entrenador creado:', trainer.name);
      return jwt.sign({ _id: trainer._id }, process.env.SUPER_SECRETO);
    },

    login: async (_, { name, password }) => {
      const trainer = await Trainer.findOne({ name });
      if (!trainer) {
        throw new GraphQLError('Credenciales incorrectas');
      }
      const valid = await bcrypt.compare(password, trainer.password);
      if (!valid) {
        throw new GraphQLError('Credenciales incorrectas');
      }
      console.log('Login correcto para:', trainer.name);
      return jwt.sign({ _id: trainer._id }, process.env.SUPER_SECRETO);
    },

    createPokemon: async (_, args, context) => {
      requireAuth(context);
      const pokemon = await Pokemon.create(args);
      console.log('Pokemon creado:', pokemon.name);
      return pokemon;
    },

    catchPokemon: async (_, { pokemonId, nickname }, context) => {
      const trainer = requireAuth(context);
      const trainerDoc = await Trainer.findById(trainer._id);

      if (trainerDoc.pokemons.length >= 6) {
        throw new GraphQLError('Tu equipo esta lleno, no puedes capturar mas pokemons');
      }

      const pokemon = await Pokemon.findById(pokemonId);
      if (!pokemon) {
        throw new GraphQLError('Pokemon no encontrado');
      }

      const owned = await OwnedPokemon.create({
        pokemon: pokemonId,
        nickname,
        attack: rand(),
        defense: rand(),
        speed: rand(),
        special: rand(),
        level: rand()
      });

      trainerDoc.pokemons.push(owned._id);
      await trainerDoc.save();

      return owned;
    },

    freePokemon: async (_, { ownedPokemonId }, context) => {
      const trainer = requireAuth(context);
      const trainerDoc = await Trainer.findById(trainer._id);

      const belongs = trainerDoc.pokemons.find(
        (id) => id.toString() === ownedPokemonId
      );

      if (!belongs) {
        throw new GraphQLError('Este pokemon no te pertenece');
      }

      await OwnedPokemon.findByIdAndDelete(ownedPokemonId);
      trainerDoc.pokemons = trainerDoc.pokemons.filter(
        (id) => id.toString() !== ownedPokemonId
      );
      await trainerDoc.save();

      return trainerDoc;
    }
  },

  OwnedPokemon: {
    pokemon: async (parent) => {
      return Pokemon.findById(parent.pokemon);
    }
  },

  Trainer: {
    pokemons: async (parent) => {
      return OwnedPokemon.find({ _id: { $in: parent.pokemons } });
    }
  }
};

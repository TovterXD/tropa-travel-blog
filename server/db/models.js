import 'dotenv/config'
import { Sequelize, DataTypes as T } from 'sequelize'
if (!process.env.DATABASE_URL) throw Error('Настройте DATABASE_URL в .env')
export const db = new Sequelize(process.env.DATABASE_URL, {
  logging: false,
  define: { timestamps: false, freezeTableName: true },
})
const id = { type: T.INTEGER, primaryKey: true, autoIncrement: true }
export const User = db.define('users', {
  id,
  name: T.STRING,
  email: T.STRING,
  passwordHash: T.STRING,
  bio: { type: T.TEXT, defaultValue: '' },
})
export const Session = db.define('sessions', {
  id: { type: T.UUID, primaryKey: true },
  userId: T.INTEGER,
  expiresAt: T.DATE,
})
export const Article = db.define('articles', {
  id,
  title: T.STRING,
  body: T.TEXT,
  category: T.STRING,
  cover: T.STRING,
  authorId: T.INTEGER,
  featured: T.INTEGER,
  createdAt: { type: T.DATE, defaultValue: T.NOW },
})
export const Favorite = db.define('favorites', {
  userId: { type: T.INTEGER, primaryKey: true },
  articleId: { type: T.INTEGER, primaryKey: true },
})
Article.belongsTo(User, { as: 'author', foreignKey: 'authorId' })
Article.hasMany(Favorite, { as: 'marks', foreignKey: 'articleId' })
User.belongsToMany(Article, { through: Favorite, foreignKey: 'userId', otherKey: 'articleId' })
Session.belongsTo(User, { foreignKey: 'userId' })

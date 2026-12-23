CREATE TABLE users (
 id SERIAL PRIMARY KEY,
 name VARCHAR(50) NOT NULL,
 email VARCHAR(254) UNIQUE NOT NULL,
 "passwordHash" TEXT NOT NULL,
 bio TEXT NOT NULL DEFAULT ''
);
CREATE TABLE sessions (
 id UUID PRIMARY KEY,
 "userId" INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 "expiresAt" TIMESTAMPTZ NOT NULL
);
CREATE TABLE articles (
 id SERIAL PRIMARY KEY,
 title VARCHAR(120) NOT NULL,
 category VARCHAR(32) NOT NULL,
 body TEXT NOT NULL,
 cover TEXT NOT NULL,
 "authorId" INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 featured INTEGER UNIQUE,
 "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX articles_latest ON articles ("createdAt" DESC, id DESC);
CREATE INDEX articles_owner ON articles ("authorId");
CREATE TABLE favorites (
 "userId" INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 "articleId" INTEGER NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
 PRIMARY KEY ("userId","articleId")
);
CREATE INDEX favorites_article ON favorites ("articleId");

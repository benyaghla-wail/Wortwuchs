-- Creating Tables --
-- Create "users" Table --
CREATE TABLE users (
	id SERIAL PRIMARY KEY,
	email TEXT NOT NULL UNIQUE,
	password TEXT NOT NULL,
	created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
)

-- Create "vocabulary_words" Table --
CREATE TABLE vocabulary_words (
	id SERIAL PRIMARY KEY,
	word TEXT NOT NULL,
	difficulty TEXT NOT NULL DEFAULT 'medium'
	CHECK (difficulty IN ('easy', 'medium', 'hard')),
	meaning TEXT,
	example_sentence TEXT,
	next_review_at TIMESTAMPTZ,
	created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
	user_id INTEGER REFERENCES users(id)
)

-- Create "review_attempts" Table --
CREATE TABLE review_attempts (
	id SERIAL PRIMARY KEY,
	result  BOOLEAN,
	reviewed_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
	vocabulary_word_id INTEGER REFERENCES vocabulary_words(id) ON DELETE CASCADE 
)
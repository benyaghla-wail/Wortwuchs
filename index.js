import express from "express";
import bodyParser from "body-parser";
import pg from "pg";
import env from "dotenv";

const app = express();
const port = 4000;

env.config();

const db = new pg.Client({
    user : process.env.PG_USER,
    host : process.env.PG_HOST,
    database : process.env.PG_DATABASE,
    password : process.env.PG_PASSWORD,
    port : process.env.PG_PORT
})
db.connect();

app.use(bodyParser.urlencoded({extended: true}));
app.use(express.static("public"));

//////////// Get Home page ////////////
app.get("/home", (req, res) => {
    res.render("home.ejs");
})

//////////// Display My Vocabulary page ////////////
app.get("/my-vocabulary", async (req, res) => {
    //const userID = req.user.id; // related to the authentication part to specify the displayed list according to the connected user.
    const result = await db.query("SELECT * From vocabulary_words WHERE user_id = $1", [1]);
    res.render("my-vocabulary.ejs", {item : result.rows});
});

//////////// Add a new word ////////////
app.post("/add", async (req, res)=>{
    const new_word = req.body.word;
    const difficulty = req.body.difficulty;
    const meaning = req.body.meaning;
    const example_sentence = req.body.example_sentence;
    

   await db.query("INSERT INTO vocabulary_words (word, difficulty, meaning, example_sentence) VALUES ($1, $2, $3, $4)", [new_word, difficulty, meaning, example_sentence]);
   res.redirect("myVocabularies");
});

//////////// Edit a word ////////////
app.post("/edit", async (req, res) => {
    const wordID = req.body.word_id;
    const editedWord = req.body.edited_word;
    const editedDifficulty = req.body.edited_difficulty;
    const editedMeaning = req.body.edited_meaning;
    const editedExampleSentence = req.body.edited_example_sentence;
    
    await db.query("UPDATE vocabulary_words SET word = $1, difficulty = $2, meaning = $3, example_sentence = $4 WHERE id = $5", [editedWord, editedDifficulty, editedMeaning, editedExampleSentence, wordID]);
    res.redirect("myVocabularies");
});

//////////// Delete an existing word ////////////
app.post("/delete", async (req, res) => {
    const wordID = req.body.word_id;
    
    await db.query("DELETE FROM vocabulary_words WHERE id = $1", [wordID]); 
    res.redirect("myVocabularies");
});

app.listen(port, () => {
    console.log("Server running on port : ", port);
})
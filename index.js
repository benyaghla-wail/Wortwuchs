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

//////////// get the Modify page ////////////
///// this rout will be executed when you want to add a new Word /////
app.get("/new", (req, res) => {
    res.render("modify.ejs");
});
///// This rout will be executed when you want to update a word, so you pass the words id using a rout parameter ///// 
app.get("/new/:updatedItemId", async (req, res) => {
    const updatedItemId = req.params.updatedItemId;
    const result = await db.query("SELECT * FROM vocabulary_words WHERE id = $1", [updatedItemId]);

    res.render("modify.ejs", {item: result.rows[0]});
}); 

//////////// Add a new word ////////////
app.post("/add", async (req, res)=>{
    const new_word = req.body.word;
    const difficulty = req.body.level;
    const meaning = req.body.meaning;
    const example_sentence = req.body.example_sentence;
    //const userID = req.user.id; // related to the authentication part to associated the new word to his user. 
    
    await db.query("INSERT INTO vocabulary_words (word, difficulty, meaning, example_sentence, user_id) VALUES ($1, $2, $3, $4, $5)", [new_word, difficulty, meaning, example_sentence, 1]);
    res.redirect("/my-vocabulary");
});

//////////// Edit a word ////////////
app.post("/edit", async (req, res) => {
    const wordID = req.body.word_id;
    const editedWord = req.body.word;
    const editedDifficulty = req.body.level;
    const editedMeaning = req.body.meaning;
    const editedExampleSentence = req.body.example_sentence;
    
    await db.query("UPDATE vocabulary_words SET word = $1, difficulty = $2, meaning = $3, example_sentence = $4 WHERE id = $5", [editedWord, editedDifficulty, editedMeaning, editedExampleSentence, wordID]);
    res.redirect("/my-vocabulary");
});

//////////// Delete an existing word ////////////
app.post("/delete/:deletedItemId", async (req, res) => {
    const deletedItemId = req.params.deletedItemId ;
    
    await db.query("DELETE FROM vocabulary_words WHERE id = $1", [deletedItemId]); 
    res.redirect("/my-vocabulary");
});

app.listen(port, () => {
    console.log("Server running on port : ", port);
})
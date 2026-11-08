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

let currentWord = "";
let currentIndex = 0;
let reviewType = "";
let finishedReview ;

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

//////////// Get the Modify page ////////////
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

//////////// Get the Review page ////////////
app.get("/review", async (req, res) => {
    //const userID = req.user.id; // related to the authentication part to select the due words according to the user.
    
    //This query allows us to retrieve all the due words that need to be reviewed and send it to remember the user.
    const result = await db.query("SELECT * FROM vocabulary_words WHERE user_id = $1 AND next_review_at <= CURRENT_TIMESTAMP ", [1]);
    const totalWords = result.rows.length;
    
    res.render("review.ejs", {total: totalWords});
});

//////////// for the scheduled review  ////////////
app.get("/scheduled-review", async (req, res) => {
    //const userID = req.user.id; // related to the authentication part to select the due words according to the user.
    currentWord = "";
    currentIndex = 0;
    reviewType = "scheduled";
    finishedReview = false;

    //This query allows us to retrieve all the due words that need to be reviewed 
    const result = await db.query("SELECT * FROM vocabulary_words WHERE user_id = $1 AND next_review_at <= CURRENT_TIMESTAMP ORDER BY next_review_at ASC", [1]);
    const totalWords = result.rows.length;
    currentWord = result.rows[0].word;
    
    res.render("review.ejs", {item: result.rows[0], total: totalWords, number: currentIndex + 1});
});

//////////// for the free review  ////////////
app.get("/free-review", async (req, res) => {
    //const userID = req.user.id; // related to the authentication part to select the due words according to the user.
    currentWord = "";
    currentIndex = 0;
    reviewType = "free";
    finishedReview = false;

    //This query allows us to retrieve all the words to be reviewed 
    const result = await db.query("SELECT * FROM vocabulary_words WHERE user_id = $1 ORDER BY id ASC", [1]);
    const totalWords = result.rows.length;
    currentWord = result.rows[0].word;
    
    res.render("review.ejs", {item: result.rows[0], total: totalWords, number: currentIndex + 1});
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

//////////// to get the word searched by the user ////////////
app.post("/search", async (req, res) => {
    const searchedWord = req.body.searchedWord ;
    const result = await db.query("SELECT * FROM vocabulary_words WHERE LOWER(word) LIKE '%' || $1 || '%' ", [searchedWord.toLowerCase()]);
    
    if(result.rows.length == 0) {
        res.redirect("/my-vocabulary");
    } else {
        res.render("my-vocabulary.ejs", {item : result.rows});
    }
}); 

//////////// to filter the words according to the selected level of difficulty by the user ////////////
app.post("/filter", async (req, res) => {
    const selectedDifficulty = req.body.level ;
    //const userID = req.user.id; //related to the authentication part to filter the words that have the selected level according to the user.
    
    const result = await db.query("SELECT * FROM vocabulary_words WHERE difficulty = $1 AND user_id=$2", [selectedDifficulty, 1]);
    if(result.rows.length == 0) {
        res.redirect("/my-vocabulary");
    } else {
        res.render("my-vocabulary.ejs", {item : result.rows});
    }
});

//////////// to get the list of words (ordered / unordered) alphabetically.  ////////////
app.post("/sort", async (req, res) => {
    const value = req.body.sorting_way;
    //const userID = req.user.id; //related to the authentication part to order the words that are associated to the user.
    
    if(value === "A-To-Z"){
        const result = await db.query("SELECT * FROM vocabulary_words WHERE user_id = $1 ORDER BY word ASC", [1]);
        res.render("my-vocabulary.ejs", {item: result.rows});
    } else {
        const result = await db.query("SELECT * FROM vocabulary_words WHERE user_id = $1 ORDER BY word DESC", [1]);
        res.render("my-vocabulary.ejs", {item: result.rows});
    }
    
});

//////////// to check the answer and update words level difficulty  ////////////
app.post("/check", async (req, res) => {
    //to check if the user finished the review or not.
    if(!finishedReview){
        //const userID = req.user.id; // related to the authentication part to select the due words according to the user.
        const answer = req.body.answer;
        let correct ;
        // check answer in case of the user starts scheduled review. 
        if(reviewType === "scheduled"){
            const response = await db.query("SELECT * FROM vocabulary_words WHERE user_id = $1 AND word = $2", [1, currentWord]);
            const currentWordId = response.rows[0].id;
            //Save review results. 
            if(answer.toLowerCase() === currentWord.toLocaleLowerCase()){
                correct= "true";
                await db.query("INSERT INTO review_attempts(result, vocabulary_word_id) VALUES($1, $2)", [correct, response.rows[0].id]);
            } else {
                correct= "false";
                await db.query("INSERT INTO review_attempts(result, vocabulary_word_id) VALUES($1, $2)", [correct, response.rows[0].id]);
            }
            // update the difficulty and the next_review_at
            const updatedLevel = await calculateDifficulty(currentWordId);
            const daysInterval = getReviewInterval(updatedLevel);
            if(daysInterval!= null){
                await db.query("UPDATE vocabulary_words SET difficulty = $1, next_review_at = next_review_at + ($2 * interval '1 days') WHERE id = $3", [updatedLevel, daysInterval, currentWordId]);
            }
        }

        //This condition allows us to know which type of review the user practice, so that we know which vocabulary list we get it.  
        let result = [];
        if(reviewType === "scheduled"){
            result = await db.query("SELECT * FROM vocabulary_words WHERE user_id = $1 AND next_review_at <= CURRENT_TIMESTAMP ORDER BY next_review_at ASC ", [1]);
        } else {
            result = await db.query("SELECT * FROM vocabulary_words WHERE user_id = $1 ORDER BY id ASC ", [1]);
        }
        const totalWords = result.rows.length;
        const allVocabulary = result.rows;

        //// get the index of the current word.
        currentIndex = allVocabulary.findIndex((item) => item.word == currentWord);
        const nextIndex = currentIndex + 1;
        
        if(nextIndex < allVocabulary.length){
            currentWord = allVocabulary[nextIndex].word;
            res.render("review.ejs", {item: allVocabulary[nextIndex], total: totalWords, number: nextIndex + 1});
        } else {
            finishedReview = "true";
            res.render("review.ejs", {item: "You have finished the review session!", end : true});
        }
    } else {
        res.redirect("/review");
    }
});

//////////// This function update the difficulty level according to the test result of the user ////////////
async function calculateDifficulty(currentWordId){
    const result = await db.query("SELECT * FROM review_attempts WHERE vocabulary_word_id = $1 ORDER BY reviewed_at DESC LIMIT 5", [currentWordId]);
    // the difficulty will not be calculated until the word has at least 5 scheduled review attempts.
    if(result.rows.length < 5){
        return null;
    } else {
        
        let correctAnswers = 0 ;
        for(let i=0; i < result.rows.length; i++){
            if(result.rows[i].result){
                correctAnswers = correctAnswers + 1;
            }
        } 
        const percentage = (correctAnswers / 5) * 100;
        if(percentage >= 90){
            return "easy";
        }
        if(percentage >= 50 && percentage < 90){
            return "medium";
        }
        if(percentage < 50){
            return "hard";
        }
    }
}

//////////// This function returns the days interval according to the words difficulty. ////////////
function getReviewInterval(difficulty){
    switch (difficulty){
        case "easy": return 10;
        case "medium": return 5;
        case "hard": return 2;
    }
}

app.listen(port, () => {
    console.log("Server running on port : ", port);
})
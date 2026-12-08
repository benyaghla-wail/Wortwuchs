import express from "express";
import bodyParser from "body-parser";
import pg from "pg";
import env from "dotenv";
import bcrypt from "bcrypt";
import session from "express-session";
import passport from "passport";
import {Strategy} from "passport-local";
import GoogleStrategy from "passport-google-oauth2"; 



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

const saltRounds = Number(process.env.BCRYPT_SALT_ROUNDS);

let currentWord = "";
let currentIndex = 0;
let reviewType = "";
let finishedReview ;
let totalWords ;
let cpt = 0;
let wordChecked = false;

app.use(session({
    secret:  process.env.SESSION_SECRET,
    resave: false,
    savUninitialized: false,
    cookie: {
        maxAge: 1000 * 60 * 60 * 24
    }
}));
app.use(passport.initialize());
app.use(passport.session());

app.use(bodyParser.urlencoded({extended: true}));
app.use(express.static("public"));

//////////// Get Authentication page ////////////
app.get("/", (req, res) => {
    if(req.isAuthenticated()){
        res.redirect("/home");
    } else {
        res.render("login.ejs");
    }
});

//////////// Get Home page ////////////
app.get("/home", (req, res) => {
    if(req.isAuthenticated()){
        res.render("home.ejs");
    } else {
        res.redirect("/");
    }
})

//////////// Display My Vocabulary page ////////////
app.get("/my-vocabulary", async (req, res) => {
    if(req.isAuthenticated()){
        const userID = req.user.id; // related to the authentication part to specify the displayed list according to the connected user.
        const result = await db.query("SELECT * From vocabulary_words WHERE user_id = $1", [userID]);
        if(result.rows.length === 0){
            res.render("my-vocabulary.ejs", {text: "Start with your first word!"});
        } else {
            res.render("my-vocabulary.ejs", {item : result.rows});
        }
    } else {
        res.redirect("/");
    }   
});

//////////// Get the Modify page ////////////
///// this rout will be executed when you want to add a new Word /////
app.get("/new", (req, res) => {
    if(req.isAuthenticated()){
        res.render("modify.ejs");
    } else {
        res.redirect("/");
    }
});

///// This rout will be executed when you want to update a word, so you pass the words id using a rout parameter ///// 
app.get("/new/:updatedItemId", async (req, res) => {
    if(req.isAuthenticated()){
        const userID = req.user.id; //related to the authentication part, specifically to retrieve data associated with a particular user.
        const updatedItemId = req.params.updatedItemId;
        const result = await db.query("SELECT * FROM vocabulary_words WHERE id = $1 AND user_id = $2", [updatedItemId, userID]);

        res.render("modify.ejs", {item: result.rows[0]});
    } else {
        res.redirect("/");
    }
}); 

//////////// Get the Review page ////////////
app.get("/review", async (req, res) => {
    if(req.isAuthenticated()){
        const userID = req.user.id; // related to the authentication part to select the due words according to the user.
        
        const response = await db.query("SELECT * FROM vocabulary_words WHERE user_id = $1", [userID]);
        // to check if the user's list is empty
        if(response.rows.length === 0){
            res.render("review.ejs", {text: "You should learn at least one new word."});
        } else {
            //This query allows us to retrieve all the due words that need to be reviewed and send it to remember the user.
            const result = await db.query("SELECT * FROM vocabulary_words WHERE user_id = $1 AND next_review_at < DATE_TRUNC('day', CURRENT_TIMESTAMP) + interval '1 day' ", [userID]);
            totalWords = result.rows.length;        
            res.render("review.ejs", {total: totalWords});
        }
        
    } else {
        res.redirect("/");
    }
});

//////////// for the scheduled review  ////////////
app.get("/scheduled-review", async (req, res) => {
    if(req.isAuthenticated()){
        const userID = req.user.id; // related to the authentication part to select the due words according to the user.
        currentWord = "";
        currentIndex = 0;
        reviewType = "scheduled";
        finishedReview = false;
        
        //This query allows us to retrieve all the due words that need to be reviewed 
        const result = await db.query("SELECT * FROM vocabulary_words WHERE user_id = $1 AND next_review_at < DATE_TRUNC('day', CURRENT_TIMESTAMP) + interval '1 day' ORDER BY next_review_at ASC", [userID]);
        if(result.rows.length === 0){
            res.render("review.ejs", {text: "You should learn at least one new word."});
        } else {
            totalWords = result.rows.length;
            currentWord = result.rows[0].word;
            cpt = 1;
            res.render("review.ejs", {item: result.rows[0], total: totalWords, number: cpt});
        }
    } else {
        res.redirect("/");
    }
});

//////////// for the free review  ////////////
app.get("/free-review", async (req, res) => {
    if(req.isAuthenticated()){
        const userID = req.user.id; // related to the authentication part to select the due words according to the user.
        currentWord = "";
        currentIndex = 0;
        reviewType = "free";
        finishedReview = false;

        //This query allows us to retrieve all the words to be reviewed 
        const result = await db.query("SELECT * FROM vocabulary_words WHERE user_id = $1 ORDER BY id ASC", [userID]);
        if(result.rows.length === 0){
            res.render("review.ejs", {text: "You should learn at least one new word."});
        } else {
            totalWords = result.rows.length;
            currentWord = result.rows[0].word;
            cpt = 1;
            res.render("review.ejs", {item: result.rows[0], total: totalWords, number: currentIndex + 1});
        }
    } else {
        res.redirect("/");
    }
});

//////////// Get the Dashboard page  ////////////
app.get("/dashboard", async (req, res) => {
    if(req.isAuthenticated()){
        const userID = req.user.id; // related to the authentication part to retrieve all the words added by the user.
        //Get all collected vocabulary
        const result_all = await db.query("SELECT * FROM vocabulary_words WHERE user_id = $1", [userID]);
        //Get due words for review
        const result_due = await db.query("SELECT * FROM vocabulary_words WHERE user_id = $1 AND next_review_at < DATE_TRUNC('day', CURRENT_TIMESTAMP) + interval '1 day' ", [userID]);
        //Get the accuracy in the last 15 days
        const result_accuracy = await db.query("SELECT * FROM vocabulary_words INNER JOIN review_attempts ON vocabulary_words.id = review_attempts.vocabulary_word_id WHERE user_id = $1 AND reviewed_at >= CURRENT_TIMESTAMP - interval '15 days'",[userID]);
        const accuracy = calculateAccuracy(result_accuracy.rows);
        //Get overdue words
        const result_overdue = await db.query("SELECT * FROM vocabulary_words WHERE user_id = $1 AND next_review_at < DATE_TRUNC('day',CURRENT_TIMESTAMP) ", [userID]);
        //Get the percentage of each difficulty level
        const levels_stats = calculateLevelsStatistics(result_all.rows);
        //Get the upcoming reviews for 'tomorrow', 'in 2 days', and 'in 3 days'
        const result_rev_tomorrow = await db.query("SELECT * FROM vocabulary_words WHERE user_id = $1 AND next_review_at >= DATE_TRUNC('day',CURRENT_TIMESTAMP) + interval '1 day' AND next_review_at < DATE_TRUNC('day',CURRENT_TIMESTAMP) + interval '2 day'", [userID]);
        const result_rev_2days = await db.query("SELECT * FROM vocabulary_words WHERE user_id = $1 AND next_review_at >= DATE_TRUNC('day',CURRENT_TIMESTAMP) + interval '2 day' AND next_review_at < DATE_TRUNC('day',CURRENT_TIMESTAMP) + interval '3 day'", [userID]);
        const result_rev_3days = await db.query("SELECT * FROM vocabulary_words WHERE user_id = $1 AND next_review_at >= DATE_TRUNC('day',CURRENT_TIMESTAMP) + interval '3 day' AND next_review_at < DATE_TRUNC('day',CURRENT_TIMESTAMP) + interval '4 day'", [userID]);
        
        if(result_overdue.rows.length === 0){
            res.render("dashboard.ejs", 
                {
                    totalWords : result_all.rows.length,
                    dueWords : result_due.rows.length,
                    accuracy : accuracy,
                    levels : levels_stats,
                    reviewTomorrow : result_rev_tomorrow.rows.length,
                    review2days : result_rev_2days.rows.length,
                    review3days: result_rev_3days.rows.length,
                }
            );    
        } else {
            res.render("dashboard.ejs", 
                {
                    totalWords : result_all.rows.length,
                    dueWords : result_due.rows.length,
                    accuracy : accuracy,
                    overdueWords : result_overdue.rows.length,
                    levels : levels_stats,
                    reviewTomorrow : result_rev_tomorrow.rows.length,
                    review2days : result_rev_2days.rows.length,
                    review3days: result_rev_3days.rows.length,
                }
            ); 
        }
    } else {
        res.redirect("/");
    }   
});

//////////// Log out route ////////////
app.get("/logout", (req, res) => {
    if(req.isAuthenticated()){
        req.logout((err) => {
            if(err) console.log(err);
            res.redirect("/");
        });
    } else {
        res.redirect("/");
    }
});

//////////// this is going to be hit up when the user clicks on "Log in with Google" or "Sign up with Google" then you will get the Google sign in screen ////////////
app.get("/auth/google", passport.authenticate("google", {
    scope: ["profile", "email"],
    prompt: 'select_account'
}));

//////////// Google will redirect the user to this callback route after successfully signing in ////////////
app.get("/auth/google/home", passport.authenticate("google", {
    successRedirect: "/home",
    failureRedirect: "/",
}))

//////////// Add a new word ////////////
app.post("/add", async (req, res)=>{
    const new_word = req.body.word;
    const difficulty = req.body.level;
    const meaning = req.body.meaning;
    const example_sentence = req.body.example_sentence;
    const userID = req.user.id; // related to the authentication part to associated the new word to his user. 
    const daysInterval = getReviewInterval(difficulty);

    await db.query("INSERT INTO vocabulary_words (word, difficulty, meaning, example_sentence, next_review_at, user_id) VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP + ($5 * interval '1 days'), $6)", [new_word, difficulty, meaning, example_sentence, daysInterval, userID]);
    res.redirect("/my-vocabulary");
});

//////////// Edit a word ////////////
app.post("/edit", async (req, res) => {
    const wordID = req.body.word_id;
    const editedWord = req.body.word;
    const editedDifficulty = req.body.level;
    const editedMeaning = req.body.meaning;
    const editedExampleSentence = req.body.example_sentence;
    const userID = req.user.id; //related to the authentication part, specifically updating a word associated with a particular user.

    await db.query("UPDATE vocabulary_words SET word = $1, difficulty = $2, meaning = $3, example_sentence = $4 WHERE id = $5 AND user_id = $6", [editedWord, editedDifficulty, editedMeaning, editedExampleSentence, wordID, userID]);
    res.redirect("/my-vocabulary");
});

//////////// Delete an existing word ////////////
app.post("/delete/:deletedItemId", async (req, res) => {
    const userID = req.user.id; //related to the authentication part, specifically deleting a word associated with a particular user.
    const deletedItemId = req.params.deletedItemId ;
    
    await db.query("DELETE FROM vocabulary_words WHERE id = $1 AND user_id = $2", [deletedItemId, userID]); 
    res.redirect("/my-vocabulary");
});

//////////// to get the word searched by the user ////////////
app.post("/search", async (req, res) => {
    const userID = req.user.id; //related to the authentication part, specifically searching for a word within the user's list.
    const searchedWord = req.body.searchedWord ;
    const result = await db.query("SELECT * FROM vocabulary_words WHERE LOWER(word) LIKE '%' || $1 || '%' AND user_id = $2", [searchedWord.toLowerCase(), userID]);
    
    if(result.rows.length == 0) {
        res.redirect("/my-vocabulary");
    } else {
        res.render("my-vocabulary.ejs", {item : result.rows});
    }
}); 

//////////// to filter the words according to the selected level of difficulty by the user ////////////
app.post("/filter", async (req, res) => {
    const selectedDifficulty = req.body.level ;
    const userID = req.user.id; //related to the authentication part to filter the words that have the selected level according to the user.
    
    const result = await db.query("SELECT * FROM vocabulary_words WHERE difficulty = $1 AND user_id=$2", [selectedDifficulty, userID]);
    if(result.rows.length == 0) {
        res.redirect("/my-vocabulary");
    } else {
        res.render("my-vocabulary.ejs", {item : result.rows});
    }
});

//////////// to get the list of words (ordered / unordered) alphabetically.  ////////////
app.post("/sort", async (req, res) => {
    const value = req.body.sorting_way;
    const userID = req.user.id; //related to the authentication part to order the words that are associated to the user.
    
    if(value === "A-To-Z"){
        const result = await db.query("SELECT * FROM vocabulary_words WHERE user_id = $1 ORDER BY word ASC", [userID]);
        if(result.rows.length == 0) {
            res.redirect("/my-vocabulary");
        } else {
            res.render("my-vocabulary.ejs", {item : result.rows});
        }
    } else {
        const result = await db.query("SELECT * FROM vocabulary_words WHERE user_id = $1 ORDER BY word DESC", [userID]);
        if(result.rows.length == 0) {
            res.redirect("/my-vocabulary");
        } else {
            res.render("my-vocabulary.ejs", {item : result.rows});
        }
    }
    
});

//////////// to check the answer and update words level difficulty  ////////////
app.post("/check", async (req, res) => {

        const userID = req.user.id; // related to the authentication part to select the due words according to the user.
        const answer = req.body.answer;
        let correct ;
        let currentVocabulary;
        // check answer in case of the user starts scheduled review. 
        if(reviewType === "scheduled"){
            wordChecked = true;
            const response = await db.query("SELECT * FROM vocabulary_words WHERE user_id = $1 AND word = $2", [userID, currentWord]);
            const currentWordId = response.rows[0].id;
            currentVocabulary = response.rows[0];
            //Save review results. 
            if(answer.toLowerCase() === response.rows[0].meaning.toLocaleLowerCase()){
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
                await db.query("UPDATE vocabulary_words SET difficulty = $1, next_review_at = CURRENT_TIMESTAMP + ($2 * interval '1 days') WHERE id = $3 AND user_id = $4", [updatedLevel, daysInterval, currentWordId, userID]);
            } else {
                switch (currentVocabulary.difficulty) {
                    case "easy" : 
                        await db.query("UPDATE vocabulary_words SET difficulty = $1, next_review_at = CURRENT_TIMESTAMP + ($2 * interval '1 days') WHERE id = $3 AND user_id = $4", [currentVocabulary.difficulty, 10, currentWordId, userID]);
                        break;
                    case "medium" : 
                        await db.query("UPDATE vocabulary_words SET difficulty = $1, next_review_at = CURRENT_TIMESTAMP + ($2 * interval '1 days') WHERE id = $3 AND user_id = $4", [currentVocabulary.difficulty, 5, currentWordId, userID]);
                        break;
                    case "hard" : 
                        await db.query("UPDATE vocabulary_words SET difficulty = $1, next_review_at = CURRENT_TIMESTAMP + ($2 * interval '1 days') WHERE id = $3 AND user_id = $4", [currentVocabulary.difficulty, 2, currentWordId, userID]);
                        break;
                }
            }
        } else {
            const response = await db.query("SELECT * FROM vocabulary_words WHERE user_id = $1 AND word = $2 ORDER BY id ASC ", [userID, currentWord]);
            currentVocabulary = response.rows[0] ;
            if(answer.toLowerCase() === response.rows[0].meaning.toLocaleLowerCase()){
                correct= "true";
            } else {
                correct= "false";
            }
        }
        
        //This condition allows us to know which type of review the user practice, so that we know which vocabulary list we get it.  
        let result = [];
        if(reviewType === "scheduled"){
            result = await db.query("SELECT * FROM vocabulary_words WHERE user_id = $1 AND next_review_at < DATE_TRUNC('day', CURRENT_TIMESTAMP) + interval '1 day' ORDER BY next_review_at ASC ", [userID]);
        } else {
            result = await db.query("SELECT * FROM vocabulary_words WHERE user_id = $1 ORDER BY id ASC ", [userID]);
        }
        
        if(correct === "true"){
            res.render("review.ejs", {item: currentVocabulary, total: totalWords, number: cpt, isCorrect: "true", userAnswer: answer});
        } else {
            res.render("review.ejs", {item: currentVocabulary, total: totalWords, number: cpt, isCorrect: "false", trueAnswer: currentVocabulary.meaning, userAnswer: answer});
        }
});

//////////// Retrieve the next word ////////////
app.post("/next", async (req, res) => {
    //to check if the user finished the review or not.
    if(!finishedReview){
        const userID = req.user.id; // related to the authentication part to select the due words according to the user.
        //This condition allows us to know which type of review the user practice, so that we know which vocabulary list we get it.  
        let result = [];
        if(reviewType === "scheduled"){
            if(wordChecked){
                wordChecked = false;
                result = await db.query("SELECT * FROM vocabulary_words WHERE user_id = $1 AND next_review_at < DATE_TRUNC('day', CURRENT_TIMESTAMP) + interval '1 day' ORDER BY next_review_at ASC ", [userID]);
                const restDueWords = result.rows.length;
                
                if(restDueWords === 0 || cpt + 1 > totalWords){
                    finishedReview = "true";
                    res.render("review.ejs", {item: "You have finished the review session!", end : true});
                } else {
                    currentWord = result.rows[0].word;
                    currentIndex = 0;
                    cpt++;
                    res.render("review.ejs", {item: result.rows[0], total: totalWords, number: cpt});
                }
            } else {
                result = await db.query("SELECT * FROM vocabulary_words WHERE user_id = $1 AND next_review_at < DATE_TRUNC('day', CURRENT_TIMESTAMP) + interval '1 day' ORDER BY next_review_at ASC ", [userID]);
                const restDueWords = result.rows.length;
                const nextIndex = currentIndex + 1;
                
                if(nextIndex < restDueWords && cpt + 1 <= totalWords){
                    currentIndex = nextIndex;
                    currentWord = result.rows[currentIndex].word;
                    cpt++;
                    res.render("review.ejs", {item: result.rows[currentIndex], total: totalWords, number: cpt});
                } else {
                    finishedReview = "true";
                    res.render("review.ejs", {item: "You have finished the review session!", end : true});
                }
            }
        } else {
            result = await db.query("SELECT * FROM vocabulary_words WHERE user_id = $1 ORDER BY id ASC ", [userID]);
            const allVocabulary = result.rows;
            currentIndex = allVocabulary.findIndex((item) => item.word == currentWord);
            const nextIndex = currentIndex + 1;
            
            if(nextIndex < allVocabulary.length){
                currentWord = result.rows[nextIndex].word;
                currentIndex = nextIndex;
                cpt ++;
                res.render("review.ejs", {item: result.rows[nextIndex], total: totalWords, number: cpt});
            } else {
                finishedReview = "true";
                res.render("review.ejs", {item: "You have finished the review session!", end : true});
            }
        }        
    } else {
        res.redirect("/review");
    }
});

//////////// To sign up a user ////////////
app.post("/register", async (req, res) => {
    const email = req.body.email;
    const password = req.body.password;
    const confirmPassword = req.body.confirmPassword;
    try{
        if(password === confirmPassword){
            const result = await db.query("SELECT * FROM users WHERE email = $1", [email]);
            if(result.rows.length === 0){
                bcrypt.hash(password, saltRounds, async (err, hash) => {
                    if(err){
                        console.log(err);
                    } else {
                        const result = await db.query("INSERT INTO users(email, password) VALUES ($1, $2) RETURNING *", [email, hash]);
                        const user = result.rows[0];
                        req.login(user, (err) => {
                            if(err){console.log(err);}
                            res.render("home.ejs");
                        });
                    }
                });
            } else {
                res.redirect("/");
            }
        } else {
            res.redirect("/");
        }
    } catch (err) {
        console.log(err);
    }
});

//////////// for Log in ////////////
app.post("/login", passport.authenticate("local", {
        successRedirect: "/home",
        failureRedirect: "/"
    })
);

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

//////////// This function returns the accuracy of the correct answers ////////////
function calculateAccuracy(data){
    if(data.length === 0){
        return 0;
    } else {
        let correctAnswers = 0;
        let accuracy ;
        
        for(let i=0; i < data.length; i++){
            if(data[i].result){
                correctAnswers++;
            }
        }
        accuracy = (correctAnswers/data.length) * 100;
        return Math.round(accuracy);
    }
}

//////////// This function returns un array of three objects, each object each an level and contain its own statistics  ////////////
function calculateLevelsStatistics(data){
    function Level(number, percentage){
        this.number = number;
        this.percentage = percentage;
    }
    let levels = []; 
    let easyNumber = 0;
    let mediumNumber = 0;
    let hardNumber = 0;
    
    if(data.length === 0){
        let easy = new Level(easyNumber, 0);
        let medium = new Level(mediumNumber, 0);
        let hard = new Level(hardNumber, 0);
        levels = [easy, medium, hard];
        return levels; 
    } else {
        for(let i=0; i < data.length; i++){
            if(data[i].difficulty === "easy"){
                easyNumber ++;
            }
            if(data[i].difficulty === "medium"){
                mediumNumber ++;
            }
            if(data[i].difficulty === "hard"){
                hardNumber ++;
            }
        }
        let easy = new Level(easyNumber, Math.round((easyNumber/data.length)*100));
        let medium = new Level(mediumNumber, Math.round((mediumNumber/data.length)*100));
        let hard = new Level(hardNumber, Math.round((hardNumber/data.length) * 100));
        levels = [easy, medium, hard];
        return levels;
    }
}

//////////// Local Strategy ////////////
passport.use(
    "local", 
    new Strategy({usernameField: 'email'}, async function verify(email, password, cb){
        try {
            const result = await db.query("SELECT * FROM users WHERE email = $1", [email]);
            if(result.rows.length === 0){
                //user not found
                return cb("User not found")
            } else {
                const user = result.rows[0];
                const savedPassword = user.password;
                bcrypt.compare(password, savedPassword, (err, valid) => {
                    if(err){
                        console.log("Error comparing passwords : ", err);
                        return cb(err);
                    } else {
                        if(valid){
                            return cb(null, user);
                        } else {
                            return cb(null, false);
                        }
                    }
                });
            }
        } catch (err) {
            console.log(err);
        }
    })
);

//////////// Google Strategy ////////////
passport.use(
    "google",
    new GoogleStrategy({
        clientID: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        callbackURL: "http://localhost:4000/auth/google/home",
        userProfileURL: "https://www.googleapis.com/oauth2/v3/userinfo"
    }, async (accessToken, refreshToken, profile, cb) => {
        try {
            const result = await db.query("SELECT * FROM users WHERE email = $1", [profile.email]);
            if(result.rows.length === 0){
                const newUser = await db.query("INSERT INTO users (email, password) VALUES ($1, $2) RETURNING *", [profile.email, "google"]);
                cb(null, newUser.rows[0]);
            } else {
                // already existing user
                cb(null, result.rows[0]);
            }
        } catch (err) {
            cb(err);
        }
    })
);

passport.serializeUser((user, cb) => {
    cb(null, user);
});
passport.deserializeUser((user, cb) => {
    cb(null, user);
});
app.listen(port, () => {
    console.log("Server running on port : ", port);
})
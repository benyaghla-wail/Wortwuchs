import express from "express";
import bodyParser from "body-parser";
import Client from "pg";
import env from "dotenv";

const app = express();
const port = 4000;

env.config();

const db = new Client({
    user : process.env.PG_USER,
    host : process.env.PG_HOST,
    database : process.env.PG_DATABASE,
    password : process.env.PG_PASSWORD,
    port : process.env.PG_PORT
})
db.connect();

app.use(bodyParser.urlencoded({extended: true}));

app.listen(port, ()=> {
    console.log("Server running on port : ", port);
})
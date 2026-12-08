# Wortwuchs

## Description

Wortwuchs is full-stack web application for vocabulary learning. It helps users build, organize, and expand their vocabulary through personallized word management and a spaced repetition review system. Its purpose is to make vocabulary learning more structured, effective, and sustainable.

## Screenshots

### Login/Sign up
![Login/Sign up](/screenshots/login-sign_up.PNG)

### Home
![Home](/screenshots/home.PNG)

### Dashboard
![Dashboard](/screenshots/dashboard.PNG)

![Dashboard](/screenshots/dashboard-remain-content.PNG)

### My Vocabulary
![My Vocabulary](/screenshots/my-vocabulary.PNG)

### Add Word
![Add Word](/screenshots/add-word.PNG)

### Review
![Review Type](/screenshots/review-type.PNG)

![Scheduled Review](/screenshots/scheduled-review-feedback.PNG)

## Features

- **User Authentication:** Secure user registration and login using local authentication and Google OAuth 2.0.
- **Personal Vocabulary Management:** Add, edit, delete, search, filter, and sort vocabulary words.
- **Spaced Repetition System:** Review vaocabulary at scheduled intervals based on individuual learning progress.
- **Review System:** Check answers, receive immediate feedback, and move between words during review sessions.
- **Difficulty Management:** Assign and update word difficulty levels (Easy, Medium, Hard). 
- **Dashboard:** Track learning progress and view vocabulary statistics.
- **User Data Isolation:** Keep each user's vocabulary and learning data separate and private.

## Technologies Used

#### Frontend
- HTML5
- CSS3
- JavaScript
- EJS

#### Backend
- Node.js
- Express.js
- Passport.js

#### Database
- PostgreSQL

#### Authentication
- Passport Local Strategy
- Google OAuth 2.0

#### Development Tools
- Git & GitHub
- Visual Studio Code
- Postman

## Getting Started

#### Prerequisities

Make sure you have the following installed:
- Node.js
- PostgreSQL
- Git

1. #### Clone the repository

```javascript
git clone https://github.com/benyaghla-wail/Wortwuchs
cd Wortwuchs
```

2. #### Install dependencies

```javascript
npm install  
```
3. #### Configure environment variables

- Create a `.env` file in the root directory of the project.
- Use the `.env.example` file as a reference for the required environment variables.
- Replace the placeholder values with your own configuration and credentials.
- To authenticate using Google OAuth 2.0, you need to configure your own Google OAuth credentials through the [Google Cloud Console](https://console.cloud.google.com/) and add your Client ID and Client Secret to the `.env` file to use this feature. 

4. #### Set up the database

- Create a PostgreSQL database.
- Execute the SQL statements in the `database-queries.sql` file to create the required tables.  

5. #### Start the application

```javascript
node index.js
```
Open your browser and navigate to `http://localhost:4000`

## Author

**Wail Benyaghla**
- [GitHub Profile](https://github.com/benyaghla-wail)
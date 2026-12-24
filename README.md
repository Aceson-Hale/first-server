# Handyman Job Tracker API

A REST API for keeping track of handyman customers and the jobs they need done. Built with Express 5, MongoDB and Mongoose. Users sign up and log in to get a token, which every customer and job route requires.

## Setup

You need [Node.js](https://nodejs.org) 24 or newer and a MongoDB database, such as a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster.

1. Download the project and install its packages:

   ```
   git clone https://github.com/Aceson-Hale/first-server.git
   cd first-server
   npm install
   ```

2. Create a file named `.env` in the project folder, using your own values:

   ```
   PORT=4000
   MONGODB_URI=your-mongodb-connection-string
   JWT_SECRET=a-long-random-value
   CLIENT_URL=http://localhost:3000
   OWM_KEY=your-openweathermap-key
   ```

   `OWM_KEY` is a free key from [OpenWeatherMap](https://openweathermap.org/api), used by `GET /api/weather?city=Provo`. That route needs no login. A new key can take a while to start working.

   `CLIENT_URL` is the one website whose browser code may call this API (CORS). It must match the frontend's address exactly, with no slash at the end. The default is `http://localhost:3000`.

   `JWT_SECRET` signs the login tokens. This command prints a random value to use:

   ```
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```

   Git ignores this file. Never commit it, because it contains your database password, token secret and weather key.

3. Start the server:

   ```
   npm start
   ```

   The API runs at http://localhost:4000. Use `npm run dev` instead to restart automatically when you save a file.

If you use Atlas and the database routes return a 500 error, check that your current IP address is listed under **Network Access**.

## Routes

| Method | URL | What it does | Token needed |
|---|---|---|---|
| GET | `/api/hello` | Check that the server is running | No |
| POST | `/signup` | Create an account | No |
| POST | `/login` | Log in and get a token | No |
| GET | `/customers` | List your customers | Yes |
| POST | `/customers` | Create a customer | Yes |
| DELETE | `/customers/:id` | Delete one of your customers who has no jobs | Yes |
| GET | `/jobs` | List your jobs with their customers | Yes |
| GET | `/jobs/:id` | Get one of your jobs with its customer | Yes |
| POST | `/jobs` | Create a job | Yes |
| PUT | `/jobs/:id` | Update the fields you send on one of your jobs | Yes |
| DELETE | `/jobs/:id` | Delete one of your jobs | Yes |
| POST | `/jobs/:id/image` | Add or replace a photo on one of your jobs | Yes |
| GET | `/api/weather?city=Provo` | Get a city's current weather | No |

### Logging in

1. Create an account with `POST /signup`. Passwords need at least 8 characters.

   ```json
   {
     "email": "pat@example.com",
     "password": "example-password",
     "name": "Pat Smith"
   }
   ```

2. Send the same email and password to `POST /login`. The response contains a `token` and your user details.

3. Send the token in the `Authorization` header of every request that needs one:

   ```
   Authorization: Bearer your-token
   ```

Tokens last one hour. After that, log in again to get a new one.

Each IP address can try `POST /login` 5 times per minute, and `POST /signup` 5 times per minute. `GET /api/weather` allows 10 requests per minute. After that, the API returns a 429 error until the minute is up.

### Who can see what

Each job and customer belongs to the user who created it. Only that user can see or change it, and a job can only use one of your own customers. The API sets the owner (`userId`) from the token and ignores any `userId` in the request body.

The API doesn't check a user's role yet.

### Filtering, sorting and pages

`GET /jobs` accepts these optional settings:

| Setting | Example | Default |
|---|---|---|
| `paid` | `?paid=false` | All jobs |
| `sort` | `?sort=price`, or `?sort=-price` for highest first | Newest first |
| `page` | `?page=2` | 1 |
| `limit` | `?limit=10` | 20 (maximum 100) |

Combine them with `&`, like `/jobs?paid=false&sort=-price&limit=10`.

### Job photos

Send the photo to `POST /jobs/:id/image` as form-data, in a file field named `image`. It must be a PNG, JPG or WEBP image of up to 5 MB.

The file is saved in the `uploads` folder, which Git ignores. The job stores only its address in `imageUrl`, like `/uploads/a-random-name.jpg`. Anyone who has that address can open the photo without logging in.

## Data

### Customer

```json
{
  "name": "Pat Smith",
  "phone": "555-123-4567"
}
```

Both fields are required.

### Job

```json
{
  "customer": "PASTE_CUSTOMER_ID",
  "description": "Fix leaky faucet",
  "address": "123 Main St",
  "status": "scheduled",
  "price": 150,
  "paid": false,
  "scheduledDate": "2027-01-15"
}
```

| Field | Required | Rules |
|---|---|---|
| `customer` | Yes | The `_id` of one of your customers |
| `description` | Yes | Up to 200 characters |
| `address` | Yes | Up to 200 characters |
| `status` | No | `quoted` (default), `scheduled`, `done` or `canceled` |
| `price` | No | 0 or more |
| `paid` | No | `true` or `false` (default) |
| `scheduledDate` | No | A date like `2027-01-15` |

## Errors

Errors come back as JSON, like `{ "error": "Description is required" }`.

| Code | Meaning |
|---|---|
| 400 | Missing or invalid data, a badly formed ID, or broken JSON |
| 401 | The token is missing, invalid or expired, or the email or password is wrong |
| 403 | The job or customer belongs to another user |
| 404 | No record has that ID |
| 409 | The email is already registered, or the customer still has jobs and can't be deleted |
| 429 | Too many login, signup or weather requests. Try again in a minute |
| 500 | Something went wrong on the server |
| 502 | The weather service failed or didn't respond |

## Tests

```
npm test
```

The tests cover signup, login, token checks, CORS, job and customer ownership, job photos, the weather route and the main job routes. They use Jest and Supertest with a temporary database, so they never touch your real data and don't need a `.env` file. The first run downloads MongoDB (nearly 900 MB on Windows), so it can take a while. If it times out, run it again.

## Project structure

```
app.js        Builds the Express app, with the signup and login routes
server.js     Connects to the database and starts the server
config/       Settings and database connection
middleware/   Token checking, allowed website (CORS), request limits, photo uploads, request logging and error handling
models/       Customer, Job and User schemas
routes/       Customer, job and weather routes, and the auth tests
tests/        Job, customer, photo, CORS and weather tests, and the temporary test database
utils/        Shared helpers
```

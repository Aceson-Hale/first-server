# Handyman Job Tracker API

A REST API for keeping track of handyman customers and the jobs they need done. Built with Express 5, MongoDB and Mongoose.

## Setup

You need [Node.js](https://nodejs.org) 24 or newer and a MongoDB database, such as a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster.

1. Download the project and install its packages:

   ```
   git clone https://github.com/Aceson-Hale/first-server.git
   cd first-server
   npm install
   ```

2. Create a file named `.env` in the project folder, using your own connection string:

   ```
   PORT=4000
   MONGODB_URI=your-mongodb-connection-string
   ```

   Git ignores this file. Never commit it, because it contains your database password.

3. Start the server:

   ```
   npm start
   ```

   The API runs at http://localhost:4000. Use `npm run dev` instead to restart automatically when you save a file.

If you use Atlas and the database routes return a 500 error, check that your current IP address is listed under **Network Access**.

## Routes

| Method | URL | What it does |
|---|---|---|
| GET | `/api/hello` | Check that the server is running |
| GET | `/customers` | List all customers |
| POST | `/customers` | Create a customer |
| DELETE | `/customers/:id` | Delete a customer who has no jobs |
| GET | `/jobs` | List jobs with their customers |
| GET | `/jobs/:id` | Get one job with its customer |
| POST | `/jobs` | Create a job |
| PUT | `/jobs/:id` | Update the fields you send |
| DELETE | `/jobs/:id` | Delete a job |

### Filtering, sorting and pages

`GET /jobs` accepts these optional settings:

| Setting | Example | Default |
|---|---|---|
| `paid` | `?paid=false` | All jobs |
| `sort` | `?sort=price`, or `?sort=-price` for highest first | Newest first |
| `page` | `?page=2` | 1 |
| `limit` | `?limit=10` | 20 (maximum 100) |

Combine them with `&`, like `/jobs?paid=false&sort=-price&limit=10`.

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
| `customer` | Yes | The `_id` of an existing customer |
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
| 404 | No record has that ID |
| 409 | The customer still has jobs, so they can't be deleted |
| 500 | Something went wrong on the server |

## Tests

```
npm test
```

The tests use Jest and Supertest with a temporary database, so they never touch your real data and don't need a `.env` file. The first run downloads MongoDB (nearly 900 MB on Windows), so it can take a while. If it times out, run it again.

## Project structure

```
app.js        Builds the Express app
server.js     Connects to the database and starts the server
config/       Settings and database connection
middleware/   Request logging and error handling
models/       Customer and Job schemas
routes/       Customer and job routes
tests/        Automated tests
utils/        Shared helpers
```

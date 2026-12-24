# CollabFlow API server

## Configure MongoDB

1. Make sure MongoDB is running locally, or create a database with your MongoDB provider.
2. In this folder, copy `.env.example` to `.env`.
3. Set `MONGODB_URI` in `.env` to your MongoDB connection string. For MongoDB Atlas, use the connection string supplied by Atlas; do not commit it.
4. Start the server with `npm run dev`.

The API listens on `http://localhost:5000` by default. Set `PORT` in `.env` to use another port. The server waits for MongoDB to connect before accepting requests and prints a clear error when the connection string is missing or the database cannot be reached.

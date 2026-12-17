# Personal To-Do App

A multi-user task manager. Each person signs in to their own account and can only ever see and change their own tasks. Built for the GetFly Technologies internship assignment.

## Key features

- **Accounts:** register, log in and log out. Passwords are hashed with bcrypt.
- **Tasks:** create, view, edit and delete tasks. Mark tasks complete or reopen them.
- **Task details:** title, description, priority (low, medium, high) and due date and time.
- **Overview:** tabs for All, Pending, Upcoming, Overdue and Completed, each with a live count. Search by title or description, filter by priority and sort by due date or newest.
- **Profile:** update your name and email, and change your password.
- **Privacy:** every task belongs to the user who created it, and this is enforced in the backend (see below).

## Technologies

| Layer    | Technology                                        |
| -------- | ------------------------------------------------- |
| Frontend | React.js (Vite), React Router                     |
| Backend  | Node.js, Express.js, JWT authentication, bcryptjs |
| Database | MongoDB with Mongoose                             |

## Getting started

**Prerequisites:** Node.js 18 or newer, and a MongoDB instance (local, or a free MongoDB Atlas cluster).

```bash
# 1. Install everything (root, server and client)
npm run install:all

# 2. Configure the backend
cp server/.env.example server/.env
#    then edit server/.env (see "Environment variables")

# 3. Run frontend and backend together
npm run dev
```

- Frontend: http://localhost:5173
- Backend API: http://localhost:5000/api

To run them separately, use `npm run dev --prefix server` and `npm run dev --prefix client`.

### Environment variables

Backend (`server/.env`, copy from `server/.env.example`):

| Variable         | Description                                                    | Example                                   |
| ---------------- | -------------------------------------------------------------- | ----------------------------------------- |
| `PORT`           | Port for the API                                               | `5000`                                    |
| `MONGODB_URI`    | MongoDB connection string                                      | `mongodb://127.0.0.1:27017/personal-todo` |
| `JWT_SECRET`     | Long random string used to sign login tokens. Keep it private. | `replace-with-a-long-random-string`       |
| `JWT_EXPIRES_IN` | How long a login lasts                                         | `7d`                                      |
| `CLIENT_URL`     | Frontend origin allowed by CORS                                | `http://localhost:5173`                   |

Frontend (optional, `client/.env`): `VITE_API_URL` sets the API base URL. Leave it unset in development, because Vite proxies `/api` to `http://localhost:5000`.

Never commit `.env` files. `.gitignore` already excludes them.

### Tests

The backend has integration tests covering authentication, task features, the overview filters, profile changes and cross-user access. They need a running MongoDB and use a separate database (`personal-todo-test`) that is wiped on each run.

```bash
npm test
```

## Project structure

```
.
├── package.json              # root scripts (install:all, dev, test)
├── server/
│   ├── .env.example
│   ├── test/api.test.js      # integration tests
│   └── src/
│       ├── index.js          # starts the server and connects to MongoDB
│       ├── app.js            # Express app and route mounting
│       ├── config/db.js
│       ├── middleware/auth.js    # verifies the JWT, sets req.userId
│       ├── models/User.js
│       ├── models/Task.js
│       └── routes/           # auth.js, tasks.js, profile.js
└── client/
    ├── index.html
    ├── vite.config.js        # dev proxy for /api
    └── src/
        ├── main.jsx, App.jsx # entry point and routes
        ├── api.js            # fetch wrapper that attaches the token
        ├── AuthContext.jsx   # login state shared across the app
        ├── styles.css
        ├── pages/            # AuthPage, Dashboard, Profile
        └── components/       # Navbar, TaskForm, TaskItem
```

## How accounts and private tasks work

**Accounts.** Registering stores the user with a bcrypt-hashed password. Logging in returns a signed JWT, which the frontend stores in `localStorage` and sends as `Authorization: Bearer <token>`. Logging out removes the token on the client (tokens are stateless and expire after `JWT_EXPIRES_IN`).

**Private tasks.** Every task has a `user` field holding its owner's id. All task routes sit behind the `auth` middleware, which verifies the token and sets `req.userId` from it. The backend then enforces ownership like this:

- Creating a task always sets `user` from the token. Any `user` value in the request body is ignored.
- Listing, searching, filtering and counting always include `user: req.userId` in the query.
- Viewing, editing, completing and deleting a single task loads it with `findOne({ _id, user: req.userId })`. If the task is not the caller's, the API responds `404 Task not found`, so it does not even reveal that another user's task exists.

There is no admin role, no sharing and no task assignment. The tests in `server/test/api.test.js` try to read, edit, complete and delete one user's task as another user and confirm each attempt fails.

### API summary

| Method | Endpoint                | Purpose                                               |
| ------ | ----------------------- | ----------------------------------------------------- |
| POST   | `/api/auth/register`    | Create an account                                     |
| POST   | `/api/auth/login`       | Log in                                                |
| GET    | `/api/tasks`            | List tasks (`status`, `priority`, `search`, `sort`)   |
| GET    | `/api/tasks/summary`    | Counts for All, Pending, Completed, Overdue, Upcoming |
| POST   | `/api/tasks`            | Create a task                                         |
| GET    | `/api/tasks/:id`        | Get one task                                          |
| PUT    | `/api/tasks/:id`        | Edit a task                                           |
| PATCH  | `/api/tasks/:id/toggle` | Mark complete or reopen                               |
| DELETE | `/api/tasks/:id`        | Delete a task                                         |
| GET    | `/api/profile`          | Get your profile                                      |
| PUT    | `/api/profile`          | Update name and email                                 |
| PUT    | `/api/profile/password` | Change password                                       |

Task status definitions: **pending** is not completed, **overdue** is not completed with a due time in the past, **upcoming** is not completed with a due time now or later.

## Screenshots

Add screenshots of the sign-in page, task list and profile page here after running the app, for example in a `docs/` folder:

```
![Task list](docs/tasks.png)
```

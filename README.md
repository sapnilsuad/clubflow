# ClubFlow

ClubFlow is a hierarchical MERN application written in plain JavaScript for university clubs and student organizations.

## Setup

1. Install Node.js 22+, XAMPP, and start MySQL.
2. Install dependencies:

   ```powershell
   npm install
   ```

3. Create `server/.env`:

   ```text
   PORT=5000
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_USER=root
   DB_PASSWORD=
   DB_NAME=clubflow
   JWT_SECRET=replace-with-a-long-random-secret
   CLIENT_URL=http://localhost:5173
   NODE_ENV=development
   ```

4. Create a database named `clubflow` in phpMyAdmin if it does not exist. Tables are created automatically.
5. Seed the demo organization:

   ```powershell
   npm run seed
   ```

6. Start the application:

   ```powershell
   npm run dev
   ```

The frontend runs at `http://localhost:5173` and the API at `http://localhost:5000`.

## Demo accounts

All accounts use password `ClubFlow123!`.

- `president@clubflow.demo` - President
- `secretary@clubflow.demo` - General Secretary
- `programming@clubflow.demo` - Programming Head
- `design@clubflow.demo` - Design Head
- `membera@clubflow.demo` - Programming Member
- `memberb@clubflow.demo` - Design Member

## Main modules

- Secure cookie-based registration, login, logout, profile editing
- Dynamic organization, position, department, reporting, and member management
- Hierarchical task delegation, drag-and-drop destination assignment, and delegation history
- Nested subtasks with progress and required-subtask submission rules
- Submission, review, revision, approval, and final-completion workflows
- Server-enforced organization visibility and role-aware dashboards
- Notifications, deadlines, analytics, search shell, and responsive navigation

## Architecture

- `client/`: React, TypeScript, Vite, React Router, Axios
- `server/`: Express, JavaScript, MySQL
- `server/src/config/db.js`: MySQL connection and automatic schema initialization
- `server/src/routes/`: Authentication, organization, task, and notification APIs
- `server/src/middleware/`: Cookie/JWT authentication

## Laboratory requirements covered

- Semantic and accessible HTML5 structure
- Responsive CSS3 layouts
- JavaScript DOM interactions and drag-and-drop
- Client/server form validation and clear feedback states
- Fetch/Axios API communication
- RESTful Express controllers and HTTP status handling
- MySQL persistence and relational tables
- Password hashing, session cookies, protected routes, input validation
- Backend hierarchy/visibility authorization

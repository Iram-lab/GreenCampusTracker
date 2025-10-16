// server.js
import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import connectDB from "./config/db.js";
import authRoutes from "./routes/authRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import activityRoutes from "./routes/activityRoutes.js";

// Load environment variables
dotenv.config();

// Connect to MongoDB
connectDB();

// Initialize Express app
const app = express();

// ====== Middleware ======
app.use(cors({ origin: "*", credentials: true })); // Allow cross-origin requests safely
app.use(express.json({ limit: "50mb" })); // Handle JSON payloads
app.use(express.urlencoded({ limit: "50mb", extended: true }));

// Security middleware
app.use(helmet()); // Secure HTTP headers
app.use(morgan("dev")); // Log incoming requests

// ====== Routes ======
app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/activities", activityRoutes);

// Default route for health check
app.get("/", (req, res) => {
  res.status(200).json({ message: "API is running successfully 🚀" });
});

// ====== Error Handling ======
app.use((err, req, res, next) => {
  console.error("Error:", err.message);
  res.status(500).json({ error: "Internal Server Error" });
});

// ====== Start Server ======
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`✅ Server running on port ${PORT}`));

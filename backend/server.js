
const express = require("express");
const junctions = require("./data/junctions");
const mongoose = require("mongoose");
const cors = require("cors");
const http = require("http");
const { Server } = require("socket.io");
require("dotenv").config();

const authRoutes = require("./routes/authRoutes");
const tripRoutes = require("./routes/tripRoutes");
const PoliceLocation = require("./models/PoliceLocation");
const User = require("./models/User");
const jwt = require("jsonwebtoken");

const app = express();

/*
========================================
MIDDLEWARE
========================================
*/

app.use(
  cors({
    origin: "http://localhost:5173",
    methods: ["GET", "POST", "PUT", "DELETE"],
    credentials: true
  })
);

app.use(express.json({ limit: "10mb" }));

/*
========================================
HTTP SERVER
========================================
*/

const server = http.createServer(app);

/*
========================================
SOCKET.IO
========================================
*/

const io = new Server(server, {
  cors: {
    origin: "http://localhost:5173",
    methods: ["GET", "POST"],
    credentials: true
  }
});

app.set("io", io);

/*
========================================
SOCKET.IO CONNECTION
========================================
*/

io.on("connection", (socket) => {
  console.log("🔌 Socket connected:", socket.id);

  /*
  ----------------------------------------
  POLICE AUTHENTICATION AND JOIN
  ----------------------------------------
  */

  socket.on("join-police", async (data = {}) => {
    try {
      const token = data.token;

      if (!token || !process.env.JWT_SECRET) {
        socket.emit("police-auth-error", {
          message: "Police authentication token is required."
        });
        return;
      }

      const decoded = jwt.verify(
        token,
        process.env.JWT_SECRET
      );

      const officer = await User.findOne({
        _id: decoded.id,
        role: "police"
      }).select("-password");

      if (!officer) {
        socket.emit("police-auth-error", {
          message: "Registered police officer not found."
        });
        return;
      }

      socket.policeOfficer = officer;

      // General room for shared ambulance/emergency updates
      socket.join("police");

      // Private room for this officer's junction alerts
      socket.join(`police-${officer._id}`);

      socket.emit("police-authenticated", {
        id: officer._id,
        name: officer.name,
        email: officer.email,
        role: officer.role
      });

      console.log(
        `👮 ${officer.name} joined their police room`
      );

    } catch (error) {
      console.error("Police authentication error:", error.message);

      socket.emit("police-auth-error", {
        message: "Invalid or expired police login. Please log in again."
      });
    }
  });

  /*
  ----------------------------------------
  POLICE GPS LOCATION UPDATE
  ----------------------------------------
  */

  socket.on("police-location-update", async (data = {}) => {
    try {
      // Only an authenticated police officer can send GPS.
      const officer = socket.policeOfficer;

      if (!officer) {
        socket.emit("police-location-error", {
          message: "Please authenticate before sending GPS."
        });
        return;
      }

      const lat = Number(data.latitude);
      const lng = Number(data.longitude);

      if (
        !Number.isFinite(lat) ||
        !Number.isFinite(lng) ||
        lat < -90 ||
        lat > 90 ||
        lng < -180 ||
        lng > 180
      ) {
        socket.emit("police-location-error", {
          message: "Valid GPS coordinates are required."
        });
        return;
      }

      const savedLocation = await PoliceLocation.findOneAndUpdate(
        { officerId: officer._id },
        {
          $set: {
            latitude: lat,
            longitude: lng,
            lastUpdated: new Date()
          },
          $setOnInsert: {
            isAvailable: false
          }
        },
        {
          new: true,
          upsert: true,
          runValidators: true,
          setDefaultsOnInsert: true
        }
      );

      const locationData = {
        officerId: officer._id,
        officerName: officer.name,
        latitude: savedLocation.latitude,
        longitude: savedLocation.longitude,
        lastUpdated: savedLocation.lastUpdated
      };

      // Confirm GPS update to the logged-in officer.
      socket.emit("police-location-saved", locationData);

      // Share officer location with the admin dashboard.
      io.to("admin").emit(
        "police-location-update",
        locationData
      );

    } catch (error) {
      console.error("Police GPS update error:", error.message);

      socket.emit("police-location-error", {
        message: "Failed to save police location."
      });
    }
  });

  /*
  ----------------------------------------
  AMBULANCE JOINS AMBULANCE ROOM
  ----------------------------------------
  */

  socket.on("join-ambulance", (ambulanceId) => {
    if (!ambulanceId) return;

    socket.join(`ambulance-${ambulanceId}`);

    console.log(
      `🚑 Ambulance ${ambulanceId} joined room`
    );
  });

  /*
  ----------------------------------------
  HOSPITAL JOINS HOSPITAL ROOM
  ----------------------------------------
  */

  socket.on("join-hospital", () => {
    socket.join("hospital");

    console.log(
      `🏥 Hospital dashboard joined: ${socket.id}`
    );
  });

  /*
  ----------------------------------------
  ADMIN JOINS ADMIN ROOM
  ----------------------------------------
  */

  socket.on("join-admin", () => {
    socket.join("admin");

    console.log(
      `👨‍💼 Admin dashboard joined: ${socket.id}`
    );
  });

  /*
  ----------------------------------------
  AMBULANCE LIVE GPS LOCATION
  ----------------------------------------
  */

  socket.on("ambulance-location", (data) => {
    console.log("📍 Live ambulance location:", data);

    io.to("police").emit(
      "ambulance-location-update",
      data
    );

    io.to("hospital").emit(
      "ambulance-location-update",
      data
    );
  });

  /*
  ----------------------------------------
  AMBULANCE EMERGENCY UPDATE
  ----------------------------------------
  */

  socket.on("emergency-update", (data) => {
    console.log("🚨 Emergency update:", data);

    io.to("police").emit(
      "emergency-alert",
      data
    );

    io.to("hospital").emit(
      "emergency-alert",
      data
    );

    io.to("admin").emit(
      "emergency-alert",
      data
    );
  });

  /*
  ----------------------------------------
  DISCONNECT
  ----------------------------------------
  */

  socket.on("disconnect", () => {
    console.log("❌ Socket disconnected:", socket.id);
  });
});

/*
========================================
TEST ROUTE
========================================
*/

app.get("/", (req, res) => {
  res.json({
    message: "Smart Ambulance Backend is running 🚑"
  });
});

/*
========================================
API ROUTES
========================================
*/

app.use("/api/auth", authRoutes);
app.use("/api/trips", tripRoutes);

/*
========================================
MONGODB CONNECTION
========================================
*/

const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI) {
  console.error("❌ MONGODB_URI is missing in .env file");
  process.exit(1);
}

mongoose
  .connect(MONGODB_URI)
  .then(() => {
    console.log("✅ MongoDB connected successfully!");

    server.listen(5000, () => {
      console.log(
        "🚑 Smart Ambulance Server running on http://localhost:5000"
      );

      console.log(
        "🔌 Socket.IO is ready for real-time communication"
      );
    });
  })
  .catch((error) => {
    console.error("❌ MongoDB connection failed:");
    console.error(error.message);
  });

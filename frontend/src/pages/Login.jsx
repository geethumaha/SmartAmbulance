import { useState } from "react";
import axios from "axios";

import AmbulanceDashboard from "./AmbulanceDashboard";
import PoliceDashboard from "./PoliceDashboard";
import HospitalDashboard from "./HospitalDashboard";
import AdminDashboard from "./AdminDashboard";

function Login({ role }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loggedIn, setLoggedIn] = useState(false);
  const [loggedInUser, setLoggedInUser] = useState(null);
  const [loginLoading, setLoginLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setMessage("");
    setLoginLoading(true);

    try {
      const response = await axios.post(
        "http://localhost:5000/api/auth/login",
        { email: email.trim(), password }
      );

      const apiUser = response.data?.user;

      if (!apiUser) {
        setMessage("Login response did not include user details.");
        return;
      }

      console.log("Logged in user:", apiUser);

      if (apiUser.role !== role) {
        setMessage("❌ This account does not belong to the selected role.");
        return;
      }

      // Normalize the ID because the API currently returns `id`,
      // while some existing dashboard code reads `_id`.
      const normalizedUser = {
        ...apiUser,
        id: String(apiUser.id || apiUser._id || ""),
        _id: String(apiUser._id || apiUser.id || "")
      };

      if (!normalizedUser.id) {
        setMessage("Login succeeded, but the user ID was missing from the server response.");
        return;
      }

      // Keep the token for authenticated API/socket work added in the next step.
      if (response.data.token) {
        sessionStorage.setItem("smartAmbulanceToken", response.data.token);
      }
      sessionStorage.setItem("smartAmbulanceUser", JSON.stringify(normalizedUser));

      setLoggedInUser(normalizedUser);
      setMessage("✅ Login successful!");
      setLoggedIn(true);
    } catch (error) {
      console.error("Login error:", error);

      if (error.response) {
        setMessage(`❌ ${error.response.data?.message || "Login failed"}`);
      } else {
        setMessage("❌ Cannot connect to backend");
      }
    } finally {
      setLoginLoading(false);
    }
  };

  if (loggedIn && loggedInUser) {
    if (role === "ambulance") return <AmbulanceDashboard user={loggedInUser} />;
    if (role === "police") {
      return (
        <PoliceDashboard
          user={loggedInUser}
          token={sessionStorage.getItem("smartAmbulanceToken")}
        />
      );
    }
    if (role === "hospital") return <HospitalDashboard user={loggedInUser} />;
    if (role === "admin") return <AdminDashboard user={loggedInUser} />;
  }

  const roleInfo = {
    ambulance: { icon: "🚑", title: "Ambulance Login" },
    police: { icon: "👮", title: "Traffic Police Login" },
    hospital: { icon: "🏥", title: "Hospital Login" },
    admin: { icon: "👨‍💼", title: "Administrator Login" }
  };

  const currentRole = roleInfo[role] || roleInfo.ambulance;

  return (
    <div style={styles.container}>
      <div style={styles.loginBox}>
        <div style={styles.icon}>{currentRole.icon}</div>
        <h1 style={styles.title}>Smart Ambulance</h1>
        <p style={styles.subtitle}>Emergency Coordination System</p>
        <h2 style={styles.heading}>{currentRole.title}</h2>

        <form onSubmit={handleLogin}>
          <label style={styles.label}>Email</label>
          <input
            type="email"
            placeholder="Enter your email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            style={styles.input}
            autoComplete="username"
            required
          />

          <label style={styles.label}>Password</label>
          <input
            type="password"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            style={styles.input}
            autoComplete="current-password"
            required
          />

          <button type="submit" style={styles.button} disabled={loginLoading}>
            {loginLoading ? "Logging in..." : "Login"}
          </button>
        </form>

        {message && (
          <p
            style={{
              ...styles.message,
              color: message.startsWith("✅") ? "#15803d" : "#dc2626"
            }}
          >
            {message}
          </p>
        )}
      </div>
    </div>
  );
}

const styles = {
  container: {
    minHeight: "100vh",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    background: "#eef6fb",
    fontFamily: "Arial, sans-serif"
  },
  loginBox: {
    width: "380px",
    maxWidth: "calc(100vw - 40px)",
    padding: "40px",
    background: "white",
    borderRadius: "15px",
    boxShadow: "0 8px 25px rgba(0,0,0,0.12)",
    textAlign: "center"
  },
  icon: { fontSize: "55px", marginBottom: "10px" },
  title: { margin: 0, color: "#0f6fae" },
  subtitle: { color: "#666", marginTop: "8px" },
  heading: { marginTop: "30px", color: "#333" },
  label: {
    display: "block",
    textAlign: "left",
    marginTop: "18px",
    marginBottom: "6px",
    fontWeight: "bold",
    color: "#444"
  },
  input: {
    width: "100%",
    padding: "12px",
    border: "1px solid #ccc",
    borderRadius: "7px",
    fontSize: "15px",
    boxSizing: "border-box"
  },
  button: {
    width: "100%",
    marginTop: "25px",
    padding: "13px",
    border: "none",
    borderRadius: "7px",
    background: "#0f6fae",
    color: "white",
    fontSize: "16px",
    fontWeight: "bold",
    cursor: "pointer"
  },
  message: { marginTop: "20px", fontWeight: "bold" }
};

export default Login;
